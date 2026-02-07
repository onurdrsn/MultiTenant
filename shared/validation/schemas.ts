/**
 * erp-core/validation/schemas.ts
 * Validation schemas and rules
 */

// ============================================================================
// VALIDATION RULES
// ============================================================================

export const ValidationRules = {
    email: {
        pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        maxLength: 255,
    },

    password: {
        minLength: 8,
        maxLength: 128,
        requireUppercase: true,
        requireLowercase: true,
        requireNumber: true,
    },

    name: {
        minLength: 2,
        maxLength: 100,
    },

    tenantName: {
        minLength: 2,
        maxLength: 255,
    },

    slug: {
        pattern: /^[a-z0-9-]+$/,
        minLength: 3,
        maxLength: 100,
    },

    projectName: {
        minLength: 1,
        maxLength: 255,
    },

    taskTitle: {
        minLength: 1,
        maxLength: 500,
    },

    description: {
        maxLength: 10000,
    },

    comment: {
        minLength: 1,
        maxLength: 5000,
    },
};

// ============================================================================
// VALIDATOR FUNCTIONS
// ============================================================================

export interface ValidationResult {
    valid: boolean;
    errors: string[];
}

export function validateEmail(email: string): ValidationResult {
    const errors: string[] = [];

    if (!email) {
        errors.push('Email is required');
        return { valid: false, errors };
    }

    if (email.length > ValidationRules.email.maxLength) {
        errors.push(`Email must be less than ${ValidationRules.email.maxLength} characters`);
    }

    if (!ValidationRules.email.pattern.test(email)) {
        errors.push('Invalid email format');
    }

    return {
        valid: errors.length === 0,
        errors,
    };
}

export function validatePassword(password: string): ValidationResult {
    const errors: string[] = [];
    const rules = ValidationRules.password;

    if (!password) {
        errors.push('Password is required');
        return { valid: false, errors };
    }

    if (password.length < rules.minLength) {
        errors.push(`Password must be at least ${rules.minLength} characters`);
    }

    if (password.length > rules.maxLength) {
        errors.push(`Password must be less than ${rules.maxLength} characters`);
    }

    if (rules.requireUppercase && !/[A-Z]/.test(password)) {
        errors.push('Password must contain at least one uppercase letter');
    }

    if (rules.requireLowercase && !/[a-z]/.test(password)) {
        errors.push('Password must contain at least one lowercase letter');
    }

    if (rules.requireNumber && !/[0-9]/.test(password)) {
        errors.push('Password must contain at least one number');
    }

    return {
        valid: errors.length === 0,
        errors,
    };
}

export function validateName(name: string, fieldName = 'Name'): ValidationResult {
    const errors: string[] = [];
    const rules = ValidationRules.name;

    if (!name) {
        errors.push(`${fieldName} is required`);
        return { valid: false, errors };
    }

    if (name.length < rules.minLength) {
        errors.push(`${fieldName} must be at least ${rules.minLength} characters`);
    }

    if (name.length > rules.maxLength) {
        errors.push(`${fieldName} must be less than ${rules.maxLength} characters`);
    }

    return {
        valid: errors.length === 0,
        errors,
    };
}

export function validateSlug(slug: string): ValidationResult {
    const errors: string[] = [];
    const rules = ValidationRules.slug;

    if (!slug) {
        errors.push('Slug is required');
        return { valid: false, errors };
    }

    if (slug.length < rules.minLength) {
        errors.push(`Slug must be at least ${rules.minLength} characters`);
    }

    if (slug.length > rules.maxLength) {
        errors.push(`Slug must be less than ${rules.maxLength} characters`);
    }

    if (!rules.pattern.test(slug)) {
        errors.push('Slug must contain only lowercase letters, numbers, and hyphens');
    }

    return {
        valid: errors.length === 0,
        errors,
    };
}

/**
 * Generate a slug from a name
 */
export function generateSlug(name: string): string {
    return name
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');
}
