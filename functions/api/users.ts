import { successResponse, errorResponse, extractToken, verifyToken } from '../auth-utils';
import { getUsersByTenant } from '../queries/auth';
import { getPendingInvitations } from '../queries/invitations';
import { query } from '../db';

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

        // GET: List users and pending invitations
        if (request.method === 'GET') {
            const users = await getUsersByTenant(env.DATABASE_URL, user.tenantId);
            const invitations = await getPendingInvitations(env.DATABASE_URL, user.tenantId);

            // Fetch tenant limits
            const tenantResult = await query(
                env.DATABASE_URL,
                'SELECT plan, max_users FROM tenants WHERE id = $1',
                [user.tenantId]
            );

            const tenant = tenantResult.rows[0] || { plan: 'FREE', max_users: 5 };

            return successResponse({
                users,
                invitations,
                tenant: {
                    plan: tenant.plan,
                    maxUsers: tenant.max_users
                }
            });
        }

        // PATCH: Update user role (Owner/Admin only)
        if (request.method === 'PATCH') {
            if (user.role !== 'OWNER' && user.role !== 'ADMIN') {
                return errorResponse('Forbidden', 403);
            }

            const body: any = await request.json();
            const { userId, role } = body;

            if (!userId || !role) {
                return errorResponse('User ID and Role are required');
            }

            // Only Owner can assign Admin/Owner roles
            if ((role === 'ADMIN' || role === 'OWNER') && user.role !== 'OWNER') {
                return errorResponse('Forbidden: Only Owners can assign Admin roles', 403);
            }

            // Execute update
            await query(
                env.DATABASE_URL,
                'UPDATE users SET role = $1 WHERE id = $2 AND tenant_id = $3',
                [role, userId, user.tenantId]
            );

            return successResponse({ message: 'User role updated' });
        }

        // DELETE: Remove user (Owner only)
        if (request.method === 'DELETE') {
            if (user.role !== 'OWNER') {
                return errorResponse('Forbidden: Only Owners can remove users', 403);
            }

            const url = new URL(request.url);
            const userId = url.searchParams.get('id');

            if (!userId) {
                return errorResponse('User ID is required');
            }

            if (userId === user.userId) {
                return errorResponse('Cannot remove yourself');
            }

            // Execute delete (soft delete usually, but hard delete for now based on requirement)
            await query(
                env.DATABASE_URL,
                'DELETE FROM users WHERE id = $1 AND tenant_id = $2',
                [userId, user.tenantId]
            );

            return successResponse({ message: 'User removed' });
        }

        return errorResponse('Method not allowed', 405);

    } catch (error: any) {
        console.error('Users API Error:', error);
        return errorResponse(error.message || 'Internal server error', 500);
    }
};

