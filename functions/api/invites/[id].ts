import { successResponse, errorResponse, extractToken, verifyToken } from '../../auth-utils';
import { query } from '../../db';

export const onRequestPost: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string }> = async (context) => {
    try {
        const { request, env, params } = context;
        const invitationId = params.id as string;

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
