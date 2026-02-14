import { successResponse, errorResponse, extractToken, verifyToken } from '../auth-utils';
import { query } from '../db';

/**
 * User preferences database queries
 */

export interface UserPreferences {
    id: string;
    user_id: string;
    language: string;
    theme: string;
    timezone: string;
    email_notifications: boolean;
    task_notifications: boolean;
    invite_notifications: boolean;
    updated_at: string;
    created_at: string;
}

async function getUserPreferences(
    databaseUrl: string,
    userId: string
): Promise<UserPreferences | null> {
    const result = await query<UserPreferences>(
        databaseUrl,
        'SELECT * FROM user_preferences WHERE user_id = $1',
        [userId]
    );
    return result.rows[0] || null;
}

async function createDefaultPreferences(
    databaseUrl: string,
    userId: string
): Promise<UserPreferences> {
    const result = await query<UserPreferences>(
        databaseUrl,
        `INSERT INTO user_preferences (user_id)
         VALUES ($1)
         RETURNING *`,
        [userId]
    );
    return result.rows[0];
}

async function updateUserPreferences(
    databaseUrl: string,
    userId: string,
    preferences: Partial<Omit<UserPreferences, 'id' | 'user_id' | 'created_at' | 'updated_at'>>
): Promise<UserPreferences> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (preferences.language !== undefined) {
        fields.push(`language = $${paramIndex++}`);
        values.push(preferences.language);
    }
    if (preferences.theme !== undefined) {
        fields.push(`theme = $${paramIndex++}`);
        values.push(preferences.theme);
    }
    if (preferences.timezone !== undefined) {
        fields.push(`timezone = $${paramIndex++}`);
        values.push(preferences.timezone);
    }
    if (preferences.email_notifications !== undefined) {
        fields.push(`email_notifications = $${paramIndex++}`);
        values.push(preferences.email_notifications);
    }
    if (preferences.task_notifications !== undefined) {
        fields.push(`task_notifications = $${paramIndex++}`);
        values.push(preferences.task_notifications);
    }
    if (preferences.invite_notifications !== undefined) {
        fields.push(`invite_notifications = $${paramIndex++}`);
        values.push(preferences.invite_notifications);
    }

    values.push(userId);

    const result = await query<UserPreferences>(
        databaseUrl,
        `UPDATE user_preferences
         SET ${fields.join(', ')}
         WHERE user_id = $${paramIndex}
         RETURNING *`,
        values
    );
    return result.rows[0];
}

/**
 * GET /api/preferences - Get user preferences
 * PATCH /api/preferences - Update preferences
 */
export const onRequest: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string }> = async (context) => {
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

        // GET - Get user preferences
        if (request.method === 'GET') {
            let preferences = await getUserPreferences(env.DATABASE_URL, user.userId);

            // Create default preferences if they don't exist
            if (!preferences) {
                preferences = await createDefaultPreferences(env.DATABASE_URL, user.userId);
            }

            return successResponse({ preferences });
        }

        // PATCH - Update preferences
        if (request.method === 'PATCH') {
            const body = await request.json() as Partial<UserPreferences>;

            // Ensure preferences exist
            let existing = await getUserPreferences(env.DATABASE_URL, user.userId);
            if (!existing) {
                existing = await createDefaultPreferences(env.DATABASE_URL, user.userId);
            }

            const updated = await updateUserPreferences(env.DATABASE_URL, user.userId, body);
            return successResponse({
                preferences: updated,
                message: 'Preferences updated successfully'
            });
        }

        return errorResponse('Method not allowed', 405);

    } catch (error: any) {
        console.error('Preferences API Error:', error);
        return errorResponse(error.message || 'Internal server error', 500);
    }
};
