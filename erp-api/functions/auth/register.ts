/**
 * erp-api/functions/auth/register.ts
 * User registration and organization creation endpoint
 * Creates user + tenant + binds user as OWNER
 */

import { Handler } from '@netlify/functions';
import bcrypt from 'bcryptjs';
import { Role, validateEmail, validatePassword, validateName, validateSlug, generateSlug } from 'erp-core';
import { transaction } from '../../db/pool';
import {
    createUser,
    createTenant,
    bindUserToTenant,
    getRoleIdByName,
    isEmailTaken,
    isSlugTaken,
} from '../../db/queries/auth';
import { successResponse, errorResponse } from '../../middleware/types';
import { generateToken } from '../../middleware/withAuth';

interface RegisterPayload {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    organizationName: string;
    organizationSlug?: string;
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
        const payload: RegisterPayload = JSON.parse(event.body || '{}');

        // Validate input
        const emailValidation = validateEmail(payload.email);
        if (!emailValidation.valid) {
            return errorResponse(emailValidation.errors.join(', '), 400);
        }

        const passwordValidation = validatePassword(payload.password);
        if (!passwordValidation.valid) {
            return errorResponse(passwordValidation.errors.join(', '), 400);
        }

        const firstNameValidation = validateName(payload.firstName, 'First name');
        if (!firstNameValidation.valid) {
            return errorResponse(firstNameValidation.errors.join(', '), 400);
        }

        const lastNameValidation = validateName(payload.lastName, 'Last name');
        if (!lastNameValidation.valid) {
            return errorResponse(lastNameValidation.errors.join(', '), 400);
        }

        if (!payload.organizationName || payload.organizationName.trim().length < 2) {
            return errorResponse('Organization name is required (min 2 characters)', 400);
        }

        // Generate or validate slug
        const slug = payload.organizationSlug
            ? payload.organizationSlug.toLowerCase().trim()
            : generateSlug(payload.organizationName);

        const slugValidation = validateSlug(slug);
        if (!slugValidation.valid) {
            return errorResponse(slugValidation.errors.join(', '), 400);
        }

        // Check if email or slug already exists
        if (await isEmailTaken(payload.email)) {
            return errorResponse('Email already registered', 409);
        }

        if (await isSlugTaken(slug)) {
            return errorResponse('Organization slug already taken', 409);
        }

        // Hash password
        const passwordHash = await bcrypt.hash(payload.password, 10);

        // Get OWNER role ID
        const ownerRoleId = await getRoleIdByName(Role.OWNER);
        if (!ownerRoleId) {
            console.error('CRITICAL: OWNER role not found in database');
            return errorResponse('Internal server error', 500);
        }

        // Create user + tenant + binding in transaction
        const result = await transaction(async (client) => {
            // Create user
            const user = await createUser(
                payload.email,
                passwordHash,
                payload.firstName,
                payload.lastName
            );

            // Create tenant
            const tenant = await createTenant(
                payload.organizationName,
                slug
            );

            // Bind user to tenant as OWNER
            await bindUserToTenant(user.id, tenant.id, ownerRoleId);

            return { user, tenant };
        });

        // Generate JWT
        const token = generateToken({
            userId: result.user.id,
            tenantId: result.tenant.id,
            role: Role.OWNER,
            email: result.user.email,
        });

        return successResponse({
            user: {
                id: result.user.id,
                email: result.user.email,
                firstName: result.user.first_name,
                lastName: result.user.last_name,
            },
            tenant: {
                id: result.tenant.id,
                name: result.tenant.name,
                slug: result.tenant.slug,
            },
            token,
        }, 201);

    } catch (error) {
        console.error('Registration error:', error);
        return errorResponse('Registration failed', 500);
    }
};
