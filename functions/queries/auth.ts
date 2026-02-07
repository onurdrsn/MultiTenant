/**
 * Database queries for authentication
 * Cloudflare-compatible version
 */

import { query } from '../db';

interface User {
    id: string;
    email: string;
    password_hash: string;
    first_name: string;
    last_name: string;
    is_active: boolean;
    is_deleted: boolean;
}

interface Tenant {
    id: string;
    name: string;
    slug: string;
    is_active: boolean;
}

interface UserTenant {
    user_id: string;
    tenant_id: string;
    role: string;
}

/**
 * Find user by email
 */
export async function findUserByEmail(
    databaseUrl: string,
    email: string
): Promise<User | null> {
    const result = await query<User>(
        databaseUrl,
        'SELECT * FROM users WHERE email = $1 AND is_deleted = FALSE',
        [email]
    );
    return result.rows[0] || null;
}

/**
 * Find user by ID
 */
export async function findUserById(
    databaseUrl: string,
    userId: string
): Promise<User | null> {
    const result = await query<User>(
        databaseUrl,
        'SELECT * FROM users WHERE id = $1 AND is_deleted = FALSE',
        [userId]
    );
    return result.rows[0] || null;
}

/**
 * Get user's tenants with roles
 */
export async function getUserTenants(
    databaseUrl: string,
    userId: string
): Promise<Array<Tenant & { role: string }>> {
    const result = await query(
        databaseUrl,
        `SELECT t.id, t.name, t.slug, t.is_active, ut.role
         FROM tenants t
         INNER JOIN user_tenants ut ON t.id = ut.tenant_id
         WHERE ut.user_id = $1 
         AND ut.is_deleted = FALSE 
         AND t.is_deleted = FALSE
         ORDER BY t.created_at DESC`,
        [userId]
    );
    return result.rows;
}

/**
 * Find tenant by slug
 */
export async function findTenantBySlug(
    databaseUrl: string,
    slug: string
): Promise<Tenant | null> {
    const result = await query<Tenant>(
        databaseUrl,
        'SELECT * FROM tenants WHERE slug = $1 AND is_deleted = FALSE',
        [slug]
    );
    return result.rows[0] || null;
}
