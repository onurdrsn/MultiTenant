/**
 * erp-api/db/queries/auth.ts
 * Authentication-related database queries
 */

import { query } from '../pool';
import { Role } from 'erp-core';

export interface UserRecord {
    id: string;
    email: string;
    password_hash: string;
    first_name: string;
    last_name: string;
    is_active: boolean;
    is_deleted: boolean;
    created_at: Date;
    updated_at: Date;
}

export interface UserTenantRecord {
    user_id: string;
    tenant_id: string;
    role_id: string;
    role_name: string;
    tenant_name: string;
    tenant_slug: string;
}

/**
 * Find user by email
 */
export async function findUserByEmail(
    email: string
): Promise<UserRecord | null> {
    const result = await query<UserRecord>(
        `SELECT id, email, password_hash, first_name, last_name, 
            is_active, is_deleted, created_at, updated_at
     FROM users
     WHERE email = $1 AND is_deleted = FALSE`,
        [email]
    );

    return result.rows[0] || null;
}

/**
 * Find user by ID
 */
export async function findUserById(
    userId: string
): Promise<UserRecord | null> {
    const result = await query<UserRecord>(
        `SELECT id, email, password_hash, first_name, last_name, 
            is_active, is_deleted, created_at, updated_at
     FROM users
     WHERE id = $1 AND is_deleted = FALSE`,
        [userId]
    );

    return result.rows[0] || null;
}

/**
 * Get user's tenants with roles
 */
export async function getUserTenants(
    userId: string
): Promise<UserTenantRecord[]> {
    const result = await query<UserTenantRecord>(
        `SELECT 
       ut.user_id,
       ut.tenant_id,
       ut.role_id,
       r.name as role_name,
       t.name as tenant_name,
       t.slug as tenant_slug
     FROM user_tenants ut
     JOIN tenants t ON t.id = ut.tenant_id
     JOIN roles r ON r.id = ut.role_id
     WHERE ut.user_id = $1 
       AND ut.is_active = TRUE 
       AND ut.is_deleted = FALSE
       AND t.is_active = TRUE
       AND t.is_deleted = FALSE
     ORDER BY t.name`,
        [userId]
    );

    return result.rows;
}

/**
 * Create a new user
 */
export async function createUser(
    email: string,
    passwordHash: string,
    firstName: string,
    lastName: string
): Promise<UserRecord> {
    const result = await query<UserRecord>(
        `INSERT INTO users (email, password_hash, first_name, last_name)
     VALUES ($1, $2, $3, $4)
     RETURNING id, email, password_hash, first_name, last_name, 
               is_active, is_deleted, created_at, updated_at`,
        [email, passwordHash, firstName, lastName]
    );

    return result.rows[0];
}

/**
 * Create a new tenant
 */
export async function createTenant(
    name: string,
    slug: string
): Promise<{ id: string; name: string; slug: string }> {
    const result = await query<{ id: string; name: string; slug: string }>(
        `INSERT INTO tenants (name, slug)
     VALUES ($1, $2)
     RETURNING id, name, slug`,
        [name, slug]
    );

    return result.rows[0];
}

/**
 * Bind user to tenant with role
 */
export async function bindUserToTenant(
    userId: string,
    tenantId: string,
    roleId: string
): Promise<void> {
    await query(
        `INSERT INTO user_tenants (user_id, tenant_id, role_id)
     VALUES ($1, $2, $3)`,
        [userId, tenantId, roleId]
    );
}

/**
 * Get role ID by name
 */
export async function getRoleIdByName(
    roleName: Role
): Promise<string | null> {
    const result = await query<{ id: string }>(
        `SELECT id FROM roles WHERE name = $1`,
        [roleName]
    );

    return result.rows[0]?.id || null;
}

/**
 * Check if email is already taken
 */
export async function isEmailTaken(email: string): Promise<boolean> {
    const result = await query(
        `SELECT id FROM users WHERE email = $1 AND is_deleted = FALSE`,
        [email]
    );

    return result.rows.length > 0;
}

/**
 * Check if tenant slug is already taken
 */
export async function isSlugTaken(slug: string): Promise<boolean> {
    const result = await query(
        `SELECT id FROM tenants WHERE slug = $1 AND is_deleted = FALSE`,
        [slug]
    );

    return result.rows.length > 0;
}
