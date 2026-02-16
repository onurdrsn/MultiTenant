import { PagesFunction } from '@cloudflare/workers-types';
import { query } from '../../db';
import { verifyToken } from '../../auth-utils';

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
        // POST /api/v2/boards - Create board
        if (method === 'POST' && !url.pathname.match(/\/boards\/[^/]+/)) {
            const body = await request.json();
            return await handleCreateBoard(env.DATABASE_URL, tenantId, userId, body);
        }

        // GET /api/v2/boards/:id - Get board with issues
        if (method === 'GET' && url.pathname.match(/\/boards\/[^/]+$/) && !url.pathname.includes('/sprints')) {
            const boardId = url.pathname.split('/').pop()!;
            return await handleGetBoard(env.DATABASE_URL, tenantId, boardId, url.searchParams);
        }

        // GET /api/v2/boards/:id/sprints - List sprints
        if (method === 'GET' && url.pathname.includes('/sprints')) {
            const boardId = url.pathname.split('/')[4];
            return await handleListSprints(env.DATABASE_URL, tenantId, boardId);
        }

        // GET /api/v2/boards/project/:projectId - Get boards for project
        if (method === 'GET' && url.pathname.includes('/project/')) {
            const projectId = url.pathname.split('/').pop()!;
            return await handleGetProjectBoards(env.DATABASE_URL, tenantId, projectId);
        }

        return new Response(JSON.stringify({ error: 'Not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error: any) {
        console.error('Boards API Error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
};

async function handleCreateBoard(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    body: any
) {
    const { projectId, name, type, description, filterJql } = body;

    // Create board
    const result = await query(
        databaseUrl,
        `INSERT INTO boards (
            tenant_id, project_id, name, type, description, filter_jql, created_by
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [tenantId, projectId, name, type || 'SCRUM', description || null, filterJql || null, userId]
    );

    const boardId = result.rows[0].id;

    // Create default columns
    const statusesResult = await query(
        databaseUrl,
        'SELECT id, name FROM issue_statuses WHERE tenant_id = $1 ORDER BY name',
        [tenantId]
    );

    for (let i = 0; i < statusesResult.rows.length; i++) {
        const status = statusesResult.rows[i];
        await query(
            databaseUrl,
            `INSERT INTO board_columns (board_id, status_id, name, position)
             VALUES ($1, $2, $3, $4)`,
            [boardId, status.id, status.name, i + 1]
        );
    }

    // Create board settings
    await query(
        databaseUrl,
        'INSERT INTO board_settings (board_id) VALUES ($1)',
        [boardId]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { board: result.rows[0] }
    }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleGetBoard(
    databaseUrl: string,
    tenantId: string,
    boardId: string,
    params: URLSearchParams
) {
    // Get board
    const boardResult = await query(
        databaseUrl,
        `SELECT b.*, p.name as project_name, p.key as project_key
         FROM boards b
         JOIN projects p ON b.project_id = p.id
         WHERE b.id = $1 AND b.tenant_id = $2 AND b.is_deleted = FALSE`,
        [boardId, tenantId]
    );

    if (boardResult.rows.length === 0) {
        return new Response(JSON.stringify({ error: 'Board not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    const board = boardResult.rows[0];

    // Get columns
    const columnsResult = await query(
        databaseUrl,
        `SELECT bc.*, s.name as status_name, s.category as status_category
         FROM board_columns bc
         JOIN issue_statuses s ON bc.status_id = s.id
         WHERE bc.board_id = $1
         ORDER BY bc.position`,
        [boardId]
    );

    // Get issues for board
    const sprintFilter = params.get('sprint');
    let issuesQuery = `
        SELECT 
            i.*,
            it.name as issue_type_name,
            it.icon as issue_type_icon,
            s.name as status_name,
            s.category as status_category,
            u.first_name as assignee_first_name,
            u.last_name as assignee_last_name
        FROM issues i
        JOIN issue_types it ON i.issue_type_id = it.id
        JOIN issue_statuses s ON i.status_id = s.id
        LEFT JOIN users u ON i.assignee_id = u.id
        WHERE i.project_id = $1 
        AND i.tenant_id = $2 
        AND i.is_deleted = FALSE
    `;

    const queryParams: any[] = [board.project_id, tenantId];

    if (sprintFilter) {
        issuesQuery += ' AND i.sprint_id = $3';
        queryParams.push(sprintFilter);
    }

    issuesQuery += ' ORDER BY i.created_at DESC';

    const issuesResult = await query(databaseUrl, issuesQuery, queryParams);

    // Group issues by column
    const columns = columnsResult.rows.map(col => ({
        ...col,
        issues: issuesResult.rows.filter(issue => issue.status_id === col.status_id)
    }));

    return new Response(JSON.stringify({
        success: true,
        data: {
            board,
            columns
        }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleListSprints(
    databaseUrl: string,
    tenantId: string,
    boardId: string
) {
    const result = await query(
        databaseUrl,
        `SELECT 
            s.*,
            COUNT(i.id) as total_issues,
            COUNT(CASE WHEN st.category = 'DONE' THEN 1 END) as completed_issues,
            COALESCE(SUM(i.story_points), 0) as total_points,
            COALESCE(SUM(CASE WHEN st.category = 'DONE' THEN i.story_points ELSE 0 END), 0) as completed_points
         FROM sprints s
         LEFT JOIN issues i ON i.sprint_id = s.id AND i.is_deleted = FALSE
         LEFT JOIN issue_statuses st ON i.status_id = st.id
         WHERE s.board_id = $1 AND s.tenant_id = $2 AND s.is_deleted = FALSE
         GROUP BY s.id
         ORDER BY s.sequence DESC`,
        [boardId, tenantId]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { sprints: result.rows }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleGetProjectBoards(
    databaseUrl: string,
    tenantId: string,
    projectId: string
) {
    const result = await query(
        databaseUrl,
        `SELECT * FROM boards
         WHERE project_id = $1 AND tenant_id = $2 AND is_deleted = FALSE
         ORDER BY created_at DESC`,
        [projectId, tenantId]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { boards: result.rows }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}
