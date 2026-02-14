import { successResponse, errorResponse } from '../auth-utils';
import { verifyUserEmail } from '../queries/auth';

export const onRequestPost: PagesFunction<{ DATABASE_URL: string }> = async (context) => {
    try {
        const { request, env } = context;
        const { email, token } = await request.json() as { email: string; token: string };

        if (!email || !token) {
            return errorResponse('Email and token are required', 400);
        }

        const success = await verifyUserEmail(env.DATABASE_URL, email, token);

        if (!success) {
            return errorResponse('Invalid verification token', 400);
        }

        return successResponse({ message: 'Email verified successfully' });
    } catch (error: any) {
        return errorResponse(error.message || 'Internal server error');
    }
};
