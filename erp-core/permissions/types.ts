/**
 * erp-core/permissions/types.ts
 * Permission and role type definitions
 */

// ============================================================================
// ROLES
// ============================================================================

export enum Role {
    OWNER = 'OWNER',
    ADMIN = 'ADMIN',
    MEMBER = 'MEMBER',
}

// ============================================================================
// PERMISSIONS
// ============================================================================

export enum Permission {
    // User Management
    USER_INVITE = 'USER_INVITE',
    USER_REMOVE = 'USER_REMOVE',
    USER_ROLE_CHANGE = 'USER_ROLE_CHANGE',
    USER_VIEW_ALL = 'USER_VIEW_ALL',

    // Project Management
    PROJECT_CREATE = 'PROJECT_CREATE',
    PROJECT_UPDATE = 'PROJECT_UPDATE',
    PROJECT_DELETE = 'PROJECT_DELETE',
    PROJECT_ARCHIVE = 'PROJECT_ARCHIVE',
    PROJECT_VIEW_ALL = 'PROJECT_VIEW_ALL',

    // Task Management
    TASK_CREATE = 'TASK_CREATE',
    TASK_UPDATE = 'TASK_UPDATE',
    TASK_DELETE = 'TASK_DELETE',
    TASK_ASSIGN = 'TASK_ASSIGN',
    TASK_MOVE = 'TASK_MOVE',
    TASK_COMMENT = 'TASK_COMMENT',
    TASK_VIEW_ALL = 'TASK_VIEW_ALL',

    // Settings & Admin
    SETTINGS_UPDATE = 'SETTINGS_UPDATE',
    ACTIVITY_VIEW_ALL = 'ACTIVITY_VIEW_ALL',
    ADMIN_PANEL_ACCESS = 'ADMIN_PANEL_ACCESS',
}

export enum PermissionCategory {
    USER = 'USER',
    PROJECT = 'PROJECT',
    TASK = 'TASK',
    SETTINGS = 'SETTINGS',
    ACTIVITY = 'ACTIVITY',
    ADMIN = 'ADMIN',
}
