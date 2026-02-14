// List of disposable email providers to block
const DISPOSABLE_EMAIL_DOMAINS = [
    // Popular disposable email services
    'tempmail.com', 'guerrillamail.com', '10minutemail.com', 'mailinator.com',
    'throwaway.email', 'temp-mail.org', 'getnada.com', 'maildrop.cc',
    'yopmail.com', 'fakeinbox.com', 'trashmail.com', 'sharklasers.com',
    'grr.la', 'spam4.me', 'mintemail.com', 'emailondeck.com',
    'tempinbox.com', 'dispostable.com', 'mohmal.com', 'mytemp.email',
    'tempmail.net', 'tempr.email', 'emailfake.com', 'throwawaymail.com',
    'mailnesia.com', 'mailcatch.com', 'guerrillamailblock.com', 'mailsac.com',
    'temp-mail.io', 'disposablemail.com', 'fakemail.net', 'spamgourmet.com',
    'tempmail.co', 'example.com', 'example.org', 'example.net', 'example.io'
];

export interface EmailValidationResult {
    isValid: boolean;
    error?: string;
    details?: {
        format: boolean;
        disposable: boolean;
        domain: string;
    };
}

export function validateEmailFormat(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const strictRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

    return emailRegex.test(email) && strictRegex.test(email);
}

/**
 * Checks if email domain is a known disposable email provider
 */
export function isDisposableEmail(email: string): boolean {
    const domain = email.toLowerCase().split('@')[1];
    return DISPOSABLE_EMAIL_DOMAINS.includes(domain);
}

/**
 * Extracts domain from email address
 */
export function extractDomain(email: string): string {
    return email.split('@')[1]?.toLowerCase() || '';
}

/**
 * Comprehensive email validation
 * Checks format, disposable providers, and basic domain validation
 */
export async function validateEmail(email: string): Promise<EmailValidationResult> {
    // Trim and lowercase
    const cleanEmail = email.trim().toLowerCase();

    // Check format
    if (!validateEmailFormat(cleanEmail)) {
        return {
            isValid: false,
            error: 'Invalid email format',
            details: {
                format: false,
                disposable: false,
                domain: extractDomain(cleanEmail)
            }
        };
    }

    // Check if disposable
    if (isDisposableEmail(cleanEmail)) {
        return {
            isValid: false,
            error: 'Disposable email addresses are not allowed',
            details: {
                format: true,
                disposable: true,
                domain: extractDomain(cleanEmail)
            }
        };
    }

    // Check domain has valid TLD
    const domain = extractDomain(cleanEmail);
    const tld = domain.split('.').pop();
    if (!tld || tld.length < 2) {
        return {
            isValid: false,
            error: 'Invalid email domain',
            details: {
                format: true,
                disposable: false,
                domain
            }
        };
    }

    // All checks passed
    return {
        isValid: true,
        details: {
            format: true,
            disposable: false,
            domain
        }
    };
}

/**
 * Quick validation for frontend use (format + disposable check only)
 */
export function quickValidateEmail(email: string): EmailValidationResult {
    const cleanEmail = email.trim().toLowerCase();

    if (!validateEmailFormat(cleanEmail)) {
        return {
            isValid: false,
            error: 'Invalid email format'
        };
    }

    if (isDisposableEmail(cleanEmail)) {
        return {
            isValid: false,
            error: 'Disposable email addresses are not allowed'
        };
    }

    return { isValid: true };
}
