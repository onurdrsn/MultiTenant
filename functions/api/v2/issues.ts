import { PagesFunction } from '@cloudflare/workers-types';
import { query } from '../../db';
import { verifyToken } from '../../auth-utils';
import { WorkflowEngine } from '../../domain/workflows/WorkflowEngine';
// import { CustomFieldValidator } from '../../domain/customfields/CustomFieldValidator';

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
        // GET /api/v2/issues - List issues
        if (method === 'GET' && !url.pathname.includes('/issues/')) {
            return await handleListIssues(env.DATABASE_URL, tenantId, url.searchParams);
        }

        // POST /api/v2/issues - Create issue
        if (method === 'POST') {
            const body = await request.json();
            return await handleCreateIssue(env.DATABASE_URL, tenantId, userId, body);
        }

        // GET /api/v2/issues/:key - Get issue by key
        if (method === 'GET' && url.pathname.match(/\/issues\/[A-Z]+-\d+$/)) {
            const issueKey = url.pathname.split('/').pop()!;
            return await handleGetIssue(env.DATABASE_URL, tenantId, issueKey);
        }

        // PATCH /api/v2/issues/:key - Update issue
        if (method === 'PATCH' && url.pathname.match(/\/issues\/[A-Z]+-\d+$/)) {
            const issueKey = url.pathname.split('/').pop()!;
            const body = await request.json();
            return await handleUpdateIssue(env.DATABASE_URL, tenantId, userId, issueKey, body);
        }

        // POST /api/v2/issues/:key/transitions - Execute transition
        if (method === 'POST' && url.pathname.includes('/transitions')) {
            const issueKey = url.pathname.split('/')[4];
            const body = await request.json();
            return await handleTransition(env.DATABASE_URL, tenantId, userId, issueKey, body);
        }

        // GET /api/v2/issues/:key/transitions - Get available transitions
        if (method === 'GET' && url.pathname.includes('/transitions')) {
            const issueKey = url.pathname.split('/')[4];
            return await handleGetTransitions(env.DATABASE_URL, tenantId, issueKey);
        }

        // POST /api/v2/issues/:key/custom-fields - Set custom field values
        if (method === 'POST' && url.pathname.includes('/custom-fields')) {
            const issueKey = url.pathname.split('/')[4];
            const body = await request.json();
            return await handleSetCustomFields(env.DATABASE_URL, tenantId, issueKey, body);
        }

        // GET /api/v2/issues/:key/custom-fields - Get custom field values
        if (method === 'GET' && url.pathname.includes('/custom-fields')) {
            const issueKey = url.pathname.split('/')[4];
            return await handleGetCustomFields(env.DATABASE_URL, tenantId, issueKey);
        }

        return new Response(JSON.stringify({ error: 'Not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error: any) {
        console.error('API Error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
};

async function handleListIssues(
    databaseUrl: string,
    tenantId: string,
    params: URLSearchParams
) {
    const projectId = params.get('projectId');
    const status = params.get('status');
    const assignee = params.get('assignee');
    const limit = parseInt(params.get('limit') || '50');
    const offset = parseInt(params.get('offset') || '0');

    let whereClause = 'WHERE i.tenant_id = $1 AND i.is_deleted = FALSE';
    const queryParams: any[] = [tenantId];
    let paramIndex = 2;

    if (projectId) {
        whereClause += ` AND i.project_id = $${paramIndex}`;
        queryParams.push(projectId);
        paramIndex++;
    }

    if (status) {
        whereClause += ` AND s.name = $${paramIndex}`;
        queryParams.push(status);
        paramIndex++;
    }

    if (assignee) {
        whereClause += ` AND i.assignee_id = $${paramIndex}`;
        queryParams.push(assignee);
        paramIndex++;
    }

    const result = await query(
        databaseUrl,
        `SELECT 
            i.*,
            it.name as issue_type_name,
            s.name as status_name,
            s.category as status_category,
            p.name as project_name
         FROM issues i
         JOIN issue_types it ON i.issue_type_id = it.id
         JOIN issue_statuses s ON i.status_id = s.id
         JOIN projects p ON i.project_id = p.id
         ${whereClause}
         ORDER BY i.created_at DESC
         LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
        [...queryParams, limit, offset]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { issues: result.rows }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleCreateIssue(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    body: any
) {
    const { projectId, summary, description, issueTypeId, statusId, priority, reporterId, assigneeId } = body;

    // Get project name and generate key from it
    const projectResult = await query(
        databaseUrl,
        'SELECT name FROM projects WHERE id = $1 AND tenant_id = $2',
        [projectId, tenantId]
    );

    if (projectResult.rows.length === 0) {
        throw new Error('Project not found');
    }

    // Generate project key from name (e.g., "My Project" -> "MP")
    const projectName = projectResult.rows[0].name;
    const projectKey = projectName
        .split(' ')
        .map((word: string) => word[0])
        .join('')
        .toUpperCase()
        .substring(0, 5) || 'PROJ';

    // Get next issue number
    const issueNumber = await query(
        databaseUrl,
        'SELECT get_next_issue_number($1, $2) as number',
        [tenantId, projectId]
    );

    const number = issueNumber.rows[0].number;
    const issueKey = `${projectKey}-${number}`;

    // Use provided status or get default
    let finalStatusId = statusId;
    if (!finalStatusId) {
        const statusResult = await query(
            databaseUrl,
            `SELECT s.id 
             FROM issue_statuses s
             WHERE s.tenant_id = $1
             AND s.name = 'To Do'
             LIMIT 1`,
            [tenantId]
        );
        finalStatusId = statusResult.rows[0].id;
    }

    // Create issue
    const result = await query(
        databaseUrl,
        `INSERT INTO issues (
            tenant_id, project_id, issue_key, issue_number,
            summary, description, issue_type_id, status_id,
            priority, reporter_id, assignee_id, created_by
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING *`,
        [
            tenantId, projectId, issueKey, number,
            summary, description || null, issueTypeId, finalStatusId,
            priority || 'MEDIUM', reporterId || userId, assigneeId || null, userId
        ]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { issue: result.rows[0] }
    }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleGetIssue(
    databaseUrl: string,
    tenantId: string,
    issueKey: string
) {
    const result = await query(
        databaseUrl,
        `SELECT 
            i.*,
            it.name as issue_type_name,
            s.name as status_name,
            p.name as project_name
         FROM issues i
         JOIN issue_types it ON i.issue_type_id = it.id
         JOIN issue_statuses s ON i.status_id = s.id
         JOIN projects p ON i.project_id = p.id
         WHERE i.issue_key = $1 AND i.tenant_id = $2 AND i.is_deleted = FALSE`,
        [issueKey, tenantId]
    );

    if (result.rows.length === 0) {
        return new Response(JSON.stringify({ error: 'Issue not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    return new Response(JSON.stringify({
        success: true,
        data: { issue: result.rows[0] }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleUpdateIssue(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    issueKey: string,
    body: any
) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    const allowedFields = ['summary', 'description', 'assignee_id', 'priority', 'story_points', 'due_date'];

    for (const field of allowedFields) {
        if (body[field] !== undefined) {
            updates.push(`${field} = $${paramIndex}`);
            values.push(body[field]);
            paramIndex++;
        }
    }

    if (updates.length === 0) {
        throw new Error('No fields to update');
    }

    updates.push(`updated_by = $${paramIndex}`);
    values.push(userId);
    paramIndex++;

    values.push(issueKey);
    values.push(tenantId);

    const result = await query(
        databaseUrl,
        `UPDATE issues 
         SET ${updates.join(', ')}, updated_at = NOW()
         WHERE issue_key = $${paramIndex} AND tenant_id = $${paramIndex + 1}
         RETURNING *`,
        values
    );

    if (result.rows.length === 0) {
        throw new Error('Issue not found');
    }

    return new Response(JSON.stringify({
        success: true,
        data: { issue: result.rows[0] }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleTransition(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    issueKey: string,
    body: any
) {
    const { transitionId } = body;

    // Get issue
    const issueResult = await query(
        databaseUrl,
        'SELECT id, status_id FROM issues WHERE issue_key = $1 AND tenant_id = $2',
        [issueKey, tenantId]
    );

    if (issueResult.rows.length === 0) {
        throw new Error('Issue not found');
    }

    const issue = issueResult.rows[0];

    // Execute transition
    const engine = new WorkflowEngine(databaseUrl);
    const result = await engine.executeTransition(transitionId, {
        issueId: issue.id,
        tenantId,
        userId,
        currentStatusId: issue.status_id
    });

    if (!result.success) {
        return new Response(JSON.stringify({
            success: false,
            error: result.error
        }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    return new Response(JSON.stringify({
        success: true,
        data: { newStatusId: result.newStatusId }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleGetTransitions(
    databaseUrl: string,
    tenantId: string,
    issueKey: string
) {
    // Get issue and workflow
    const issueResult = await query(
        databaseUrl,
        `SELECT i.status_id, p.id as project_id
         FROM issues i
         JOIN projects p ON i.project_id = p.id
         WHERE i.issue_key = $1 AND i.tenant_id = $2`,
        [issueKey, tenantId]
    );

    if (issueResult.rows.length === 0) {
        throw new Error('Issue not found');
    }

    const { status_id, project_id } = issueResult.rows[0];

    // Get workflow
    const workflowResult = await query(
        databaseUrl,
        `SELECT id FROM workflows 
         WHERE (project_id = $1 OR (project_id IS NULL AND is_default = TRUE))
         AND tenant_id = $2
         ORDER BY project_id NULLS LAST
         LIMIT 1`,
        [project_id, tenantId]
    );

    if (workflowResult.rows.length === 0) {
        throw new Error('Workflow not found');
    }

    const workflowId = workflowResult.rows[0].id;

    // Get available transitions
    const engine = new WorkflowEngine(databaseUrl);
    const transitions = await engine.getAvailableTransitions(workflowId, status_id, tenantId);

    return new Response(JSON.stringify({
        success: true,
        data: { transitions }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleSetCustomFields(
    databaseUrl: string,
    tenantId: string,
    issueKey: string,
    body: any
) {
    const { customFields } = body; // { fieldKey: value, ... }

    if (!customFields || typeof customFields !== 'object') {
        throw new Error('customFields object is required');
    }

    // Get issue
    const issueResult = await query(
        databaseUrl,
        'SELECT id, project_id, issue_type_id FROM issues WHERE issue_key = $1 AND tenant_id = $2 AND is_deleted = FALSE',
        [issueKey, tenantId]
    );

    if (issueResult.rows.length === 0) {
        throw new Error('Issue not found');
    }

    const issue = issueResult.rows[0];

    // Get applicable custom fields
    const fieldsResult = await query(
        databaseUrl,
        `SELECT * FROM custom_fields 
         WHERE tenant_id = $1 
         AND is_deleted = FALSE
         AND (project_id IS NULL OR project_id = $2)
         AND (issue_type_id IS NULL OR issue_type_id = $3)`,
        [tenantId, issue.project_id, issue.issue_type_id]
    );

    const fields = fieldsResult.rows;
    const validator = new CustomFieldValidator();

    // Validate all fields
    const validationResult = validator.validateAll(fields, customFields);
    if (!validationResult.valid) {
        return new Response(JSON.stringify({
            success: false,
            errors: validationResult.errors
        }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    // Upsert custom field values
    const results = [];
    for (const field of fields) {
        const value = customFields[field.field_key];

        if (value !== undefined) {
            const result = await query(
                databaseUrl,
                `INSERT INTO custom_field_values (tenant_id, issue_id, custom_field_id, value)
                 VALUES ($1, $2, $3, $4)
                 ON CONFLICT (issue_id, custom_field_id) 
                 DO UPDATE SET value = $4, updated_at = NOW()
                 RETURNING *`,
                [tenantId, issue.id, field.id, JSON.stringify({ value })]
            );
            results.push(result.rows[0]);
        }
    }

    return new Response(JSON.stringify({
        success: true,
        data: { customFieldValues: results }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleGetCustomFields(
    databaseUrl: string,
    tenantId: string,
    issueKey: string
) {
    // Get issue
    const issueResult = await query(
        databaseUrl,
        'SELECT id FROM issues WHERE issue_key = $1 AND tenant_id = $2 AND is_deleted = FALSE',
        [issueKey, tenantId]
    );

    if (issueResult.rows.length === 0) {
        throw new Error('Issue not found');
    }

    const issueId = issueResult.rows[0].id;

    // Use the helper function to get all custom fields with values
    const result = await query(
        databaseUrl,
        'SELECT * FROM get_issue_custom_fields($1)',
        [issueId]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { customFields: result.rows }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

