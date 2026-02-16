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
                from: options.from || fromEmail || 'onboarding@resend.com',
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
        console.error('Failed to send verification email:', error);
        throw error;
    }
}

/**
 * Send invitation email to new user
 */
export async function sendInvitationEmail(
    apiKey: string,
    toEmail: string,
    inviteToken: string,
    inviterName: string,
    organizationName: string,
    baseUrl: string
): Promise<void> {
    const acceptUrl = `${baseUrl}/accept-invite?token=${inviteToken}`;

    const emailData = {
        from: process.env.FROM_EMAIL || 'onboarding@resend.com',
        to: toEmail,
        subject: `You've been invited to join ${organizationName}`,
        html: `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5;">
                <div style="background-color: #667eea; padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                    <h1 style="color: white; margin: 0; font-size: 28px;">You're Invited! 🎉</h1>
                </div>
                
                <div style="background: #ffffff; padding: 40px; border-radius: 0 0 10px 10px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                    <p style="font-size: 16px; margin-bottom: 20px;">Hi there,</p>
                    
                    <p style="font-size: 16px; margin-bottom: 20px;">
                        <strong>${inviterName}</strong> has invited you to join <strong>${organizationName}</strong> on our platform.
                    </p>
                    
                    <p style="font-size: 16px; margin-bottom: 30px;">
                        Click the button below to accept the invitation and create your account:
                    </p>
                    
                    <div style="text-align: center; margin: 40px 0;">
                        <a href="${acceptUrl}" 
                           style="background-color: #667eea; 
                                  color: white; 
                                  padding: 16px 40px; 
                                  text-decoration: none; 
                                  border-radius: 8px; 
                                  font-weight: 600;
                                  font-size: 16px;
                                  display: inline-block;">
                            Accept Invitation
                        </a>
                    </div>
                    
                    <p style="font-size: 14px; color: #666; margin-top: 30px;">
                        Or copy and paste this link into your browser:
                    </p>
                    <p style="font-size: 14px; color: #667eea; word-break: break-all; background: #f7f7f7; padding: 12px; border-radius: 6px;">
                        ${acceptUrl}
                    </p>
                    
                    <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
                    
                    <p style="font-size: 13px; color: #999; margin-top: 20px;">
                        This invitation will expire in 7 days. If you didn't expect this invitation, you can safely ignore this email.
                    </p>
                </div>
                
                <div style="text-align: center; margin-top: 20px; color: #999; font-size: 12px;">
                    <p>© ${new Date().getFullYear()} ${organizationName}. All rights reserved.</p>
                </div>
            </body>
            </html>
        `,
        text: `
You've been invited to join ${organizationName}!

${inviterName} has invited you to join their organization.

Accept the invitation by visiting this link:
${acceptUrl}

This invitation will expire in 7 days.

If you didn't expect this invitation, you can safely ignore this email.
        `.trim()
    };

    try {
        const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(emailData)
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Failed to send invitation email: ${error}`);
        }

        console.log(`✓ Invitation email sent to ${toEmail}`);
    } catch (error) {
        console.error('Failed to send invitation email:', error);
        throw error;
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
