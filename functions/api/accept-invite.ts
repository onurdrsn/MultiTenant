import { successResponse, errorResponse } from '../auth-utils';
import { getInvitationByToken, acceptInvitation } from '../queries/invitations';
import { findUserByEmail } from '../queries/auth';

/**
 * POST /api/accept-invite
 * Accept an invitation and get organization details
 */
export const onRequestPost: PagesFunction<{ DATABASE_URL: string }> = async (context) => {
    try {
        const { request, env } = context;
        const { token } = await request.json() as { token: string };

        if (!token) {
            return errorResponse('Invitation token is required', 400);
        }

        // Get invitation details
        const invitation = await getInvitationByToken(env.DATABASE_URL, token);

        if (!invitation) {
            return errorResponse('Invalid or expired invitation', 404);
        }

        // Check if invitation is still valid
        if (invitation.status !== 'PENDING') {
            return errorResponse('This invitation has already been used or cancelled', 400);
        }

        const now = new Date();
        const expiresAt = new Date(invitation.expires_at);
        if (expiresAt < now) {
            return errorResponse('This invitation has expired', 400);
        }

        // Check if user already exists
        const existingUser = await findUserByEmail(env.DATABASE_URL, invitation.email);

        if (existingUser) {
            // User exists - they should just log in and we'll add them to the org
            return successResponse({
                userExists: true,
                email: invitation.email,
                tenantId: invitation.tenant_id,
                roleId: invitation.role_id,
                message: 'Please log in to accept this invitation'
            });
        }

        // User doesn't exist - redirect to registration with pre-filled data
        return successResponse({
            userExists: false,
            email: invitation.email,
            tenantId: invitation.tenant_id,
            roleId: invitation.role_id,
            invitationToken: token,
            message: 'Please complete registration to join the organization'
        });

    } catch (error: any) {
        console.error('Accept invite error:', error);
        return errorResponse(error.message || 'Internal server error');
    }
};

/**
 * GET /api/accept-invite?token=xxx
 * Get invitation details without accepting
 */
export const onRequestGet: PagesFunction<{ DATABASE_URL: string }> = async (context) => {
    try {
        const { request, env } = context;
        const url = new URL(request.url);
        const token = url.searchParams.get('token');

        if (!token) {
            return errorResponse('Invitation token is required', 400);
        }

        const invitation = await getInvitationByToken(env.DATABASE_URL, token);

        if (!invitation) {
            return errorResponse('Invalid or expired invitation', 404);
        }

        if (invitation.status !== 'PENDING') {
            return errorResponse('This invitation has already been used or cancelled', 400);
        }

        const now = new Date();
        const expiresAt = new Date(invitation.expires_at);
        if (expiresAt < now) {
            return errorResponse('This invitation has expired', 400);
        }

        // Get organization name and role name
        const { query: dbQuery } = await import('../db');

        const orgResult = await dbQuery(
            env.DATABASE_URL,
            'SELECT name FROM tenants WHERE id = $1',
            [invitation.tenant_id]
        );

        const roleResult = await dbQuery(
            env.DATABASE_URL,
            'SELECT name FROM roles WHERE id = $1',
            [invitation.role_id]
        );

        return successResponse({
            email: invitation.email,
            organizationName: orgResult.rows[0]?.name || 'Organization',
            role: roleResult.rows[0]?.name || 'Member',
            expiresAt: invitation.expires_at
        });

    } catch (error: any) {
        console.error('Get invite error:', error);
        return errorResponse(error.message || 'Internal server error');
    }
};
