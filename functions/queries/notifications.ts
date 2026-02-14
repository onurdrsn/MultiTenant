/**
 * Notification database queries
 */

import { query } from '../db';

export interface Notification {
    id: string;
    tenant_id: string;
    user_id: string;
    type: string;
    title: string;
    message: string;
    entity_type?: string;
    entity_id?: string;
    action_url?: string;
    is_read: boolean;
    read_at?: string;
    created_at: string;
}

/**
 * Create a new notification
 */
export async function createNotification(
    databaseUrl: string,
    notification: {
        tenantId: string;
        userId: string;
        type: string;
        title: string;
        message: string;
        entityType?: string;
        entityId?: string;
        actionUrl?: string;
    }
): Promise<Notification> {
    const result = await query<Notification>(
        databaseUrl,
        `INSERT INTO notifications (tenant_id, user_id, type, title, message, entity_type, entity_id, action_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
            notification.tenantId,
            notification.userId,
            notification.type,
            notification.title,
            notification.message,
            notification.entityType || null,
            notification.entityId || null,
            notification.actionUrl || null
        ]
    );
    return result.rows[0];
}

/**
 * Get user notifications (paginated)
 */
export async function getUserNotifications(
    databaseUrl: string,
    userId: string,
    options: {
        limit?: number;
        offset?: number;
        unreadOnly?: boolean;
    } = {}
): Promise<Notification[]> {
    const { limit = 20, offset = 0, unreadOnly = false } = options;

    const whereClause = unreadOnly
        ? 'WHERE user_id = $1 AND is_deleted = FALSE AND is_read = FALSE'
        : 'WHERE user_id = $1 AND is_deleted = FALSE';

    const result = await query<Notification>(
        databaseUrl,
        `SELECT * FROM notifications
         ${whereClause}
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
    );
    return result.rows;
}

/**
 * Get unread notification count
 */
export async function getUnreadCount(
    databaseUrl: string,
    userId: string
): Promise<number> {
    const result = await query<{ count: string }>(
        databaseUrl,
        `SELECT COUNT(*) as count FROM notifications
         WHERE user_id = $1 AND is_deleted = FALSE AND is_read = FALSE`,
        [userId]
    );
    return parseInt(result.rows[0]?.count || '0', 10);
}

/**
 * Mark notification as read
 */
export async function markAsRead(
    databaseUrl: string,
    notificationId: string,
    userId: string
): Promise<boolean> {
    const result = await query(
        databaseUrl,
        `UPDATE notifications
         SET is_read = TRUE, read_at = NOW()
         WHERE id = $1 AND user_id = $2 AND is_deleted = FALSE
         RETURNING id`,
        [notificationId, userId]
    );
    return (result.rowCount || 0) > 0;
}

/**
 * Mark all notifications as read for a user
 */
export async function markAllAsRead(
    databaseUrl: string,
    userId: string
): Promise<number> {
    const result = await query(
        databaseUrl,
        `UPDATE notifications
         SET is_read = TRUE, read_at = NOW()
         WHERE user_id = $1 AND is_deleted = FALSE AND is_read = FALSE
         RETURNING id`,
        [userId]
    );
    return result.rowCount || 0;
}

/**
 * Delete notification (soft delete)
 */
export async function deleteNotification(
    databaseUrl: string,
    notificationId: string,
    userId: string
): Promise<boolean> {
    const result = await query(
        databaseUrl,
        `UPDATE notifications
         SET is_deleted = TRUE
         WHERE id = $1 AND user_id = $2
         RETURNING id`,
        [notificationId, userId]
    );
    return (result.rowCount || 0) > 0;
}
