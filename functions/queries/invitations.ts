/**
 * Database queries for user invitations
 */

import { query } from '../db';

interface Invitation {
    id: string;
    tenant_id: string;
    email: string;
    role_id: string;
    invited_by: string;
    status: 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'CANCELLED';
    token: string;
    expires_at: string;
    accepted_at?: string;
    created_at: string;
}

/**
 * Create a new invitation
 */
export async function createInvitation(
    databaseUrl: string,
    data: {
        tenantId: string;
        email: string;
        roleId: string;
        invitedBy: string;
        token: string;
        expiresAt: Date;
    }
): Promise<Invitation> {
    const result = await query<Invitation>(
        databaseUrl,
        `INSERT INTO user_invitations (tenant_id, email, role_id, invited_by, token, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [data.tenantId, data.email, data.roleId, data.invitedBy, data.token, data.expiresAt.toISOString()]
    );
    return result.rows[0];
}

/**
 * Get invitation by token
 */
export async function getInvitationByToken(
    databaseUrl: string,
    token: string
): Promise<Invitation | null> {
    const result = await query<Invitation>(
        databaseUrl,
        `SELECT * FROM user_invitations 
         WHERE token = $1 AND is_deleted = FALSE`,
        [token]
    );
    return result.rows[0] || null;
}

/**
 * Get pending invitations for a tenant
 */
export async function getPendingInvitations(
    databaseUrl: string,
    tenantId: string
): Promise<Array<Invitation & { role_name: string; invited_by_name: string }>> {
    const result = await query(
        databaseUrl,
        `SELECT 
            i.*,
            r.name as role_name,
            CONCAT(u.first_name, ' ', u.last_name) as invited_by_name
         FROM user_invitations i
         JOIN roles r ON i.role_id = r.id
         JOIN users u ON i.invited_by = u.id
         WHERE i.tenant_id = $1 
         AND i.status = 'PENDING'
         AND i.is_deleted = FALSE
         AND i.expires_at > NOW()
         ORDER BY i.created_at DESC`,
        [tenantId]
    );
    return result.rows;
}

/**
 * Accept an invitation
 */
export async function acceptInvitation(
    databaseUrl: string,
    token: string,
    userId: string
): Promise<boolean> {
    const result = await query(
        databaseUrl,
        `UPDATE user_invitations
         SET status = 'ACCEPTED', accepted_at = NOW()
         WHERE token = $1 AND status = 'PENDING' AND expires_at > NOW()
         RETURNING id`,
        [token]
    );
    return (result.rowCount || 0) > 0;
}

/**
 * Cancel an invitation
 */
export async function cancelInvitation(
    databaseUrl: string,
    invitationId: string,
    tenantId: string
): Promise<boolean> {
    const result = await query(
        databaseUrl,
        `UPDATE user_invitations
         SET status = 'CANCELLED'
         WHERE id = $1 AND tenant_id = $2 AND status = 'PENDING'
         RETURNING id`,
        [invitationId, tenantId]
    );
    return (result.rowCount || 0) > 0;
}

/**
 * Resend invitation (update expiry and generate new token)
 */
export async function resendInvitation(
    databaseUrl: string,
    invitationId: string,
    tenantId: string,
    newToken: string,
    newExpiresAt: Date
): Promise<boolean> {
    const result = await query(
        databaseUrl,
        `UPDATE user_invitations
         SET token = $1, expires_at = $2, updated_at = NOW()
         WHERE id = $3 AND tenant_id = $4 AND status = 'PENDING'
         RETURNING id`,
        [newToken, newExpiresAt.toISOString(), invitationId, tenantId]
    );
    return (result.rowCount || 0) > 0;
}

/**
 * Expire old invitations (cron job)
 */
export async function expireOldInvitations(databaseUrl: string): Promise<number> {
    const result = await query(
        databaseUrl,
        `UPDATE user_invitations
         SET status = 'EXPIRED'
         WHERE status = 'PENDING' AND expires_at < NOW()
         RETURNING id`
    );
    return result.rowCount || 0;
}
