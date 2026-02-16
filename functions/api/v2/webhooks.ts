import { createResponse, parseBody } from '../../utils/http';
import { withAuth } from '../../utils/auth-middleware';
import { Client } from '@neondatabase/serverless';

// POST /api/v2/webhooks - Create new webhook
export const onRequestPost = withAuth(async ({ request, env, data }) => {
    const { tenantId, user } = data;
    const body = await parseBody<any>(request);

    if (!body.name || !body.url) {
        return createResponse({ error: 'Name and URL are required' }, 400);
    }

    const client = new Client(env.DATABASE_URL);
    await client.connect();

    try {
        const { rows } = await client.query(
            `INSERT INTO webhooks 
             (tenant_id, name, url, secret, events, created_by)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING id, name, url, events, is_active, created_at`,
            [
                tenantId,
                body.name,
                body.url,
                body.secret,
                JSON.stringify(body.events || []),
                user.id
            ]
        );

        return createResponse(rows[0], 201);
    } catch (error) {
        console.error('[Webhooks] Create error:', error);
        return createResponse({ error: 'Failed to create webhook' }, 500);
    } finally {
        await client.end();
    }
});

// GET /api/v2/webhooks - List webhooks
export const onRequestGet = withAuth(async ({ request, env, data }) => {
    const { tenantId } = data;
    const client = new Client(env.DATABASE_URL);
    await client.connect();

    try {
        const { rows } = await client.query(
            `SELECT id, name, url, events, is_active, failure_count, last_failure_at, created_at 
             FROM webhooks 
             WHERE tenant_id = $1 
             ORDER BY created_at DESC`,
            [tenantId]
        );

        return createResponse(rows);
    } catch (error) {
        console.error('[Webhooks] List error:', error);
        return createResponse({ error: 'Failed to list webhooks' }, 500);
    } finally {
        await client.end();
    }
});
