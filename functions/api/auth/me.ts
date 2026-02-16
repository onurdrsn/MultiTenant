/**
 * Cloudflare Pages Function: Get Current User
 * GET /api/auth/me
 */

import { extractToken, verifyToken, errorResponse, successResponse } from '../../auth-utils';
import { findUserById } from '../../queries/auth';

interface Env {
    DATABASE_URL: string;
    JWT_SECRET: string;
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
    const { request, env } = context;

    try {
        // Extract and verify token
        const token = extractToken(request);
        if (!token) {
            return errorResponse('Missing authorization token', 401);
        }

        const authUser = await verifyToken(token, env.JWT_SECRET);
        if (!authUser) {
            return errorResponse('Invalid or expired token', 401);
        }

        // Get user details
        const user = await findUserById(env.DATABASE_URL, authUser.userId);
        if (!user) {
            return errorResponse('User not found', 404);
        }

        if (!user.is_active) {
            return errorResponse('Account is inactive', 403);
        }

        return successResponse({
            id: user.id,
            email: user.email,
            firstName: user.first_name,
            lastName: user.last_name,
            tenantId: authUser.tenantId,
            role: authUser.role,
        });
    } catch (error) {
        console.error('Get user error:', error);
        return errorResponse('Failed to get user info', 500);
    }
};
