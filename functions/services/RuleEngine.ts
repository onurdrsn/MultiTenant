
import { Client } from '@neondatabase/serverless';
import { WebhookDispatcher } from './WebhookDispatcher';

interface AutomationRule {
    id: string;
    name: string;
    conditions: Condition[];
    actions: Action[];
}

interface Condition {
    field: string;
    operator: 'EQUALS' | 'NOT_EQUALS' | 'CONTAINS' | 'GREATER_THAN' | 'LESS_THAN' | 'STARTS_WITH';
    value: any;
}

interface Action {
    type: 'UPDATE_ISSUE' | 'SEND_EMAIL' | 'TRIGGER_WEBHOOK' | 'ASSIGN_USER';
    params: Record<string, any>;
}

export class RuleEngine {
    constructor(private databaseUrl: string) { }

    async processEvent(tenantId: string, triggerType: string, eventData: any, context?: any) {
        const client = new Client(this.databaseUrl);
        await client.connect();

        try {
            // 1. Fetch active rules for this trigger
            const { rows } = await client.query(
                `SELECT id, name, conditions, actions 
                 FROM automation_rules 
                 WHERE tenant_id = $1 AND trigger_type = $2 AND is_active = TRUE`,
                [tenantId, triggerType]
            );

            console.log(`[RuleEngine] Found ${rows.length} rules for trigger ${triggerType}`);

            for (const rule of rows) {
                if (this.evaluateConditions(rule.conditions, eventData)) {
                    console.log(`[RuleEngine] Rule matched: ${rule.name} (${rule.id})`);
                    await this.executeActions(rule.actions, eventData, tenantId, context);
                }
            }

        } catch (error) {
            console.error('[RuleEngine] Error processing event:', error);
            throw error;
        } finally {
            await client.end();
        }
    }

    private evaluateConditions(conditions: Condition[], data: any): boolean {
        if (!conditions || conditions.length === 0) return true;

        return conditions.every(condition => {
            const fieldValue = this.getNestedValue(data, condition.field);

            switch (condition.operator) {
                case 'EQUALS':
                    return fieldValue == condition.value;
                case 'NOT_EQUALS':
                    return fieldValue != condition.value;
                case 'CONTAINS':
                    if (Array.isArray(fieldValue)) {
                        return fieldValue.includes(condition.value);
                    }
                    return String(fieldValue).includes(String(condition.value));
                case 'GREATER_THAN':
                    return Number(fieldValue) > Number(condition.value);
                case 'LESS_THAN':
                    return Number(fieldValue) < Number(condition.value);
                case 'STARTS_WITH':
                    return String(fieldValue).startsWith(String(condition.value));
                default:
                    return false;
            }
        });
    }

    private getNestedValue(obj: any, path: string): any {
        return path.split('.').reduce((prev, curr) => prev ? prev[curr] : undefined, obj);
    }

    private async executeActions(actions: Action[], data: any, tenantId: string, context?: any) {
        for (const action of actions) {
            try {
                console.log(`[RuleEngine] Executing action: ${action.type}`, action.params);

                switch (action.type) {
                    case 'UPDATE_ISSUE':
                        // Implementation would call IssueService or similar
                        // For now we assume this is handled by a side-effect or we need to inject services
                        // This might dispatch another event or call an internal API
                        break;

                    case 'ASSIGN_USER':
                        // Implementation specific
                        break;

                    case 'TRIGGER_WEBHOOK':
                        const dispatcher = new WebhookDispatcher(this.databaseUrl);
                        const eventType = data.event_type || 'AUTOMATION_RULE_TRIGGERED';
                        await dispatcher.dispatch(tenantId, eventType, { ...data, rule_action: action.params });
                        break;

                    case 'SEND_EMAIL':
                        // Call email service
                        break;

                    default:
                        console.warn(`[RuleEngine] Unknown action type: ${action.type}`);
                }
            } catch (error) {
                console.error(`[RuleEngine] Failed to execute action ${action.type}:`, error);
                // Continue executing other actions? Or stop? usually continue.
            }
        }
    }
}
