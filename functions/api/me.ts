import { errorResponse, successResponse, verifyToken, extractToken } from '../auth-utils';
import { query } from '../db';

interface Env {
    DATABASE_URL: string;
    JWT_SECRET: string;
}

export const onRequest: PagesFunction<Env> = async (context) => {
    const { request, env } = context;

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
        return new Response(null, {
            headers: {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, PATCH, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            },
        });
    }

    try {
        const token = extractToken(request);
        if (!token) {
            return errorResponse('Unauthorized', 401);
        }

        const user = await verifyToken(token, env.JWT_SECRET);
        if (!user) {
            return errorResponse('Invalid token', 401);
        }

        // GET current user profile
        if (request.method === 'GET') {
            const result = await query(
                env.DATABASE_URL,
                `SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.tenant_id, u.email_verified_at,
                        t.plan, t.max_users
                 FROM users u
                 JOIN tenants t ON u.tenant_id = t.id
                 WHERE u.id = $1`,
                [user.userId]
            );

            if (result.rows.length === 0) {
                return errorResponse('User not found', 404);
            }

            const profile = result.rows[0];
            return successResponse({
                user: {
                    id: profile.id,
                    email: profile.email,
                    firstName: profile.first_name,
                    lastName: profile.last_name,
                    role: profile.role,
                    tenantId: profile.tenant_id,
                    emailVerified: !!profile.email_verified_at,
                    plan: {
                        type: profile.plan || 'FREE',
                        maxUsers: profile.max_users || 5
                    }
                }
            });
        }

        // PATCH update profile
        if (request.method === 'PATCH') {
            const body: any = await request.json();
            const { firstName, lastName } = body;

            if (!firstName || !lastName) {
                return errorResponse('First name and last name are required');
            }

            const result = await query(
                env.DATABASE_URL,
                `UPDATE users 
                 SET first_name = $1, last_name = $2, updated_at = NOW() 
                 WHERE id = $3 
                 RETURNING id, email, first_name, last_name, role, tenant_id, email_verified_at`,
                [firstName, lastName, user.userId]
            );

            const updatedProfile = result.rows[0];

            // Fetch tenant info separately since we are only updating user table
            const tenantResult = await query(env.DATABASE_URL, 'SELECT plan, max_users FROM tenants WHERE id = $1', [updatedProfile.tenant_id]);
            const tenantInfo = tenantResult.rows[0];

            return successResponse({
                user: {
                    id: updatedProfile.id,
                    email: updatedProfile.email,
                    firstName: updatedProfile.first_name,
                    lastName: updatedProfile.last_name,
                    role: updatedProfile.role,
                    tenantId: updatedProfile.tenant_id,
                    emailVerified: !!updatedProfile.email_verified_at,
                    plan: {
                        type: tenantInfo?.plan || 'FREE',
                        maxUsers: tenantInfo?.max_users || 5
                    }
                }
            });
        }

        return errorResponse('Method not allowed', 405);

    } catch (error: any) {
        console.error('Profile API Error:', error);
        return errorResponse(error.message || 'Internal server error', 500);
    }
};
