/**
 * Cloudflare Pages Function: User Registration
 * POST /api/auth/register
 */

import { transaction } from '../../db';
import { generateToken, hashPassword, errorResponse, successResponse } from '../../auth-utils';
import { findUserByEmail, findTenantBySlug } from '../../queries/auth';
import { validateEmail, validatePassword, validateName, validateSlug } from 'shared';
import { sendEmail, getVerificationEmailTemplate } from '../../email-utils';
import { validateEmail as validateEmailAdvanced } from '../../utils/emailValidator';
import { t } from 'i18next';

interface Env {
    DATABASE_URL: string;
    JWT_SECRET: string;
    RESEND_API_KEY?: string;
    FROM_EMAIL?: string;
    APP_URL?: string;
    NODE_ENV?: string;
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

        // Advanced email validation (blocks disposable emails)
        const emailValidationResult = await validateEmailAdvanced(email);
        if (!emailValidationResult.isValid) {
            return errorResponse(emailValidationResult.error || 'Invalid email address', 400);
        }

        // Basic format validation (from shared package)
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

        // Generate 6-digit verification token
        const verificationToken = Math.floor(100000 + Math.random() * 900000).toString();

        // Create user and organization in transaction
        const result = await transaction(env.DATABASE_URL, async (client) => {
            // Create user

            // Send verification email
            // In development, we still log for convenience
            if (env.NODE_ENV === 'development') {
                console.log(`[EMAIL MOCK] Verification token for ${email}: ${verificationToken}`);
            }

            // Send actual email via Resend
            if (env.RESEND_API_KEY) {
                // Assuming the base URL is the current origin or configured env
                // For now, we can construct it based on specific env var or default
                const baseUrl = env.APP_URL || 'http://localhost:5173'; // Fallback for dev
                const verifyUrl = `${baseUrl}/verify-email`;

                await sendEmail(
                    env.RESEND_API_KEY,
                    {
                        to: email,
                        subject: t('auth.verifyEmail.subject'),
                        html: getVerificationEmailTemplate(verificationToken, verifyUrl),
                    },
                    env.FROM_EMAIL || 'onboarding@resend.dev'
                );
            }

            await client.query(
                `INSERT INTO users (id, email, password_hash, first_name, last_name, verification_token, email_verified_at)
                 VALUES ($1, $2, $3, $4, $5, $6, NULL)`,
                [userId, email, passwordHash, firstName, lastName, verificationToken]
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
