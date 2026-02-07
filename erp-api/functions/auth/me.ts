/**
 * erp-api/functions/auth/me.ts
 * Get current authenticated user info
 */

import { Handler } from '@netlify/functions';
import { withAuth } from '../../middleware/withAuth';
import { withTenant } from '../../middleware/withTenant';
import { findUserById } from '../../db/queries/auth';
import {
    AuthenticatedHandler,
    successResponse,
    errorResponse,
} from '../../middleware/types';

const meHandler: AuthenticatedHandler = async (event) => {
    if (event.httpMethod !== 'GET') {
        return errorResponse('Method not allowed', 405);
    }

    try {
        if (!event.user) {
            return errorResponse('Unauthorized', 401);
        }

        const user = await findUserById(event.user.userId);

        if (!user) {
            return errorResponse('User not found', 404);
        }

        return successResponse({
            id: user.id,
            email: user.email,
            firstName: user.first_name,
            lastName: user.last_name,
            tenantId: event.user.tenantId,
            role: event.user.role,
        });

    } catch (error) {
        console.error('Get user error:', error);
        return errorResponse('Failed to get user info', 500);
    }
};

// Apply middleware: auth -> tenant validation -> handler
export const handler: Handler = withAuth(withTenant(meHandler));
