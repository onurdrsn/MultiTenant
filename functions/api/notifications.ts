import { successResponse, errorResponse, extractToken, verifyToken } from '../auth-utils';
import {
    getUserNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification
} from '../queries/notifications';

/**
 * GET /api/notifications - Get user notifications
 * GET /api/notifications/unread-count - Get unread count
 * PATCH /api/notifications/:id/read - Mark as read
 * PATCH /api/notifications/read-all - Mark all as read
 * DELETE /api/notifications/:id - Delete notification
 */
export const onRequest: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string }> = async (context) => {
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

        const url = new URL(request.url);
        const pathname = url.pathname;

        // GET /api/notifications/unread-count
        if (request.method === 'GET' && pathname.endsWith('/unread-count')) {
            const count = await getUnreadCount(env.DATABASE_URL, user.userId);
            return successResponse({ count });
        }

        // GET /api/notifications - List notifications
        if (request.method === 'GET') {
            const limit = parseInt(url.searchParams.get('limit') || '20', 10);
            const offset = parseInt(url.searchParams.get('offset') || '0', 10);
            const unreadOnly = url.searchParams.get('unreadOnly') === 'true';

            const notifications = await getUserNotifications(
                env.DATABASE_URL,
                user.userId,
                { limit, offset, unreadOnly }
            );

            return successResponse({ notifications });
        }

        // PATCH /api/notifications/read-all - Mark all as read
        if (request.method === 'PATCH' && pathname.endsWith('/read-all')) {
            const count = await markAllAsRead(env.DATABASE_URL, user.userId);
            return successResponse({ message: `${count} notifications marked as read`, count });
        }

        // PATCH /api/notifications/:id/read - Mark single as read
        if (request.method === 'PATCH' && pathname.includes('/read')) {
            const notificationId = pathname.split('/')[3]; // Extract ID from path
            const success = await markAsRead(env.DATABASE_URL, notificationId, user.userId);

            if (!success) {
                return errorResponse('Notification not found', 404);
            }

            return successResponse({ message: 'Notification marked as read' });
        }

        // DELETE /api/notifications/:id - Delete notification
        if (request.method === 'DELETE') {
            const notificationId = pathname.split('/')[3]; // Extract ID from path
            const success = await deleteNotification(env.DATABASE_URL, notificationId, user.userId);

            if (!success) {
                return errorResponse('Notification not found', 404);
            }

            return successResponse({ message: 'Notification deleted' });
        }

        return errorResponse('Method not allowed', 405);

    } catch (error: any) {
        console.error('Notifications API Error:', error);
        return errorResponse(error.message || 'Internal server error', 500);
    }
};
