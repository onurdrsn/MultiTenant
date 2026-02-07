/**
 * erp-core/domain/types.ts
 * Core domain type definitions shared across frontend and backend
 */

// ============================================================================
// ENTITY TYPES
// ============================================================================

export interface Tenant {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
    isDeleted: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface User {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
    isDeleted: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface UserTenant {
    id: string;
    userId: string;
    tenantId: string;
    roleId: string;
    roleName: string; // Denormalized for convenience
    isActive: boolean;
    isDeleted: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface Project {
    id: string;
    tenantId: string;
    name: string;
    description: string | null;
    isArchived: boolean;
    isDeleted: boolean;
    createdBy: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface Task {
    id: string;
    tenantId: string;
    projectId: string;
    title: string;
    description: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    position: number;
    assignedTo: string | null;
    dueDate: Date | null;
    isDeleted: boolean;
    createdBy: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface TaskComment {
    id: string;
    tenantId: string;
    taskId: string;
    userId: string;
    content: string;
    parentCommentId: string | null;
    isDeleted: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface ActivityLog {
    id: string;
    tenantId: string;
    userId: string;
    action: ActivityAction;
    entityType: EntityType;
    entityId: string;
    metadata: Record<string, any>;
    createdAt: Date;
}

// ============================================================================
// ENUMS
// ============================================================================

export enum TaskStatus {
    TODO = 'TODO',
    IN_PROGRESS = 'IN_PROGRESS',
    DONE = 'DONE',
    BLOCKED = 'BLOCKED',
}

export enum TaskPriority {
    LOW = 'LOW',
    MEDIUM = 'MEDIUM',
    HIGH = 'HIGH',
    URGENT = 'URGENT',
}

export enum ActivityAction {
    CREATED = 'CREATED',
    UPDATED = 'UPDATED',
    DELETED = 'DELETED',
    MOVED = 'MOVED',
    ASSIGNED = 'ASSIGNED',
    COMMENTED = 'COMMENTED',
    ARCHIVED = 'ARCHIVED',
    RESTORED = 'RESTORED',
}

export enum EntityType {
    TENANT = 'TENANT',
    USER = 'USER',
    PROJECT = 'PROJECT',
    TASK = 'TASK',
    COMMENT = 'COMMENT',
}
