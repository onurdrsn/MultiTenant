/**
 * erp-core/permissions/role-mappings.ts
 * Role-to-Permission mappings (must match database seed)
 */

import { Role, Permission } from './types';

// ============================================================================
// ROLE-PERMISSION MATRIX
// ============================================================================

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
    [Role.OWNER]: [
        // All permissions
        Permission.USER_INVITE,
        Permission.USER_REMOVE,
        Permission.USER_ROLE_CHANGE,
        Permission.USER_VIEW_ALL,
        Permission.PROJECT_CREATE,
        Permission.PROJECT_UPDATE,
        Permission.PROJECT_DELETE,
        Permission.PROJECT_ARCHIVE,
        Permission.PROJECT_VIEW_ALL,
        Permission.TASK_CREATE,
        Permission.TASK_UPDATE,
        Permission.TASK_DELETE,
        Permission.TASK_ASSIGN,
        Permission.TASK_MOVE,
        Permission.TASK_COMMENT,
        Permission.TASK_VIEW_ALL,
        Permission.SETTINGS_UPDATE,
        Permission.ACTIVITY_VIEW_ALL,
        Permission.ADMIN_PANEL_ACCESS,
    ],

    [Role.ADMIN]: [
        // All except SETTINGS_UPDATE
        Permission.USER_INVITE,
        Permission.USER_REMOVE,
        Permission.USER_ROLE_CHANGE,
        Permission.USER_VIEW_ALL,
        Permission.PROJECT_CREATE,
        Permission.PROJECT_UPDATE,
        Permission.PROJECT_DELETE,
        Permission.PROJECT_ARCHIVE,
        Permission.PROJECT_VIEW_ALL,
        Permission.TASK_CREATE,
        Permission.TASK_UPDATE,
        Permission.TASK_DELETE,
        Permission.TASK_ASSIGN,
        Permission.TASK_MOVE,
        Permission.TASK_COMMENT,
        Permission.TASK_VIEW_ALL,
        Permission.ACTIVITY_VIEW_ALL,
        Permission.ADMIN_PANEL_ACCESS,
    ],

    [Role.MEMBER]: [
        // Task operations and viewing
        Permission.TASK_CREATE,
        Permission.TASK_UPDATE,
        Permission.TASK_COMMENT,
        Permission.TASK_MOVE,
        Permission.PROJECT_VIEW_ALL,
        Permission.USER_VIEW_ALL,
    ],
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Check if a role has a specific permission
 */
export function roleHasPermission(role: Role, permission: Permission): boolean {
    return ROLE_PERMISSIONS[role].includes(permission);
}

/**
 * Get all permissions for a role
 */
export function getRolePermissions(role: Role): Permission[] {
    return ROLE_PERMISSIONS[role];
}

/**
 * Check if a user can perform an action
 * This is the core authorization check
 */
export function can(userRole: Role, permission: Permission): boolean {
    return roleHasPermission(userRole, permission);
}
