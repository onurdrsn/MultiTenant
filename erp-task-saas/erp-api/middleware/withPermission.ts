/**
 * erp-api/middleware/withPermission.ts
 * Permission enforcement middleware
 * Validates user has required permission before allowing operation
 */

import { Permission, Role } from 'erp-core';
import { can } from 'erp-core';
import {
    AuthenticatedHandler,
    forbiddenResponse,
    unauthorizedResponse,
} from './types';

/**
 * Permission middleware factory
 * Creates middleware that checks if user has required permission
 * Must be used AFTER withAuth
 */
export function withPermission(
    requiredPermission: Permission
): (handler: AuthenticatedHandler) => AuthenticatedHandler {
    return (handler: AuthenticatedHandler): AuthenticatedHandler => {
        return async (event, context) => {
            // Ensure user is authenticated
            if (!event.user) {
                return unauthorizedResponse('Authentication required');
            }

            const { role } = event.user;

            // Validate role
            if (!Object.values(Role).includes(role as Role)) {
                console.error('Invalid role:', role);
                return forbiddenResponse('Invalid role');
            }

            // Check if user's role has the required permission
            const hasPermission = can(role as Role, requiredPermission);

            if (!hasPermission) {
                console.warn(
                    `Permission denied: ${role} does not have ${requiredPermission}`,
                    {
                        userId: event.user.userId,
                        tenantId: event.user.tenantId,
                    }
                );
                return forbiddenResponse(
                    `Insufficient permissions: ${requiredPermission} required`
                );
            }

            // User has permission, proceed with handler
            return await handler(event, context);
        };
    };
}

/**
 * Helper to check permission without middleware
 * Useful for conditional logic within handlers
 */
export function userHasPermission(
    userRole: string,
    permission: Permission
): boolean {
    if (!Object.values(Role).includes(userRole as Role)) {
        return false;
    }

    return can(userRole as Role, permission);
}

/**
 * Helper to check if user has ANY of the provided permissions
 */
export function userHasAnyPermission(
    userRole: string,
    permissions: Permission[]
): boolean {
    if (!Object.values(Role).includes(userRole as Role)) {
        return false;
    }

    return permissions.some(permission => can(userRole as Role, permission));
}

/**
 * Helper to check if user has ALL of the provided permissions
 */
export function userHasAllPermissions(
    userRole: string,
    permissions: Permission[]
): boolean {
    if (!Object.values(Role).includes(userRole as Role)) {
        return false;
    }

    return permissions.every(permission => can(userRole as Role, permission));
}
