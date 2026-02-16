import { query } from '../../db';

export interface WorkflowTransition {
    id: string;
    workflowId: string;
    name: string;
    fromStatusId: string | null;
    toStatusId: string;
    requiredPermission: string | null;
    conditions: any[];
    validators: any[];
    postFunctions: any[];
}

export interface TransitionContext {
    issueId: string;
    tenantId: string;
    userId: string;
    currentStatusId: string;
}

export class WorkflowEngine {
    constructor(private databaseUrl: string) { }

    /**
     * Get available transitions for an issue
     */
    async getAvailableTransitions(
        workflowId: string,
        currentStatusId: string,
        tenantId: string
    ): Promise<WorkflowTransition[]> {
        const result = await query(
            this.databaseUrl,
            `SELECT * FROM workflow_transitions
             WHERE workflow_id = $1
             AND (from_status_id = $2 OR from_status_id IS NULL)
             ORDER BY name`,
            [workflowId, currentStatusId]
        );

        return result.rows;
    }

    /**
     * Validate if transition is allowed
     */
    async canTransition(
        transitionId: string,
        context: TransitionContext
    ): Promise<{ allowed: boolean; reason?: string }> {
        // Get transition
        const transitionResult = await query(
            this.databaseUrl,
            `SELECT * FROM workflow_transitions WHERE id = $1`,
            [transitionId]
        );

        if (transitionResult.rows.length === 0) {
            return { allowed: false, reason: 'Transition not found' };
        }

        const transition: WorkflowTransition = transitionResult.rows[0];

        // Check if from_status matches
        if (transition.fromStatusId && transition.fromStatusId !== context.currentStatusId) {
            return {
                allowed: false,
                reason: `Cannot transition from current status`
            };
        }

        // Check conditions
        for (const condition of transition.conditions || []) {
            const conditionMet = await this.evaluateCondition(condition, context);
            if (!conditionMet) {
                return {
                    allowed: false,
                    reason: `Condition not met: ${condition.type}`
                };
            }
        }

        // Run validators
        for (const validator of transition.validators || []) {
            const validationResult = await this.runValidator(validator, context);
            if (!validationResult.valid) {
                return {
                    allowed: false,
                    reason: validationResult.message
                };
            }
        }

        return { allowed: true };
    }

    /**
     * Execute transition
     */
    async executeTransition(
        transitionId: string,
        context: TransitionContext
    ): Promise<{ success: boolean; newStatusId?: string; error?: string }> {
        // Validate transition
        const validation = await this.canTransition(transitionId, context);
        if (!validation.allowed) {
            return { success: false, error: validation.reason };
        }

        // Get transition
        const transitionResult = await query(
            this.databaseUrl,
            `SELECT * FROM workflow_transitions WHERE id = $1`,
            [transitionId]
        );

        const transition: WorkflowTransition = transitionResult.rows[0];

        // Update issue status (optimistic locking)
        const updateResult = await query(
            this.databaseUrl,
            `UPDATE issues 
             SET status_id = $1, updated_by = $2, updated_at = NOW()
             WHERE id = $3 AND tenant_id = $4
             RETURNING version`,
            [transition.toStatusId, context.userId, context.issueId, context.tenantId]
        );

        if (updateResult.rows.length === 0) {
            return { success: false, error: 'Issue not found or concurrent update' };
        }

        // Execute post-functions
        for (const postFn of transition.postFunctions || []) {
            await this.executePostFunction(postFn, context, transition.toStatusId);
        }

        return { success: true, newStatusId: transition.toStatusId };
    }

    /**
     * Evaluate a condition
     */
    private async evaluateCondition(
        condition: any,
        context: TransitionContext
    ): Promise<boolean> {
        switch (condition.type) {
            case 'field_equals':
                return await this.checkFieldEquals(
                    context.issueId,
                    condition.field,
                    condition.value
                );

            case 'field_not_null':
                return await this.checkFieldNotNull(
                    context.issueId,
                    condition.field
                );

            case 'user_in_role':
                return await this.checkUserInRole(
                    context.userId,
                    context.tenantId,
                    condition.role
                );

            default:
                console.warn(`Unknown condition type: ${condition.type}`);
                return true; // Default to allowing
        }
    }

    /**
     * Run a validator
     */
    private async runValidator(
        validator: any,
        context: TransitionContext
    ): Promise<{ valid: boolean; message?: string }> {
        switch (validator.type) {
            case 'required_field':
                const hasValue = await this.checkFieldNotNull(
                    context.issueId,
                    validator.field
                );
                return {
                    valid: hasValue,
                    message: hasValue ? undefined : `${validator.field} is required`
                };

            case 'min_story_points':
                const points = await this.getFieldValue(context.issueId, 'story_points');
                const valid = points !== null && points >= validator.min;
                return {
                    valid,
                    message: valid ? undefined : `Story points must be at least ${validator.min}`
                };

            default:
                return { valid: true };
        }
    }

    /**
     * Execute a post-function
     */
    private async executePostFunction(
        postFn: any,
        context: TransitionContext,
        newStatusId: string
    ): Promise<void> {
        switch (postFn.type) {
            case 'assign_to_lead':
                await this.assignToProjectLead(context.issueId, context.tenantId);
                break;

            case 'set_resolution':
                await query(
                    this.databaseUrl,
                    `UPDATE issues SET resolution = $1 WHERE id = $2`,
                    [postFn.resolution, context.issueId]
                );
                break;

            case 'send_notification':
                // Will be implemented with notification system
                console.log('Notification post-function:', postFn);
                break;

            default:
                console.warn(`Unknown post-function type: ${postFn.type}`);
        }
    }

    // Helper methods
    private async checkFieldEquals(
        issueId: string,
        field: string,
        value: any
    ): Promise<boolean> {
        const result = await query(
            this.databaseUrl,
            `SELECT ${field} FROM issues WHERE id = $1`,
            [issueId]
        );

        return result.rows.length > 0 && result.rows[0][field] === value;
    }

    private async checkFieldNotNull(
        issueId: string,
        field: string
    ): Promise<boolean> {
        const result = await query(
            this.databaseUrl,
            `SELECT ${field} FROM issues WHERE id = $1`,
            [issueId]
        );

        return result.rows.length > 0 && result.rows[0][field] !== null;
    }

    private async getFieldValue(issueId: string, field: string): Promise<any> {
        const result = await query(
            this.databaseUrl,
            `SELECT ${field} FROM issues WHERE id = $1`,
            [issueId]
        );

        return result.rows.length > 0 ? result.rows[0][field] : null;
    }

    private async checkUserInRole(
        userId: string,
        tenantId: string,
        roleName: string
    ): Promise<boolean> {
        const result = await query(
            this.databaseUrl,
            `SELECT 1 FROM user_tenants ut
             JOIN roles r ON ut.role_id = r.id
             WHERE ut.user_id = $1 
             AND ut.tenant_id = $2 
             AND r.name = $3
             AND ut.is_deleted = FALSE`,
            [userId, tenantId, roleName]
        );

        return result.rows.length > 0;
    }

    private async assignToProjectLead(issueId: string, tenantId: string): Promise<void> {
        await query(
            this.databaseUrl,
            `UPDATE issues i
             SET assignee_id = p.lead_id
             FROM projects p
             WHERE i.id = $1 
             AND i.project_id = p.id
             AND i.tenant_id = $2`,
            [issueId, tenantId]
        );
    }
}
