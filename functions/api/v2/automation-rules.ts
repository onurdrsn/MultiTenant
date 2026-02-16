import { createResponse, parseBody } from '../../utils/http';
import { withAuth } from '../../utils/auth-middleware';
import { Client } from '@neondatabase/serverless';

// POST /api/v2/automation-rules - Create new rule
export const onRequestPost = withAuth(async ({ request, env, data }) => {
    const { tenantId, user } = data;
    const body = await parseBody<any>(request);

    // Basic validation
    if (!body.name || !body.trigger_type) {
        return createResponse({ error: 'Name and trigger_type are required' }, 400);
    }

    const client = new Client(env.DATABASE_URL);
    await client.connect();

    try {
        const { rows } = await client.query(
            `INSERT INTO automation_rules 
             (tenant_id, name, description, trigger_type, conditions, actions, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING id, name, trigger_type, is_active, created_at`,
            [
                tenantId,
                body.name,
                body.description,
                body.trigger_type,
                JSON.stringify(body.conditions || []),
                JSON.stringify(body.actions || []),
                user.id
            ]
        );

        return createResponse(rows[0], 201);
    } catch (error) {
        console.error('[AutomationRules] Create error:', error);
        return createResponse({ error: 'Failed to create automation rule' }, 500);
    } finally {
        await client.end();
    }
});

// GET /api/v2/automation-rules - List rules
export const onRequestGet = withAuth(async ({ request, env, data }) => {
    const { tenantId } = data;
    const client = new Client(env.DATABASE_URL);
    await client.connect();

    try {
        const { rows } = await client.query(
            `SELECT id, name, description, trigger_type, conditions, actions, is_active, created_at 
             FROM automation_rules 
             WHERE tenant_id = $1 
             ORDER BY created_at DESC`,
            [tenantId]
        );

        return createResponse(rows);
    } catch (error) {
        console.error('[AutomationRules] List error:', error);
        return createResponse({ error: 'Failed to list automation rules' }, 500);
    } finally {
        await client.end();
    }
});
