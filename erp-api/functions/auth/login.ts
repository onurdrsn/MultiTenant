/**
 * erp-api/functions/auth/login.ts
 * User login endpoint
 * Validates credentials and returns JWT with tenant selection
 */

import { Handler } from '@netlify/functions';
import bcrypt from 'bcryptjs';
import { validateEmail } from 'erp-core';
import {
    findUserByEmail,
    getUserTenants,
} from '../../db/queries/auth';
import { successResponse, errorResponse } from '../../middleware/types';
import { generateToken } from '../../middleware/withAuth';

interface LoginPayload {
    email: string;
    password: string;
    tenantId?: string; // If user has multiple tenants
}

export const handler: Handler = async (event) => {
    // Handle CORS preflight
    if (event.httpMethod === 'OPTIONS') {
        return {
            statusCode: 204,
            headers: {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'Content-Type',
                'Access-Control-Allow-Methods': 'POST, OPTIONS',
            },
            body: '',
        };
    }

    if (event.httpMethod !== 'POST') {
        return errorResponse('Method not allowed', 405);
    }

    try {
        const payload: LoginPayload = JSON.parse(event.body || '{}');

        // Validate email
        const emailValidation = validateEmail(payload.email);
        if (!emailValidation.valid) {
            return errorResponse('Invalid email format', 400);
        }

        if (!payload.password) {
            return errorResponse('Password is required', 400);
        }

        // Find user
        const user = await findUserByEmail(payload.email);

        if (!user) {
            // Generic error to prevent email enumeration
            return errorResponse('Invalid credentials', 401);
        }

        // Check if user is active
        if (!user.is_active) {
            return errorResponse('Account is inactive', 403);
        }

        // Verify password
        const passwordValid = await bcrypt.compare(payload.password, user.password_hash);

        if (!passwordValid) {
            return errorResponse('Invalid credentials', 401);
        }

        // Get user's tenants
        const tenants = await getUserTenants(user.id);

        if (tenants.length === 0) {
            return errorResponse('No organization access', 403);
        }

        // If user has multiple tenants and no tenantId specified, return tenant list
        if (tenants.length > 1 && !payload.tenantId) {
            return successResponse({
                requiresTenantSelection: true,
                user: {
                    id: user.id,
                    email: user.email,
                    firstName: user.first_name,
                    lastName: user.last_name,
                },
                tenants: tenants.map(t => ({
                    id: t.tenant_id,
                    name: t.tenant_name,
                    slug: t.tenant_slug,
                    role: t.role_name,
                })),
            });
        }

        // Determine which tenant to use
        let selectedTenant = tenants[0];

        if (payload.tenantId) {
            const tenant = tenants.find(t => t.tenant_id === payload.tenantId);
            if (!tenant) {
                return errorResponse('Access to specified organization denied', 403);
            }
            selectedTenant = tenant;
        }

        // Generate JWT
        const token = generateToken({
            userId: user.id,
            tenantId: selectedTenant.tenant_id,
            role: selectedTenant.role_name,
            email: user.email,
        });

        return successResponse({
            user: {
                id: user.id,
                email: user.email,
                firstName: user.first_name,
                lastName: user.last_name,
            },
            tenant: {
                id: selectedTenant.tenant_id,
                name: selectedTenant.tenant_name,
                slug: selectedTenant.tenant_slug,
                role: selectedTenant.role_name,
            },
            token,
        });

    } catch (error) {
        console.error('Login error:', error);
        return errorResponse('Login failed', 500);
    }
};
