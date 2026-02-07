/**
 * Cloudflare Pages Functions Middleware
 * Handles CORS for all API routes
 */

interface Env {
    DATABASE_URL: string;
    JWT_SECRET: string;
    JWT_EXPIRES_IN?: string;
    NODE_ENV?: string;
}

export const onRequest: PagesFunction<Env> = async (context) => {
    const { request } = context;

    // CORS headers
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*', // TODO: Restrict in production
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '86400',
    };

    // Handle OPTIONS preflight
    if (request.method === 'OPTIONS') {
        return new Response(null, {
            status: 204,
            headers: corsHeaders,
        });
    }

    // Continue to the actual function
    const response = await context.next();

    // Add CORS headers to response
    const newHeaders = new Headers(response.headers);
    Object.entries(corsHeaders).forEach(([key, value]) => {
        newHeaders.set(key, value);
    });

    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: newHeaders,
    });
};
