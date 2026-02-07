/**
 * erp-api/middleware/withTenant.ts
 * Tenant isolation middleware
 * CRITICAL: Ensures all operations are scoped to authenticated tenant
 */

import { query } from '../db/pool';
import {
    AuthenticatedHandler,
    forbiddenResponse,
    unauthorizedResponse,
} from './types';

/**
 * Tenant validation middleware
 * Verifies tenant exists and is active
 * Must be used AFTER withAuth
 */
export function withTenant(
    handler: AuthenticatedHandler
): AuthenticatedHandler {
    return async (event, context) => {
        // Ensure user is authenticated
        if (!event.user) {
            return unauthorizedResponse('Authentication required');
        }

        const { tenantId } = event.user;

        try {
            // Verify tenant exists and is active
            const result = await query(
                `SELECT id, name, is_active, is_deleted 
         FROM tenants 
         WHERE id = $1`,
                [tenantId]
            );

            if (result.rows.length === 0) {
                console.error('Tenant not found:', tenantId);
                return forbiddenResponse('Tenant not found');
            }

            const tenant = result.rows[0];

            if (tenant.is_deleted) {
                return forbiddenResponse('Tenant has been deleted');
            }

            if (!tenant.is_active) {
                return forbiddenResponse('Tenant is inactive');
            }

            // Tenant is valid, proceed with handler
            return await handler(event, context);

        } catch (error) {
            console.error('Tenant validation error:', error);
            return forbiddenResponse('Tenant validation failed');
        }
    };
}

/**
 * Helper to verify user has access to specific tenant
 * Used when tenant_id is provided in request body/params
 */
export async function verifyUserTenantAccess(
    userId: string,
    tenantId: string
): Promise<boolean> {
    try {
        const result = await query(
            `SELECT id FROM user_tenants 
       WHERE user_id = $1 AND tenant_id = $2 
       AND is_active = TRUE AND is_deleted = FALSE`,
            [userId, tenantId]
        );

        return result.rows.length > 0;
    } catch (error) {
        console.error('User tenant access check failed:', error);
        return false;
    }
}
