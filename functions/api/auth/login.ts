/**
 * Cloudflare Pages Function: User Login
 * POST /api/auth/login
 */

import { generateToken, comparePassword, errorResponse, successResponse } from '../../auth-utils';
import { findUserByEmail, getUserTenants } from '../../queries/auth';
import { validateEmail } from 'shared';

interface Env {
    DATABASE_URL: string;
    JWT_SECRET: string;
}

interface LoginRequest {
    email: string;
    password: string;
    tenantId?: string;
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
    const { request, env } = context;

    try {
        // Parse request body
        const body = await request.json() as LoginRequest;
        const { email, password, tenantId } = body;

        // Validate email
        const emailValidation = validateEmail(email);
        if (!emailValidation.valid) {
            return errorResponse(emailValidation.errors[0], 400);
        }

        if (!password) {
            return errorResponse('Password is required', 400);
        }

        // Find user
        const user = await findUserByEmail(env.DATABASE_URL, email);
        if (!user) {
            return errorResponse('Invalid credentials', 401);
        }

        // Check if user is active
        if (!user.is_active) {
            return errorResponse('Account is inactive', 403);
        }

        // Verify password
        const isValidPassword = await comparePassword(password, user.password_hash);
        if (!isValidPassword) {
            return errorResponse('Invalid credentials', 401);
        }

        // Get user's tenants
        const tenants = await getUserTenants(env.DATABASE_URL, user.id);

        if (tenants.length === 0) {
            return errorResponse('No organizations found for this user', 403);
        }

        // If multiple tenants and no tenantId specified, return tenant list
        if (tenants.length > 1 && !tenantId) {
            return successResponse({
                requiresTenantSelection: true,
                tenants: tenants.map(t => ({
                    id: t.id,
                    name: t.name,
                    slug: t.slug,
                    role: t.role,
                })),
            });
        }

        // Select tenant
        const selectedTenant = tenantId
            ? tenants.find(t => t.id === tenantId)
            : tenants[0];

        if (!selectedTenant) {
            return errorResponse('Invalid tenant selection', 400);
        }

        if (!selectedTenant.is_active) {
            return errorResponse('Organization is inactive', 403);
        }

        // Generate JWT
        const token = await generateToken(
            {
                userId: user.id,
                tenantId: selectedTenant.id,
                role: selectedTenant.role,
                email: user.email,
            },
            env.JWT_SECRET
        );

        return successResponse({
            token,
            user: {
                id: user.id,
                email: user.email,
                firstName: user.first_name,
                lastName: user.last_name,
                tenantId: selectedTenant.id,
                tenantName: selectedTenant.name,
                role: selectedTenant.role,
            },
        });
    } catch (error) {
        console.error('Login error:', error);
        return errorResponse('Login failed', 500);
    }
};
