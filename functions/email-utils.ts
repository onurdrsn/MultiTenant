import { t } from 'i18next';

interface EmailOptions {
    to: string;
    subject: string;
    html: string;
    from?: string; // Optional, defaults to env var or default
}

/**
 * Send email using Resend API via fetch
 */
export async function sendEmail(apiKey: string, options: EmailOptions, fromEmail: string): Promise<boolean> {
    if (!apiKey) {
        console.warn('RESEND_API_KEY is not set. Email not sent.');
        console.log(`[MOCK EMAIL] To: ${options.to}, Subject: ${options.subject}`);
        return false;
    }

    try {
        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                from: options.from || fromEmail || 'onboarding@resend.dev',
                to: options.to,
                subject: options.subject,
                html: options.html,
            }),
        });

        if (!response.ok) {
            const error = await response.text();
            console.error('Resend API Error:', error);
            return false;
        }

        return true;
    } catch (error) {
        console.error('Failed to send email:', error);
        return false;
    }
}

/**
 * Generate Verification Email HTML
 */
export function getVerificationEmailTemplate(code: string, verifyUrl: string): string {
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>${t('auth.verifyEmail.subject')}</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .button { display: inline-block; padding: 12px 24px; background-color: #0070f3; color: white; text-decoration: none; border-radius: 5px; font-weight: bold; }
        .footer { margin-top: 30px; font-size: 12px; color: #888; text-align: center; }
        .code { font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #333; margin: 20px 0; }
    </style>
</head>
<body>
    <div class="container">
        <h2>${t('auth.verifyEmail.subject')}</h2>
        <p>${t('auth.verifyEmail.description')}</p>
        
        <p>${t('auth.verifyEmail.codeDescription')}</p>
        <div class="code">${code}</div>
        
        <p>${t('auth.verifyEmail.codeDescription')}</p>
        <p>
            <a href="${verifyUrl}" class="button">${t('auth.verifyEmail.buttonText')}</a>
        </p>

        <p>${t('auth.verifyEmail.codeDescription')}</p>
        
        <div class="footer">
            <p>&copy; ${new Date().getFullYear()} MultiTenant SaaS. All rights reserved.</p>
        </div>
    </div>
</body>
</html>
    `;
}
