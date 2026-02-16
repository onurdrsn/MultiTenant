import { PagesFunction } from '@cloudflare/workers-types';
import { query } from '../../db';
import { verifyToken } from '../../auth-utils';
import { SprintAggregate } from '../../domain/aggregates/SprintAggregate';

interface Env {
    DATABASE_URL: string;
    JWT_SECRET: string;
}

export const onRequest: PagesFunction<Env> = async (context) => {
    const { request, env } = context;
    const url = new URL(request.url);
    const method = request.method;

    // Extract tenant and user from JWT
    const token = request.headers.get('Authorization')?.replace('Bearer ', '');
    if (!token) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    const user = await verifyToken(token, env.JWT_SECRET);
    if (!user) {
        return new Response(JSON.stringify({ error: 'Invalid token' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    const tenantId = user.tenantId;
    const userId = user.userId;

    try {
        // POST /api/v2/sprints - Create sprint
        if (method === 'POST' && !url.pathname.match(/\/sprints\/[^/]+/)) {
            const body = await request.json();
            return await handleCreateSprint(env.DATABASE_URL, tenantId, userId, body);
        }

        // GET /api/v2/sprints/:id - Get sprint
        if (method === 'GET' && url.pathname.match(/\/sprints\/[^/]+$/)) {
            const sprintId = url.pathname.split('/').pop()!;
            return await handleGetSprint(env.DATABASE_URL, tenantId, sprintId);
        }

        // PATCH /api/v2/sprints/:id/start - Start sprint
        if (method === 'PATCH' && url.pathname.includes('/start')) {
            const sprintId = url.pathname.split('/')[4];
            const body = await request.json();
            return await handleStartSprint(env.DATABASE_URL, tenantId, userId, sprintId, body);
        }

        // PATCH /api/v2/sprints/:id/complete - Complete sprint
        if (method === 'PATCH' && url.pathname.includes('/complete')) {
            const sprintId = url.pathname.split('/')[4];
            return await handleCompleteSprint(env.DATABASE_URL, tenantId, userId, sprintId);
        }

        // POST /api/v2/sprints/:id/issues - Add issue to sprint
        if (method === 'POST' && url.pathname.includes('/issues')) {
            const sprintId = url.pathname.split('/')[4];
            const body = await request.json();
            return await handleAddIssueToSprint(env.DATABASE_URL, tenantId, userId, sprintId, body);
        }

        // DELETE /api/v2/sprints/:id/issues/:issueId - Remove issue from sprint
        if (method === 'DELETE' && url.pathname.includes('/issues/')) {
            const parts = url.pathname.split('/');
            const sprintId = parts[4];
            const issueId = parts[6];
            return await handleRemoveIssueFromSprint(env.DATABASE_URL, tenantId, issueId);
        }

        // GET /api/v2/sprints/:id/burndown - Get burndown data
        if (method === 'GET' && url.pathname.includes('/burndown')) {
            const sprintId = url.pathname.split('/')[4];
            return await handleGetBurndown(env.DATABASE_URL, tenantId, sprintId);
        }

        return new Response(JSON.stringify({ error: 'Not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error: any) {
        console.error('Sprints API Error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
};

async function handleCreateSprint(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    body: any
) {
    const { boardId, name, goal } = body;

    // Get next sequence number
    const seqResult = await query(
        databaseUrl,
        'SELECT get_next_sprint_sequence($1) as sequence',
        [boardId]
    );

    const sequence = seqResult.rows[0].sequence;

    // Create sprint using aggregate
    const sprint = SprintAggregate.create(
        tenantId,
        boardId,
        name,
        goal || null,
        sequence,
        userId
    );

    // Persist to database
    const result = await query(
        databaseUrl,
        `INSERT INTO sprints (
            id, tenant_id, board_id, name, goal, sequence, state, created_by
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
            sprint.id,
            sprint.tenantId,
            sprint.boardId,
            sprint.name,
            sprint.goal,
            sprint.sequence,
            sprint.state,
            sprint.createdBy
        ]
    );

    // Log event
    await query(
        databaseUrl,
        `INSERT INTO sprint_events (tenant_id, sprint_id, event_type, created_by)
         VALUES ($1, $2, 'CREATED', $3)`,
        [tenantId, sprint.id, userId]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { sprint: result.rows[0] }
    }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleGetSprint(
    databaseUrl: string,
    tenantId: string,
    sprintId: string
) {
    const result = await query(
        databaseUrl,
        `SELECT 
            s.*,
            b.name as board_name,
            COUNT(i.id) as total_issues,
            COUNT(CASE WHEN st.category = 'DONE' THEN 1 END) as completed_issues
         FROM sprints s
         JOIN boards b ON s.board_id = b.id
         LEFT JOIN issues i ON i.sprint_id = s.id AND i.is_deleted = FALSE
         LEFT JOIN issue_statuses st ON i.status_id = st.id
         WHERE s.id = $1 AND s.tenant_id = $2 AND s.is_deleted = FALSE
         GROUP BY s.id, b.name`,
        [sprintId, tenantId]
    );

    if (result.rows.length === 0) {
        return new Response(JSON.stringify({ error: 'Sprint not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    return new Response(JSON.stringify({
        success: true,
        data: { sprint: result.rows[0] }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleStartSprint(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    sprintId: string,
    body: any
) {
    const { startDate, endDate } = body;

    // Get sprint
    const sprintResult = await query(
        databaseUrl,
        'SELECT * FROM sprints WHERE id = $1 AND tenant_id = $2',
        [sprintId, tenantId]
    );

    if (sprintResult.rows.length === 0) {
        throw new Error('Sprint not found');
    }

    const sprintData = sprintResult.rows[0];

    // Create aggregate and start
    const sprint = new SprintAggregate(
        sprintData.id,
        sprintData.tenant_id,
        sprintData.board_id,
        sprintData.name,
        sprintData.goal,
        sprintData.start_date,
        sprintData.end_date,
        sprintData.completed_date,
        sprintData.state,
        sprintData.sequence,
        sprintData.created_by,
        sprintData.created_at
    );

    sprint.start(new Date(startDate), new Date(endDate));

    // Update database
    const result = await query(
        databaseUrl,
        `UPDATE sprints 
         SET state = 'ACTIVE', start_date = $1, end_date = $2, updated_at = NOW()
         WHERE id = $3 AND tenant_id = $4
         RETURNING *`,
        [startDate, endDate, sprintId, tenantId]
    );

    // Log event
    await query(
        databaseUrl,
        `INSERT INTO sprint_events (tenant_id, sprint_id, event_type, event_data, created_by)
         VALUES ($1, $2, 'STARTED', $3, $4)`,
        [tenantId, sprintId, JSON.stringify({ startDate, endDate }), userId]
    );

    // Create initial burndown snapshot
    await query(
        databaseUrl,
        'SELECT calculate_burndown_snapshot($1, $2)',
        [sprintId, startDate]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { sprint: result.rows[0] }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleCompleteSprint(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    sprintId: string
) {
    // Get sprint stats
    const statsResult = await query(
        databaseUrl,
        `SELECT 
            COUNT(*) as total_issues,
            COUNT(CASE WHEN st.category = 'DONE' THEN 1 END) as completed_issues
         FROM issues i
         JOIN issue_statuses st ON i.status_id = st.id
         WHERE i.sprint_id = $1 AND i.is_deleted = FALSE`,
        [sprintId]
    );

    const { total_issues, completed_issues } = statsResult.rows[0];

    // Update sprint
    const result = await query(
        databaseUrl,
        `UPDATE sprints 
         SET state = 'CLOSED', completed_date = NOW(), updated_at = NOW()
         WHERE id = $1 AND tenant_id = $2 AND state = 'ACTIVE'
         RETURNING *`,
        [sprintId, tenantId]
    );

    if (result.rows.length === 0) {
        throw new Error('Sprint not found or not active');
    }

    // Log event
    await query(
        databaseUrl,
        `INSERT INTO sprint_events (tenant_id, sprint_id, event_type, event_data, created_by)
         VALUES ($1, $2, 'COMPLETED', $3, $4)`,
        [
            tenantId,
            sprintId,
            JSON.stringify({ totalIssues: total_issues, completedIssues: completed_issues }),
            userId
        ]
    );

    // Final burndown snapshot
    await query(
        databaseUrl,
        'SELECT calculate_burndown_snapshot($1, CURRENT_DATE)',
        [sprintId]
    );

    return new Response(JSON.stringify({
        success: true,
        data: {
            sprint: result.rows[0],
            stats: { totalIssues: total_issues, completedIssues: completed_issues }
        }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleAddIssueToSprint(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    sprintId: string,
    body: any
) {
    const { issueId } = body;

    // Update issue
    const result = await query(
        databaseUrl,
        `UPDATE issues 
         SET sprint_id = $1, updated_by = $2, updated_at = NOW()
         WHERE id = $3 AND tenant_id = $4
         RETURNING issue_key`,
        [sprintId, userId, issueId, tenantId]
    );

    if (result.rows.length === 0) {
        throw new Error('Issue not found');
    }

    // Log event
    await query(
        databaseUrl,
        `INSERT INTO sprint_events (tenant_id, sprint_id, event_type, event_data, created_by)
         VALUES ($1, $2, 'ISSUE_ADDED', $3, $4)`,
        [tenantId, sprintId, JSON.stringify({ issueId, issueKey: result.rows[0].issue_key }), userId]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { added: true }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleRemoveIssueFromSprint(
    databaseUrl: string,
    tenantId: string,
    issueId: string
) {
    const result = await query(
        databaseUrl,
        `UPDATE issues 
         SET sprint_id = NULL, updated_at = NOW()
         WHERE id = $1 AND tenant_id = $2
         RETURNING id`,
        [issueId, tenantId]
    );

    if (result.rows.length === 0) {
        throw new Error('Issue not found');
    }

    return new Response(JSON.stringify({
        success: true,
        data: { removed: true }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleGetBurndown(
    databaseUrl: string,
    tenantId: string,
    sprintId: string
) {
    const result = await query(
        databaseUrl,
        `SELECT * FROM sprint_burndown_snapshots
         WHERE sprint_id = $1
         ORDER BY snapshot_date ASC`,
        [sprintId]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { burndown: result.rows }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}
