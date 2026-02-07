/**
 * erp-api/middleware/types.ts
 * Shared type definitions for middleware and handlers
 */

import { Handler, HandlerEvent, HandlerContext, HandlerResponse } from '@netlify/functions';

// ============================================================================
// AUTHENTICATED USER CONTEXT
// ============================================================================

export interface AuthUser {
    userId: string;
    tenantId: string;
    role: string;
    email: string;
}

// ============================================================================
// EXTENDED HANDLER EVENT (with auth context)
// ============================================================================

export interface AuthenticatedEvent extends HandlerEvent {
    user?: AuthUser;
}

// ============================================================================
// HANDLER TYPES
// ============================================================================

export type AuthenticatedHandler = (
    event: AuthenticatedEvent,
    context: HandlerContext
) => Promise<HandlerResponse>;

export type Middleware = (
    handler: AuthenticatedHandler
) => Handler;

// ============================================================================
// API RESPONSE HELPERS
// ============================================================================

export interface ApiResponse<T = any> {
    success: boolean;
    data?: T;
    error?: string;
    message?: string;
}

export function successResponse<T>(
    data: T,
    statusCode = 200
): HandlerResponse {
    return {
        statusCode,
        headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        },
        body: JSON.stringify({
            success: true,
            data,
        } as ApiResponse<T>),
    };
}

export function errorResponse(
    error: string,
    statusCode = 400
): HandlerResponse {
    return {
        statusCode,
        headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        },
        body: JSON.stringify({
            success: false,
            error,
        } as ApiResponse),
    };
}

export function unauthorizedResponse(
    message = 'Unauthorized'
): HandlerResponse {
    return errorResponse(message, 401);
}

export function forbiddenResponse(
    message = 'Forbidden'
): HandlerResponse {
    return errorResponse(message, 403);
}

export function notFoundResponse(
    message = 'Not found'
): HandlerResponse {
    return errorResponse(message, 404);
}
