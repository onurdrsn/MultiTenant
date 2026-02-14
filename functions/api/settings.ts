import { successResponse, errorResponse, extractToken, verifyToken } from '../auth-utils';
import { query } from '../db';

/**
 * Tenant settings database queries
 */

export interface TenantSettings {
    id: string;
    tenant_id: string;
    maintenance_mode: boolean;
    allow_new_members: boolean;
    email_notifications: boolean;
    updated_at: string;
    updated_by?: string;
    created_at: string;
}

async function getTenantSettings(
    databaseUrl: string,
    tenantId: string
): Promise<TenantSettings | null> {
    const result = await query<TenantSettings>(
        databaseUrl,
        'SELECT * FROM tenant_settings WHERE tenant_id = $1',
        [tenantId]
    );
    return result.rows[0] || null;
}

async function createDefaultSettings(
    databaseUrl: string,
    tenantId: string
): Promise<TenantSettings> {
    const result = await query<TenantSettings>(
        databaseUrl,
        `INSERT INTO tenant_settings (tenant_id)
         VALUES ($1)
         RETURNING *`,
        [tenantId]
    );
    return result.rows[0];
}

async function updateTenantSettings(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    settings: Partial<Omit<TenantSettings, 'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'updated_by'>>
): Promise<TenantSettings> {
    const fields: string[] = ['updated_by = $1'];
    const values: any[] = [userId];
    let paramIndex = 2;

    if (settings.maintenance_mode !== undefined) {
        fields.push(`maintenance_mode = $${paramIndex++}`);
        values.push(settings.maintenance_mode);
    }
    if (settings.allow_new_members !== undefined) {
        fields.push(`allow_new_members = $${paramIndex++}`);
        values.push(settings.allow_new_members);
    }
    if (settings.email_notifications !== undefined) {
        fields.push(`email_notifications = $${paramIndex++}`);
        values.push(settings.email_notifications);
    }

    values.push(tenantId);

    const result = await query<TenantSettings>(
        databaseUrl,
        `UPDATE tenant_settings
         SET ${fields.join(', ')}
         WHERE tenant_id = $${paramIndex}
         RETURNING *`,
        values
    );
    return result.rows[0];
}

/**
 * GET /api/settings - Get organization settings
 * PATCH /api/settings - Update settings (OWNER/ADMIN only)
 */
export const onRequest: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string }> = async (context) => {
    try {
        const { request, env } = context;
        const token = extractToken(request);

        if (!token) {
            return errorResponse('Unauthorized', 401);
        }

        const user = await verifyToken(token, env.JWT_SECRET);
        if (!user) {
            return errorResponse('Invalid token', 401);
        }

        // GET - Get organization settings
        if (request.method === 'GET') {
            let settings = await getTenantSettings(env.DATABASE_URL, user.tenantId);

            // Create default settings if they don't exist
            if (!settings) {
                settings = await createDefaultSettings(env.DATABASE_URL, user.tenantId);
            }

            return successResponse({ settings });
        }

        // PATCH - Update settings (OWNER/ADMIN only)
        if (request.method === 'PATCH') {
            if (user.role !== 'OWNER' && user.role !== 'ADMIN') {
                return errorResponse('Forbidden: Only OWNER and ADMIN can update settings', 403);
            }

            const body = await request.json() as Partial<TenantSettings>;

            // Ensure settings exist
            let existing = await getTenantSettings(env.DATABASE_URL, user.tenantId);
            if (!existing) {
                existing = await createDefaultSettings(env.DATABASE_URL, user.tenantId);
            }

            const updated = await updateTenantSettings(
                env.DATABASE_URL,
                user.tenantId,
                user.userId,
                body
            );

            return successResponse({
                settings: updated,
                message: 'Settings updated successfully'
            });
        }

        return errorResponse('Method not allowed', 405);

    } catch (error: any) {
        console.error('Settings API Error:', error);
        return errorResponse(error.message || 'Internal server error', 500);
    }
};
