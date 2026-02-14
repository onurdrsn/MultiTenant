import { query } from '../db';

export interface Invite {
    id: string;
    tenant_id: string;
    email: string;
    role: string;
    token: string;
    expires_at: string;
    created_by: string;
    created_at: string;
}

export async function createInvite(
    databaseUrl: string,
    invite: {
        tenantId: string;
        email: string;
        role: string;
        token: string;
        expiresAt: Date;
        createdBy: string;
    }
): Promise<Invite> {
    const result = await query<Invite>(
        databaseUrl,
        `INSERT INTO tenant_invites (tenant_id, email, role, token, expires_at, created_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [invite.tenantId, invite.email, invite.role, invite.token, invite.expiresAt.toISOString(), invite.createdBy]
    );
    return result.rows[0];
}

export async function getInvitesByTenant(
    databaseUrl: string,
    tenantId: string
): Promise<Invite[]> {
    const result = await query<Invite>(
        databaseUrl,
        `SELECT * FROM tenant_invites 
         WHERE tenant_id = $1 AND is_deleted = FALSE AND accepted_at IS NULL
         ORDER BY created_at DESC`,
        [tenantId]
    );
    return result.rows;
}

export async function getInviteByToken(
    databaseUrl: string,
    token: string
): Promise<Invite | null> {
    const result = await query<Invite>(
        databaseUrl,
        `SELECT * FROM tenant_invites 
         WHERE token = $1 AND is_deleted = FALSE AND accepted_at IS NULL AND expires_at > NOW()`,
        [token]
    );
    return result.rows[0] || null;
}

export async function acceptInvite(
    databaseUrl: string,
    id: string
): Promise<boolean> {
    const result = await query(
        databaseUrl,
        `UPDATE tenant_invites 
         SET accepted_at = NOW() 
         WHERE id = $1`,
        [id]
    );
    return (result.rowCount || 0) > 0;
}
