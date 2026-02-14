import { query } from '../../db';
import { successResponse, errorResponse } from '../../auth-utils';
import { t } from 'i18next';

interface Env {
    DATABASE_URL: string;
    JWT_SECRET: string;
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
    const { request, env } = context;

    try {
        const { token, email } = await request.json() as { token: string, email: string };

        if (!token || !email) {
            return errorResponse(t('auth.invalidVerificationCode'), 400);
        }

        // Verify token
        const result = await query(
            env.DATABASE_URL,
            `UPDATE users 
             SET email_verified_at = NOW(), verification_token = NULL 
             WHERE email = $1 AND verification_token = $2 
             RETURNING id, email, email_verified_at`,
            [email, token]
        );

        if (result.rows.length === 0) {
            return errorResponse(t('auth.invalidVerificationCode'), 400);
        }

        return successResponse({ message: 'Email verified successfully' });
    } catch (error: any) {
        console.error('Verification error:', error);
        return errorResponse(t('auth.verificationFailed'), 500);
    }
};
