import { successResponse, errorResponse, extractToken, verifyToken } from '../../auth-utils';
import { cancelInvitation } from '../../queries/invitations';

/**
 * POST /api/invitations/:id/cancel
 * Cancel a pending invitation
 */
export const onRequestPost: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string }> = async (context) => {
    try {
        const { request, env, params } = context;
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

        const invitationId = params.id as string;

        if (!invitationId) {
            return errorResponse('Invitation ID is required', 400);
        }

        const success = await cancelInvitation(env.DATABASE_URL, invitationId, user.tenantId);

        if (!success) {
            return errorResponse('Failed to cancel invitation. It may have already been cancelled or accepted.', 400);
        }

        return successResponse({ message: 'Invitation cancelled successfully' });

    } catch (error: any) {
        console.error('Invitation cancellation error:', error);
        return errorResponse(error.message || 'Internal server error');
    }
};
