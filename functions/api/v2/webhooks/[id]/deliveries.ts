import { createResponse } from '../../../../utils/http';
import { withAuth } from '../../../../utils/auth-middleware';
import { Client } from '@neondatabase/serverless';

// GET /api/v2/webhooks/:id/deliveries - Get delivery history
export const onRequestGet = withAuth(async ({ request, env, params, data }) => {
    const { id } = params;
    const { tenantId } = data;

    if (!id) {
        return createResponse({ error: 'Webhook ID is required' }, 400);
    }

    const client = new Client(env.DATABASE_URL);
    await client.connect();

    try {
        // Verify webhook belongs to tenant
        const { rowCount } = await client.query(
            'SELECT 1 FROM webhooks WHERE id = $1 AND tenant_id = $2',
            [id, tenantId]
        );

        if (rowCount === 0) {
            return createResponse({ error: 'Webhook not found' }, 404);
        }

        const { rows } = await client.query(
            `SELECT id, event_type, status, response_status, created_at, completed_at, attempt_count 
             FROM webhook_deliveries 
             WHERE webhook_id = $1 
             ORDER BY created_at DESC 
             LIMIT 50`,
            [id]
        );

        return createResponse(rows);
    } catch (error) {
        console.error('[WebhookDeliveries] List error:', error);
        return createResponse({ error: 'Failed to list deliveries' }, 500);
    } finally {
        await client.end();
    }
});
