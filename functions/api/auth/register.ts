/**
 * Cloudflare Pages Function: User Registration
 * POST /api/auth/register
 */

import { transaction } from '../../db';
import { generateToken, hashPassword, errorResponse, successResponse } from '../../auth-utils';
import { findUserByEmail, findTenantBySlug } from '../../queries/auth';
import { validateEmail, validatePassword, validateName, validateSlug } from 'shared';

interface Env {
    DATABASE_URL: string;
    JWT_SECRET: string;
}

interface RegisterRequest {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    organizationName: string;
    organizationSlug: string;
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
    const { request, env } = context;

    try {
        // Parse request body
        const body = await request.json() as RegisterRequest;
        const { email, password, firstName, lastName, organizationName, organizationSlug } = body;

        // Validate inputs
        const emailValidation = validateEmail(email);
        if (!emailValidation.valid) {
            return errorResponse(emailValidation.errors[0], 400);
        }

        const passwordValidation = validatePassword(password);
        if (!passwordValidation.valid) {
            return errorResponse(passwordValidation.errors[0], 400);
        }

        const firstNameValidation = validateName(firstName, 'First name');
        if (!firstNameValidation.valid) {
            return errorResponse(firstNameValidation.errors[0], 400);
        }

        const lastNameValidation = validateName(lastName, 'Last name');
        if (!lastNameValidation.valid) {
            return errorResponse(lastNameValidation.errors[0], 400);
        }

        const orgNameValidation = validateName(organizationName, 'Organization name');
        if (!orgNameValidation.valid) {
            return errorResponse(orgNameValidation.errors[0], 400);
        }

        const slugValidation = validateSlug(organizationSlug);
        if (!slugValidation.valid) {
            return errorResponse(slugValidation.errors[0], 400);
        }

        // Check if user already exists
        const existingUser = await findUserByEmail(env.DATABASE_URL, email);
        if (existingUser) {
            return errorResponse('Email already registered', 409);
        }

        // Check if organization slug is taken
        const existingTenant = await findTenantBySlug(env.DATABASE_URL, organizationSlug);
        if (existingTenant) {
            return errorResponse('Organization slug already taken', 409);
        }

        // Hash password
        const passwordHash = await hashPassword(password);

        // Generate UUIDs
        const userId = crypto.randomUUID();
        const tenantId = crypto.randomUUID();

        // Create user and organization in transaction
        const result = await transaction(env.DATABASE_URL, async (client) => {
            // Create user
            await client.query(
                `INSERT INTO users (id, email, password_hash, first_name, last_name)
                 VALUES ($1, $2, $3, $4, $5)`,
                [userId, email, passwordHash, firstName, lastName]
            );

            // Create tenant
            await client.query(
                `INSERT INTO tenants (id, name, slug)
                 VALUES ($1, $2, $3)`,
                [tenantId, organizationName, organizationSlug]
            );

            // Get OWNER role ID
            const roleResult = await client.query(
                `SELECT id FROM roles WHERE name = 'OWNER'`
            );
            const ownerRoleId = roleResult.rows[0].id;

            // Bind user to tenant as OWNER
            await client.query(
                `INSERT INTO user_tenants (user_id, tenant_id, role_id)
                 VALUES ($1, $2, $3)`,
                [userId, tenantId, ownerRoleId]
            );

            return { userId, tenantId, role: 'OWNER' };
        });

        // Generate JWT
        const token = await generateToken(
            {
                userId: result.userId,
                tenantId: result.tenantId,
                role: result.role,
                email,
            },
            env.JWT_SECRET
        );

        return successResponse({
            token,
            user: {
                id: result.userId,
                email,
                firstName,
                lastName,
                tenantId: result.tenantId,
                role: result.role,
            },
        });
    } catch (error) {
        console.error('Registration error:', error);
        return errorResponse('Registration failed', 500);
    }
};
