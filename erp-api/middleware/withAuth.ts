/**
 * erp-api/middleware/withAuth.ts
 * JWT authentication middleware
 * Validates JWT and attaches user context to event
 */

import jwt from 'jsonwebtoken';
import { Handler, HandlerContext, HandlerResponse } from '@netlify/functions';
import {
    AuthenticatedEvent,
    AuthenticatedHandler,
    AuthUser,
    unauthorizedResponse,
} from './types';

const JWT_SECRET = process.env.JWT_SECRET || '';

if (!JWT_SECRET) {
    console.error('CRITICAL: JWT_SECRET not configured');
}

interface JwtPayload {
    userId: string;
    tenantId: string;
    role: string;
    email: string;
}

/**
 * Authentication middleware
 * Extracts and validates JWT from Authorization header
 * Attaches user context to event.user
 */
export function withAuth(
    handler: AuthenticatedHandler
): Handler {
    return async (
        event: AuthenticatedEvent,
        context: HandlerContext
    ): Promise<HandlerResponse> => {
        // Handle OPTIONS preflight
        if (event.httpMethod === 'OPTIONS') {
            return {
                statusCode: 204,
                headers: {
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                },
                body: '',
            };
        }

        // Extract token from Authorization header
        const authHeader = event.headers.authorization || event.headers.Authorization;

        if (!authHeader) {
            return unauthorizedResponse('Missing authorization header');
        }

        // Expect format: "Bearer <token>"
        const parts = authHeader.split(' ');
        if (parts.length !== 2 || parts[0] !== 'Bearer') {
            return unauthorizedResponse('Invalid authorization header format');
        }

        const token = parts[1];

        try {
            // Verify and decode JWT
            const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;

            // Validate required fields
            if (!decoded.userId || !decoded.tenantId || !decoded.role) {
                return unauthorizedResponse('Invalid token payload');
            }

            // Attach user context to event
            event.user = {
                userId: decoded.userId,
                tenantId: decoded.tenantId,
                role: decoded.role,
                email: decoded.email,
            };

            // Call the actual handler with authenticated context
            return await handler(event, context);

        } catch (error) {
            if (error instanceof jwt.TokenExpiredError) {
                return unauthorizedResponse('Token expired');
            }
            if (error instanceof jwt.JsonWebTokenError) {
                return unauthorizedResponse('Invalid token');
            }

            console.error('Auth middleware error:', error);
            return unauthorizedResponse('Authentication failed');
        }
    };
}

/**
 * Generate JWT token for authenticated user
 */
export function generateToken(user: AuthUser): string {
    const payload: JwtPayload = {
        userId: user.userId,
        tenantId: user.tenantId,
        role: user.role,
        email: user.email,
    };

    return jwt.sign(payload, JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    });
}

/**
 * Verify and decode token without throwing
 */
export function verifyToken(token: string): AuthUser | null {
    try {
        const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
        return {
            userId: decoded.userId,
            tenantId: decoded.tenantId,
            role: decoded.role,
            email: decoded.email,
        };
    } catch {
        return null;
    }
}
