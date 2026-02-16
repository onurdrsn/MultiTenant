export interface CustomField {
    id: string;
    tenantId: string;
    name: string;
    fieldKey: string;
    fieldType: 'TEXT' | 'NUMBER' | 'DATE' | 'DATETIME' | 'SELECT' | 'MULTI_SELECT' | 'USER_PICKER' | 'CHECKBOX' | 'URL' | 'EMAIL';
    config: Record<string, any>;
    isRequired: boolean;
    projectId?: string;
    issueTypeId?: string;
}

export interface ValidationResult {
    valid: boolean;
    error?: string;
}

export class CustomFieldValidator {
    /**
     * Validate a custom field value based on field type and configuration
     */
    validate(field: CustomField, value: any): ValidationResult {
        // Required field check
        if (field.isRequired && (value === null || value === undefined || value === '')) {
            return { valid: false, error: `${field.name} is required` };
        }

        // If not required and empty, allow it
        if (!field.isRequired && (value === null || value === undefined || value === '')) {
            return { valid: true };
        }

        // Type-specific validation
        switch (field.fieldType) {
            case 'TEXT':
                return this.validateText(value, field.config, field.name);
            case 'NUMBER':
                return this.validateNumber(value, field.config, field.name);
            case 'DATE':
            case 'DATETIME':
                return this.validateDate(value, field.config, field.name);
            case 'SELECT':
                return this.validateSelect(value, field.config, field.name);
            case 'MULTI_SELECT':
                return this.validateMultiSelect(value, field.config, field.name);
            case 'USER_PICKER':
                return this.validateUserPicker(value, field.config, field.name);
            case 'CHECKBOX':
                return this.validateCheckbox(value, field.name);
            case 'URL':
                return this.validateUrl(value, field.name);
            case 'EMAIL':
                return this.validateEmail(value, field.name);
            default:
                return { valid: false, error: `Unknown field type: ${field.fieldType}` };
        }
    }

    private validateText(value: string, config: any, fieldName: string): ValidationResult {
        if (typeof value !== 'string') {
            return { valid: false, error: `${fieldName} must be a string` };
        }

        if (config.maxLength && value.length > config.maxLength) {
            return { valid: false, error: `${fieldName} must be at most ${config.maxLength} characters` };
        }

        if (config.minLength && value.length < config.minLength) {
            return { valid: false, error: `${fieldName} must be at least ${config.minLength} characters` };
        }

        if (config.pattern) {
            const regex = new RegExp(config.pattern);
            if (!regex.test(value)) {
                return { valid: false, error: `${fieldName} does not match required pattern` };
            }
        }

        return { valid: true };
    }

    private validateNumber(value: number, config: any, fieldName: string): ValidationResult {
        const num = typeof value === 'string' ? parseFloat(value) : value;

        if (isNaN(num)) {
            return { valid: false, error: `${fieldName} must be a valid number` };
        }

        if (config.min !== undefined && num < config.min) {
            return { valid: false, error: `${fieldName} must be at least ${config.min}` };
        }

        if (config.max !== undefined && num > config.max) {
            return { valid: false, error: `${fieldName} must be at most ${config.max}` };
        }

        if (config.step && (num % config.step) !== 0) {
            return { valid: false, error: `${fieldName} must be a multiple of ${config.step}` };
        }

        return { valid: true };
    }

    private validateDate(value: string, config: any, fieldName: string): ValidationResult {
        const date = new Date(value);

        if (isNaN(date.getTime())) {
            return { valid: false, error: `${fieldName} must be a valid date` };
        }

        if (config.minDate) {
            const minDate = new Date(config.minDate);
            if (date < minDate) {
                return { valid: false, error: `${fieldName} must be after ${config.minDate}` };
            }
        }

        if (config.maxDate) {
            const maxDate = new Date(config.maxDate);
            if (date > maxDate) {
                return { valid: false, error: `${fieldName} must be before ${config.maxDate}` };
            }
        }

        return { valid: true };
    }

    private validateSelect(value: string, config: any, fieldName: string): ValidationResult {
        if (!config.options || !Array.isArray(config.options)) {
            return { valid: false, error: `${fieldName} has no valid options configured` };
        }

        if (!config.options.includes(value)) {
            return { valid: false, error: `${fieldName} must be one of: ${config.options.join(', ')}` };
        }

        return { valid: true };
    }

    private validateMultiSelect(value: string[], config: any, fieldName: string): ValidationResult {
        if (!Array.isArray(value)) {
            return { valid: false, error: `${fieldName} must be an array` };
        }

        if (!config.options || !Array.isArray(config.options)) {
            return { valid: false, error: `${fieldName} has no valid options configured` };
        }

        for (const item of value) {
            if (!config.options.includes(item)) {
                return { valid: false, error: `${fieldName}: "${item}" is not a valid option` };
            }
        }

        if (config.maxSelections && value.length > config.maxSelections) {
            return { valid: false, error: `${fieldName} can have at most ${config.maxSelections} selections` };
        }

        if (config.minSelections && value.length < config.minSelections) {
            return { valid: false, error: `${fieldName} must have at least ${config.minSelections} selections` };
        }

        return { valid: true };
    }

    private validateUserPicker(value: string | string[], config: any, fieldName: string): ValidationResult {
        if (config.allowMultiple) {
            if (!Array.isArray(value)) {
                return { valid: false, error: `${fieldName} must be an array of user IDs` };
            }

            for (const userId of value) {
                if (!this.isValidUUID(userId)) {
                    return { valid: false, error: `${fieldName}: "${userId}" is not a valid user ID` };
                }
            }
        } else {
            if (typeof value !== 'string') {
                return { valid: false, error: `${fieldName} must be a user ID string` };
            }

            if (!this.isValidUUID(value)) {
                return { valid: false, error: `${fieldName} is not a valid user ID` };
            }
        }

        return { valid: true };
    }

    private validateCheckbox(value: boolean, fieldName: string): ValidationResult {
        if (typeof value !== 'boolean') {
            return { valid: false, error: `${fieldName} must be true or false` };
        }

        return { valid: true };
    }

    private validateUrl(value: string, fieldName: string): ValidationResult {
        if (typeof value !== 'string') {
            return { valid: false, error: `${fieldName} must be a string` };
        }

        try {
            new URL(value);
            return { valid: true };
        } catch {
            return { valid: false, error: `${fieldName} must be a valid URL` };
        }
    }

    private validateEmail(value: string, fieldName: string): ValidationResult {
        if (typeof value !== 'string') {
            return { valid: false, error: `${fieldName} must be a string` };
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) {
            return { valid: false, error: `${fieldName} must be a valid email address` };
        }

        return { valid: true };
    }

    private isValidUUID(uuid: string): boolean {
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        return uuidRegex.test(uuid);
    }

    /**
     * Validate multiple custom field values at once
     */
    validateAll(fields: CustomField[], values: Record<string, any>): { valid: boolean; errors: Record<string, string> } {
        const errors: Record<string, string> = {};

        for (const field of fields) {
            const value = values[field.fieldKey];
            const result = this.validate(field, value);

            if (!result.valid) {
                errors[field.fieldKey] = result.error!;
            }
        }

        return {
            valid: Object.keys(errors).length === 0,
            errors
        };
    }
}
