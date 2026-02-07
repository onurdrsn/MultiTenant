-- Migration 002: Seed Roles & Permissions
-- Establishes the permission system for multi-tenant authorization

-- ============================================================================
-- ROLES
-- ============================================================================
INSERT INTO roles (id, name, description, is_system) VALUES
    ('11111111-1111-1111-1111-111111111111', 'OWNER', 'Organization owner with full access. Cannot be removed.', TRUE),
    ('22222222-2222-2222-2222-222222222222', 'ADMIN', 'Administrator with user and project management capabilities.', TRUE),
    ('33333333-3333-3333-3333-333333333333', 'MEMBER', 'Standard member with task management on assigned items.', TRUE);

-- ============================================================================
-- PERMISSIONS
-- ============================================================================

-- User Management Permissions
INSERT INTO permissions (name, description, category) VALUES
    ('USER_INVITE', 'Invite new users to the organization', 'USER'),
    ('USER_REMOVE', 'Remove users from the organization', 'USER'),
    ('USER_ROLE_CHANGE', 'Change user roles within the organization', 'USER'),
    ('USER_VIEW_ALL', 'View all users in the organization', 'USER');

-- Project Management Permissions
INSERT INTO permissions (name, description, category) VALUES
    ('PROJECT_CREATE', 'Create new projects', 'PROJECT'),
    ('PROJECT_UPDATE', 'Update project details', 'PROJECT'),
    ('PROJECT_DELETE', 'Delete projects', 'PROJECT'),
    ('PROJECT_ARCHIVE', 'Archive/unarchive projects', 'PROJECT'),
    ('PROJECT_VIEW_ALL', 'View all projects in the organization', 'PROJECT');

-- Task Management Permissions
INSERT INTO permissions (name, description, category) VALUES
    ('TASK_CREATE', 'Create new tasks', 'TASK'),
    ('TASK_UPDATE', 'Update task details', 'TASK'),
    ('TASK_DELETE', 'Delete tasks', 'TASK'),
    ('TASK_ASSIGN', 'Assign tasks to users', 'TASK'),
    ('TASK_MOVE', 'Move tasks between statuses/positions', 'TASK'),
    ('TASK_COMMENT', 'Comment on tasks', 'TASK'),
    ('TASK_VIEW_ALL', 'View all tasks in projects', 'TASK');

-- Settings & Admin Permissions
INSERT INTO permissions (name, description, category) VALUES
    ('SETTINGS_UPDATE', 'Update organization settings', 'SETTINGS'),
    ('ACTIVITY_VIEW_ALL', 'View all activity logs', 'ACTIVITY'),
    ('ADMIN_PANEL_ACCESS', 'Access admin panel', 'ADMIN');

-- ============================================================================
-- ROLE-PERMISSION MAPPINGS
-- ============================================================================

-- OWNER: All permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT 
    '11111111-1111-1111-1111-111111111111',
    id
FROM permissions;

-- ADMIN: All except organization-level settings
INSERT INTO role_permissions (role_id, permission_id)
SELECT 
    '22222222-2222-2222-2222-222222222222',
    id
FROM permissions
WHERE name NOT IN ('SETTINGS_UPDATE');

-- MEMBER: Task operations on assigned items, view projects
INSERT INTO role_permissions (role_id, permission_id)
SELECT 
    '33333333-3333-3333-3333-333333333333',
    id
FROM permissions
WHERE name IN (
    'TASK_CREATE',
    'TASK_UPDATE',
    'TASK_COMMENT',
    'TASK_MOVE',
    'PROJECT_VIEW_ALL',
    'USER_VIEW_ALL'
);

-- Track migration
INSERT INTO schema_migrations (migration_name) VALUES ('002_seed_roles_permissions.sql');
