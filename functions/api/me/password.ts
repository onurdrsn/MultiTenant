/**
 * Cloudflare Pages Function: Change Password
 * PATCH /api/me/password
 */

import { query } from '../../db';
import { hashPassword, verifyPassword, errorResponse, successResponse } from '../../auth-utils';
import { findUserById } from '../../queries/auth';

interface Env {
    DATABASE_URL: string;
    JWT_SECRET: string;
}

interface PasswordChangeRequest {
    currentPassword: string;
    newPassword: string;
}

export const onRequestPatch: PagesFunction<Env> = async (context) => {
    const { request, env } = context;

    try {
        // Get user from context (set by middleware)
        const userId = (context as any).data?.userId;

        if (!userId) {
            return errorResponse('Unauthorized', 401);
        }

        // Parse request body
        const body = await request.json() as PasswordChangeRequest;
        const { currentPassword, newPassword } = body;

        // Validate inputs
        if (!currentPassword || !newPassword) {
            return errorResponse('Current password and new password are required', 400);
        }

        if (newPassword.length < 8) {
            return errorResponse('New password must be at least 8 characters long', 400);
        }

        // Password strength validation
        const hasUpperCase = /[A-Z]/.test(newPassword);
        const hasLowerCase = /[a-z]/.test(newPassword);
        const hasNumber = /[0-9]/.test(newPassword);

        if (!hasUpperCase || !hasLowerCase || !hasNumber) {
            return errorResponse('Password must contain at least one uppercase letter, one lowercase letter, and one number', 400);
        }

        // Get user from database
        const user = await findUserById(env.DATABASE_URL, userId);

        if (!user) {
            return errorResponse('User not found', 404);
        }

        // Verify current password
        const isValidPassword = await verifyPassword(currentPassword, user.password_hash);

        if (!isValidPassword) {
            return errorResponse('Current password is incorrect', 401);
        }

        // Hash new password
        const newPasswordHash = await hashPassword(newPassword);

        // Update password in database
        await query(
            env.DATABASE_URL,
            `UPDATE users 
             SET password_hash = $1, updated_at = CURRENT_TIMESTAMP
             WHERE id = $2`,
            [newPasswordHash, userId]
        );

        return successResponse({
            message: 'Password changed successfully'
        });
    } catch (error) {
        console.error('Password change error:', error);
        return errorResponse('Failed to change password', 500);
    }
};
