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
    email_verified_at?: string; // ISO timestamp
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
/**
 * Create a new user
 */
export async function createUser(
    databaseUrl: string,
    user: {
        email: string;
        passwordHash: string;
        firstName: string;
        lastName: string;
    }
): Promise<User> {
    // Generate 6-digit verification token
    const verificationToken = Math.floor(100000 + Math.random() * 900000).toString();

    // Log for manual verification (since we don't have an email provider yet)
    console.log(`[EMAIL MOCK] Verification token for ${user.email}: ${verificationToken}`);

    const result = await query<User>(
        databaseUrl,
        `INSERT INTO users (email, password_hash, first_name, last_name, verification_token)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [user.email, user.passwordHash, user.firstName, user.lastName, verificationToken]
    );
    return result.rows[0];
}

/**
 * Verify user email
 */
export async function verifyUserEmail(
    databaseUrl: string,
    email: string,
    token: string
): Promise<boolean> {
    const result = await query(
        databaseUrl,
        `UPDATE users 
         SET email_verified = TRUE, verification_token = NULL 
         WHERE email = $1 AND verification_token = $2 AND is_deleted = FALSE
         RETURNING id`,
        [email, token]
    );
    return (result.rowCount || 0) > 0;
}

export async function getUsersByTenant(
    databaseUrl: string,
    tenantId: string
): Promise<any[]> {
    const result = await query(
        databaseUrl,
        `SELECT u.id, u.email, u.first_name, u.last_name, r.name as role, u.is_active
         FROM users u
         JOIN user_tenants ut ON u.id = ut.user_id
         JOIN roles r ON ut.role_id = r.id
         WHERE ut.tenant_id = $1 AND u.is_deleted = FALSE AND ut.is_deleted = FALSE
         ORDER BY u.first_name, u.last_name`,
        [tenantId]
    );
    return result.rows.map(row => ({
        id: row.id,
        name: `${row.first_name} ${row.last_name}`,
        email: row.email,
        role: row.role,
        status: row.is_active ? 'Active' : 'Inactive'
    }));
}
