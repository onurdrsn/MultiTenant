import { successResponse, errorResponse, extractToken, verifyToken } from '../auth-utils';
import { createInvitation, getPendingInvitations, cancelInvitation } from '../queries/invitations';
import { findUserByEmail } from '../queries/auth';
import { query } from '../db';

export const onRequestPost: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string }> = async (context) => {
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
            [role || 'USER']
        );

        if (roleResult.rows.length === 0) {
            return errorResponse('Invalid role', 400);
        }

        const roleId = roleResult.rows[0].id;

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

        // Mock sending email
        console.log(`[EMAIL MOCK] Invite sent to ${email} with token: ${inviteToken}`);
        console.log(`[EMAIL MOCK] Invite Link: ${new URL(request.url).origin}/accept-invite?token=${inviteToken}`);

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

