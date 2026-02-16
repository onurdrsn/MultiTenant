import { successResponse, errorResponse, generateToken, hashPassword } from '../../auth-utils';
import { findUserByEmail } from '../../queries/auth';
import { getInvitationByToken, acceptInvitation } from '../../queries/invitations';
import { query } from '../../db';

/**
 * POST /api/auth/register-with-invite
 * Register a new user via invitation link
 */
export const onRequestPost: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string }> = async (context) => {
    try {
        const { request, env } = context;
        const { email, password, firstName, lastName, invitationToken } = await request.json() as {
            email: string;
            password: string;
            firstName: string;
            lastName: string;
            invitationToken: string;
        };

        // Validate input
        if (!email || !password || !firstName || !lastName || !invitationToken) {
            return errorResponse('All fields are required', 400);
        }

        // Get invitation details
        const invitation = await getInvitationByToken(env.DATABASE_URL, invitationToken);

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

        // Verify email matches invitation
        if (invitation.email.toLowerCase() !== email.toLowerCase()) {
            return errorResponse('Email does not match invitation', 400);
        }

        // Check if user already exists
        const existingUser = await findUserByEmail(env.DATABASE_URL, email);
        if (existingUser) {
            return errorResponse('User already exists. Please log in instead.', 400);
        }

        // Hash password
        const hashedPassword = await hashPassword(password);

        // Create user (without tenant_id - multi-tenant uses user_tenants table)
        const userResult = await query(
            env.DATABASE_URL,
            `INSERT INTO users (email, password_hash, first_name, last_name, is_active, email_verified_at)
             VALUES ($1, $2, $3, $4, true, NOW())
             RETURNING id, email, first_name, last_name, created_at`,
            [email, hashedPassword, firstName, lastName]
        );

        const user = userResult.rows[0];

        // Add user to tenant with invited role
        await query(
            env.DATABASE_URL,
            `INSERT INTO user_tenants (user_id, tenant_id, role_id)
             VALUES ($1, $2, $3)`,
            [user.id, invitation.tenant_id, invitation.role_id]
        );

        // Mark invitation as accepted
        await acceptInvitation(env.DATABASE_URL, invitationToken, user.id);

        // Get role name
        const roleResult = await query(
            env.DATABASE_URL,
            'SELECT name FROM roles WHERE id = $1',
            [invitation.role_id]
        );
        const roleName = roleResult.rows[0]?.name || 'MEMBER';

        // Generate JWT token
        const token = await generateToken({
            userId: user.id,
            email: user.email,
            tenantId: invitation.tenant_id,
            role: roleName
        }, env.JWT_SECRET);

        return successResponse({
            user: {
                id: user.id,
                email: user.email,
                firstName: user.first_name,
                lastName: user.last_name,
                tenantId: invitation.tenant_id,
                role: roleName
            },
            token,
            message: 'Account created successfully! Welcome to the team.'
        });

    } catch (error: any) {
        console.error('Register with invite error:', error);
        return errorResponse(error.message || 'Internal server error');
    }
};
