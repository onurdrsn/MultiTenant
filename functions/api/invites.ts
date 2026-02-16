import { successResponse, errorResponse, extractToken, verifyToken } from '../auth-utils';
import { createInvitation, getPendingInvitations, cancelInvitation } from '../queries/invitations';
import { query } from '../db';
import { sendInvitationEmail } from '../email-utils';

export const onRequestPost: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string; RESEND_API_KEY: string; APP_URL?: string }> = async (context) => {
    try {
        const { request, env } = context;
        const token = extractToken(request);

        if (!token) {
            return errorResponse('Unauthorized', 401);
        }

        const user = await verifyToken(token, env.JWT_SECRET);
        if (!user) {
            return errorResponse('Invalid token', 401);
        }

        // Only OWNER and ADMIN can invite
        if (user.role !== 'OWNER' && user.role !== 'ADMIN') {
            return errorResponse('Forbidden', 403);
        }

        const { email, role } = await request.json() as { email: string; role: string };

        if (!email) {
            return errorResponse('Email is required', 400);
        }

        // Get role_id from role name
        const roleResult = await query(
            env.DATABASE_URL,
            'SELECT id FROM roles WHERE name = $1',
            [role || 'MEMBER']
        );
        console.log(roleResult);
        if (roleResult.rows.length === 0) {
            return errorResponse('Invalid role', 400);
        }

        const roleId = roleResult.rows[0].id;

        // Check if invitation already exists
        const existingInvite = await query(
            env.DATABASE_URL,
            `SELECT * FROM user_invitations 
             WHERE tenant_id = $1 AND email = $2 AND is_deleted = FALSE`,
            [user.tenantId, email]
        );

        console.log('Existing invite check:', {
            email,
            tenantId: user.tenantId,
            found: existingInvite.rows.length,
            status: existingInvite.rows[0]?.status
        });

        // If pending invitation exists, update it with new token and expiry
        if (existingInvite.rows.length > 0) {
            const existing = existingInvite.rows[0];

            if (existing.status === 'PENDING') {
                // Update existing invitation with new token and expiry
                const inviteToken = crypto.randomUUID();
                const expiresAt = new Date();
                expiresAt.setDate(expiresAt.getDate() + 7);

                const updated = await query(
                    env.DATABASE_URL,
                    `UPDATE user_invitations 
                     SET token = $1, expires_at = $2, role_id = $3, updated_at = NOW()
                     WHERE id = $4
                     RETURNING *`,
                    [inviteToken, expiresAt, roleId, existing.id]
                );

                // Get inviter name and organization name
                const inviterResult = await query(
                    env.DATABASE_URL,
                    'SELECT first_name, last_name FROM users WHERE id = $1',
                    [user.userId]
                );

                const tenantResult = await query(
                    env.DATABASE_URL,
                    'SELECT name FROM tenants WHERE id = $1',
                    [user.tenantId]
                );

                const inviterName = `${inviterResult.rows[0]?.first_name || ''} ${inviterResult.rows[0]?.last_name || ''}`.trim() || 'Team member';
                const organizationName = tenantResult.rows[0]?.name || 'Organization';
                const baseUrl = env.APP_URL || new URL(request.url).origin;

                // Send invitation email
                try {
                    await sendInvitationEmail(
                        env.RESEND_API_KEY,
                        email,
                        inviteToken,
                        inviterName,
                        organizationName,
                        "http://localhost:5173/"
                    );
                } catch (emailError) {
                    console.error('Failed to send invitation email:', emailError);
                    // Continue even if email fails
                }

                return successResponse({
                    invite: updated.rows[0],
                    message: 'Invitation resent successfully'
                });
            }

            if (existing.status === 'ACCEPTED') {
                return errorResponse('User has already accepted the invitation', 400);
            }

            // If cancelled or expired, delete and create new
            await query(
                env.DATABASE_URL,
                'UPDATE user_invitations SET is_deleted = TRUE WHERE id = $1',
                [existing.id]
            );
        }

        const inviteToken = crypto.randomUUID();
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiry

        const invite = await createInvitation(env.DATABASE_URL, {
            tenantId: user.tenantId,
            email,
            roleId,
            invitedBy: user.userId,
            token: inviteToken,
            expiresAt
        });

        // Get inviter name and organization name
        const inviterResult = await query(
            env.DATABASE_URL,
            'SELECT first_name, last_name FROM users WHERE id = $1',
            [user.userId]
        );

        const tenantResult = await query(
            env.DATABASE_URL,
            'SELECT name FROM tenants WHERE id = $1',
            [user.tenantId]
        );

        const inviterName = `${inviterResult.rows[0]?.first_name || ''} ${inviterResult.rows[0]?.last_name || ''}`.trim() || 'Team member';
        const organizationName = tenantResult.rows[0]?.name || 'Organization';
        const baseUrl = env.APP_URL || new URL(request.url).origin;

        // Send invitation email
        try {
            await sendInvitationEmail(
                env.RESEND_API_KEY,
                email,
                inviteToken,
                inviterName,
                organizationName,
                baseUrl
            );
        } catch (emailError) {
            console.error('Failed to send invitation email:', emailError);
            // Continue even if email fails - invitation is still created
        }

        return successResponse({ invite, message: 'Invite sent successfully' });

    } catch (error: any) {
        console.error('Invite creation error:', error);
        return errorResponse(error.message || 'Internal server error');
    }
};


export const onRequestGet: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string }> = async (context) => {
    try {
        const { request, env } = context;
        const token = extractToken(request);

        if (!token) {
            return errorResponse('Unauthorized', 401);
        }

        const user = await verifyToken(token, env.JWT_SECRET);
        if (!user) {
            return errorResponse('Invalid token', 401);
        }

        const invites = await getPendingInvitations(env.DATABASE_URL, user.tenantId);

        return successResponse({ invites });

    } catch (error: any) {
        return errorResponse(error.message || 'Internal server error');
    }
};


export const onRequestDelete: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string }> = async (context) => {
    try {
        const { request, env } = context;
        const url = new URL(request.url);
        const pathParts = url.pathname.split('/');
        const invitationId = pathParts[pathParts.length - 1]; // Get last part of path

        const token = extractToken(request);

        if (!token) {
            return errorResponse('Unauthorized', 401);
        }

        const user = await verifyToken(token, env.JWT_SECRET);
        if (!user) {
            return errorResponse('Invalid token', 401);
        }

        // Only OWNER and ADMIN can cancel invitations
        if (user.role !== 'OWNER' && user.role !== 'ADMIN') {
            return errorResponse('Forbidden', 403);
        }

        // Cancel the invitation
        const result = await query(
            env.DATABASE_URL,
            `UPDATE user_invitations 
             SET status = 'CANCELLED', updated_at = NOW()
             WHERE id = $1 
             AND tenant_id = $2 
             AND status = 'PENDING'
             RETURNING *`,
            [invitationId, user.tenantId]
        );

        if (result.rows.length === 0) {
            return errorResponse('Invitation not found or already processed', 404);
        }

        return successResponse({
            message: 'Invitation cancelled successfully',
            invitation: result.rows[0]
        });

    } catch (error: any) {
        console.error('Cancel invitation error:', error);
        return errorResponse(error.message || 'Internal server error');
    }
};
