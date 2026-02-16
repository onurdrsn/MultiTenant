
import { Client } from '@neondatabase/serverless';

interface WebhookPayload {
    event: string;
    data: any;
    timestamp: string;
}

export class WebhookDispatcher {
    constructor(private databaseUrl: string) { }

    async dispatch(tenantId: string, eventType: string, payload: any) {
        const client = new Client(this.databaseUrl);
        await client.connect();

        try {
            // 1. Fetch active webhooks for this tenant that subscribe to this event
            // Note: In a real implementation we would filter by event type in the query using JSONB containment
            // e.g. WHERE events @> '["ISSUE_CREATED"]'
            const { rows: webhooks } = await client.query(
                `SELECT id, url, secret, events 
                 FROM webhooks 
                 WHERE tenant_id = $1 AND is_active = TRUE`,
                [tenantId]
            );

            const matchingWebhooks = webhooks.filter(wh =>
                wh.events.includes(eventType) || wh.events.includes('*')
            );

            console.log(`[WebhookDispatcher] Found ${matchingWebhooks.length} matching webhooks for ${eventType}`);

            for (const webhook of matchingWebhooks) {
                await this.sendWebhook(client, webhook, eventType, payload);
            }

        } catch (error) {
            console.error('[WebhookDispatcher] Error dispatching webhooks:', error);
            throw error;
        } finally {
            await client.end();
        }
    }

    private async sendWebhook(client: Client, webhook: any, eventType: string, data: any) {
        const timestamp = new Date().toISOString();
        const payload: WebhookPayload = {
            event: eventType,
            data,
            timestamp
        };

        const payloadString = JSON.stringify(payload);

        // Create delivery record
        const { rows } = await client.query(
            `INSERT INTO webhook_deliveries (webhook_id, event_type, payload, status)
             VALUES ($1, $2, $3, 'PENDING')
             RETURNING id`,
            [webhook.id, eventType, payload]
        );
        const deliveryId = rows[0].id;

        try {
            const headers: Record<string, string> = {
                'Content-Type': 'application/json',
                'X-Webhook-Event': eventType,
                'X-Webhook-Delivery': deliveryId,
                'User-Agent': 'Tenant-SaaS-Webhook/1.0'
            };

            if (webhook.secret) {
                headers['X-Hub-Signature-256'] = await this.generateSignature(webhook.secret, payloadString);
            }

            const startTime = Date.now();
            const response = await fetch(webhook.url, {
                method: 'POST',
                headers,
                body: payloadString
            });
            const duration = Date.now() - startTime;

            const responseBody = await response.text();

            // Update delivery record
            await client.query(
                `UPDATE webhook_deliveries 
                 SET status = $1, response_status = $2, response_body = $3, completed_at = NOW(), attempt_count = 1
                 WHERE id = $4`,
                [response.ok ? 'SUCCESS' : 'FAILED', response.status, responseBody.substring(0, 1000), deliveryId]
            );

            if (!response.ok) {
                console.warn(`[WebhookDispatcher] Webhook ${webhook.id} failed with status ${response.status}`);
            }

        } catch (error) {
            console.error(`[WebhookDispatcher] Failed to send webhook ${webhook.id}:`, error);

            await client.query(
                `UPDATE webhook_deliveries 
                 SET status = 'FAILED', error_message = $1, completed_at = NOW(), attempt_count = 1
                 WHERE id = $2`,
                [error instanceof Error ? error.message : String(error), deliveryId]
            );
        }
    }

    private async generateSignature(secret: string, payload: string): Promise<string> {
        const encoder = new TextEncoder();
        const keyData = encoder.encode(secret);
        const msgData = encoder.encode(payload);

        const cryptoKey = await crypto.subtle.importKey(
            'raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
        );

        const signature = await crypto.subtle.sign('HMAC', cryptoKey, msgData);
        return 'sha256=' + Array.from(new Uint8Array(signature))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
    }
}
