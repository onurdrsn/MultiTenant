/**
 * Authentication Utilities for Cloudflare Workers
 * Uses Web Crypto API instead of Node.js crypto
 */

interface AuthUser {
    userId: string;
    tenantId: string;
    role: string;
    email: string;
}

interface JwtPayload extends AuthUser {
    iat: number;
    exp: number;
}

/**
 * Generate JWT token using Web Crypto API
 */
export async function generateToken(user: AuthUser, jwtSecret: string): Promise<string> {
    const header = {
        alg: 'HS256',
        typ: 'JWT',
    };

    const payload: Omit<JwtPayload, 'iat' | 'exp'> & { iat: number; exp: number } = {
        ...user,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60, // 7 days
    };

    const encodedHeader = base64UrlEncode(JSON.stringify(header));
    const encodedPayload = base64UrlEncode(JSON.stringify(payload));
    const signature = await sign(`${encodedHeader}.${encodedPayload}`, jwtSecret);

    return `${encodedHeader}.${encodedPayload}.${signature}`;
}

/**
 * Verify JWT token using Web Crypto API
 */
export async function verifyToken(token: string, jwtSecret: string): Promise<AuthUser | null> {
    try {
        const parts = token.split('.');
        if (parts.length !== 3) {
            return null;
        }

        const [encodedHeader, encodedPayload, signature] = parts;
        const expectedSignature = await sign(`${encodedHeader}.${encodedPayload}`, jwtSecret);

        if (signature !== expectedSignature) {
            return null;
        }

        const payload = JSON.parse(base64UrlDecode(encodedPayload)) as JwtPayload;

        // Check expiration
        if (payload.exp < Math.floor(Date.now() / 1000)) {
            return null;
        }

        return {
            userId: payload.userId,
            tenantId: payload.tenantId,
            role: payload.role,
            email: payload.email,
        };
    } catch {
        return null;
    }
}

/**
 * Extract token from Authorization header
 */
export function extractToken(request: Request): string | null {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return null;
    }
    return authHeader.substring(7);
}

/**
 * Hash password using Web Crypto API
 */
export async function hashPassword(password: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Compare password with hash (simple comparison for now)
 * Note: In production, use bcrypt-compatible hashing
 */
export async function comparePassword(password: string, hash: string): Promise<boolean> {
    const passwordHash = await hashPassword(password);
    return passwordHash === hash;
}

/**
 * Verify password against bcrypt hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
    try {
        const bcrypt = await import('bcryptjs');
        return await bcrypt.compare(password, hash);
    } catch (error) {
        console.error('Password verification error:', error);
        return false;
    }
}

/**
 * Base64 URL encode
 */
function base64UrlEncode(str: string): string {
    const base64 = btoa(str);
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

/**
 * Base64 URL decode
 */
function base64UrlDecode(str: string): string {
    let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
        base64 += '=';
    }
    return atob(base64);
}

/**
 * Sign data using HMAC SHA-256
 */
async function sign(data: string, secret: string): Promise<string> {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);
    const key = await crypto.subtle.importKey(
        'raw',
        keyData,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
    );

    const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
    const signatureArray = Array.from(new Uint8Array(signature));
    return base64UrlEncode(String.fromCharCode(...signatureArray));
}

/**
 * Success response helper
 */
export function successResponse(data: any, status = 200): Response {
    return new Response(JSON.stringify({ success: true, data }), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

/**
 * Error response helper
 */
export function errorResponse(error: string, status = 400): Response {
    return new Response(JSON.stringify({ success: false, error }), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}
