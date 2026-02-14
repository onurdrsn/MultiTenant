import { query } from '../../db';
import { successResponse, errorResponse } from '../../auth-utils';
import { findUserByEmail } from '../../queries/auth';
import { sendEmail, getVerificationEmailTemplate } from '../../email-utils';

interface Env {
    DATABASE_URL: string;
    JWT_SECRET: string;
    RESEND_API_KEY?: string;
    FROM_EMAIL?: string;
    APP_URL?: string;
    NODE_ENV?: string;
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
    const { request, env } = context;

    try {
        const { email } = await request.json() as { email: string };

        if (!email) {
            return errorResponse('Email is required');
        }

        const user = await findUserByEmail(env.DATABASE_URL, email);
        if (!user) {
            return errorResponse('User not found', 404);
        }

        if (user.is_active && user.email_verified_at) { // checking email_verified_at from updated interface
            return errorResponse('Email already verified', 400);
        }

        // Generate new token
        const verificationToken = Math.floor(100000 + Math.random() * 900000).toString();

        // Update user
        await query(
            env.DATABASE_URL,
            'UPDATE users SET verification_token = $1 WHERE id = $2',
            [verificationToken, user.id]
        );

        // In a real app, send email here
        if (env.NODE_ENV === 'development') {
            console.log(`[EMAIL MOCK] Resent verification token for ${email}: ${verificationToken}`);
        }

        if (env.RESEND_API_KEY) {
            const baseUrl = env.APP_URL || 'http://localhost:5173';
            const verifyUrl = `${baseUrl}/verify-email`;

            await sendEmail(
                env.RESEND_API_KEY,
                {
                    to: email,
                    subject: 'Verify your email address',
                    html: getVerificationEmailTemplate(verificationToken, verifyUrl),
                },
                env.FROM_EMAIL || 'onboarding@resend.dev'
            );
        }

        return successResponse({ message: 'Verification email sent' });

    } catch (error: any) {
        console.error('Resend verification error:', error);
        return errorResponse('Failed to resend verification email', 500);
    }
};
