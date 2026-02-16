// JQL (Jira Query Language) Parser - Complete Rewrite
// Supports queries like: project = "ABC" AND status = "DONE" ORDER BY priority DESC

export interface Token {
    type: 'FIELD' | 'OPERATOR' | 'VALUE' | 'LOGICAL' | 'ORDER' | 'PAREN' | 'COMMA';
    value: string;
    position: number;
}

export interface ASTNode {
    type: 'comparison' | 'logical' | 'order' | 'in' | 'function';
    field?: string;
    operator?: string;
    value?: any;
    left?: ASTNode;
    right?: ASTNode;
    values?: any[];
    direction?: 'ASC' | 'DESC';
}

export interface SQLQuery {
    where: string;
    params: any[];
    orderBy?: string;
}

export class JQLParser {
    private tokens: Token[] = [];
    private current = 0;

    /**
     * Parse JQL string into SQL query
     */
    parse(jql: string, tenantId: string): SQLQuery {
        this.tokens = this.tokenize(jql);
        this.current = 0;

        const ast = this.parseExpression();
        return this.buildSQL(ast, tenantId);
    }

    /**
     * Tokenize JQL string
     */
    private tokenize(jql: string): Token[] {
        const tokens: Token[] = [];
        let position = 0;

        // Remove extra whitespace
        jql = jql.trim().replace(/\s+/g, ' ');

        const patterns = [
            // Logical operators
            { regex: /^(AND|OR|NOT)\b/i, type: 'LOGICAL' as const },
            // Comparison operators (order matters - longer patterns first!)
            { regex: /^(>=|<=|!=|!~)/, type: 'OPERATOR' as const },
            { regex: /^(NOT IN|IS NOT)\b/i, type: 'OPERATOR' as const },
            { regex: /^(IN|IS)\b/i, type: 'OPERATOR' as const },
            { regex: /^[=><~]/, type: 'OPERATOR' as const },
            // Order by
            { regex: /^(ORDER BY|ASC|DESC)\b/i, type: 'ORDER' as const },
            // Parentheses
            { regex: /^[()]/, type: 'PAREN' as const },
            // Comma
            { regex: /^,/, type: 'COMMA' as const },
            // Quoted string
            { regex: /^"([^"]*)"/, type: 'VALUE' as const },
            { regex: /^'([^']*)'/, type: 'VALUE' as const },
            // Functions - NO capture group so full match is used!
            { regex: /^(?:currentUser|now|startOfDay|endOfDay|startOfWeek|endOfWeek)\s*\(\s*\)/i, type: 'VALUE' as const },
            // Relative dates (-7d, -1w, -30d)
            { regex: /^-?\d+[dwmy]/i, type: 'VALUE' as const },
            // Number
            { regex: /^-?\d+(\.\d+)?/, type: 'VALUE' as const },
            // Field name or keyword
            { regex: /^[a-zA-Z_][a-zA-Z0-9_]*/, type: 'FIELD' as const },
        ];

        while (position < jql.length) {
            // Skip whitespace
            if (jql[position] === ' ') {
                position++;
                continue;
            }

            let matched = false;

            for (const pattern of patterns) {
                const match = jql.slice(position).match(pattern.regex);
                if (match) {
                    const value = match[1] !== undefined ? match[1] : match[0];
                    tokens.push({
                        type: pattern.type,
                        value,
                        position
                    });
                    position += match[0].length;
                    matched = true;
                    break;
                }
            }

            if (!matched) {
                throw new Error(`Unexpected character at position ${position}: ${jql[position]}`);
            }
        }

        return tokens;
    }

    /**
     * Parse expression (handles AND/OR)
     */
    private parseExpression(): ASTNode {
        let left = this.parseTerm();

        while (this.current < this.tokens.length) {
            const token = this.tokens[this.current];

            if (token && token.type === 'LOGICAL' && (token.value.toUpperCase() === 'AND' || token.value.toUpperCase() === 'OR')) {
                this.current++;
                const right = this.parseTerm();
                left = {
                    type: 'logical',
                    operator: token.value.toUpperCase(),
                    left,
                    right
                };
            } else if (token && token.type === 'ORDER') {
                break; // Handle ORDER BY separately
            } else {
                break;
            }
        }

        return left;
    }

    /**
     * Parse term (comparison or parenthesized expression)
     */
    private parseTerm(): ASTNode {
        const token = this.tokens[this.current];

        // Handle parentheses
        if (token && token.type === 'PAREN' && token.value === '(') {
            this.current++;
            const expr = this.parseExpression();
            if (this.tokens[this.current]?.value !== ')') {
                throw new Error('Expected closing parenthesis');
            }
            this.current++;
            return expr;
        }

        // Handle comparison
        return this.parseComparison();
    }

    /**
     * Parse comparison (field operator value)
     */
    private parseComparison(): ASTNode {
        const field = this.tokens[this.current];
        if (!field || field.type !== 'FIELD') {
            throw new Error(`Expected field name at position ${field?.position || 0}`);
        }
        this.current++;

        const operator = this.tokens[this.current];
        if (!operator || operator.type !== 'OPERATOR') {
            throw new Error(`Expected operator at position ${operator?.position || 0}`);
        }
        this.current++;

        // Handle IN operator (multiple values)
        if (operator.value.toUpperCase() === 'IN' || operator.value.toUpperCase() === 'NOT IN') {
            if (this.tokens[this.current]?.value !== '(') {
                throw new Error('Expected opening parenthesis after IN');
            }
            this.current++;

            const values: any[] = [];
            while (this.tokens[this.current]?.value !== ')') {
                const value = this.tokens[this.current];
                if (!value || value.type !== 'VALUE') {
                    throw new Error('Expected value in IN clause');
                }
                values.push(value.value);
                this.current++;

                if (this.tokens[this.current]?.value === ',') {
                    this.current++;
                }
            }
            this.current++; // Skip closing paren

            return {
                type: 'in',
                field: field.value,
                operator: operator.value.toUpperCase(),
                values
            };
        }

        // Handle regular comparison
        const value = this.tokens[this.current];
        if (!value || value.type !== 'VALUE') {
            throw new Error(`Expected value at position ${value?.position || 0}`);
        }
        this.current++;

        return {
            type: 'comparison',
            field: field.value,
            operator: operator.value,
            value: value.value
        };
    }

    /**
     * Build SQL query from AST
     */
    private buildSQL(ast: ASTNode, tenantId: string): SQLQuery {
        const params: any[] = [tenantId];
        let paramIndex = 2;

        const buildWhere = (node: ASTNode): string => {
            if (node.type === 'logical') {
                const left = buildWhere(node.left!);
                const right = buildWhere(node.right!);
                return `(${left} ${node.operator} ${right})`;
            }

            if (node.type === 'in') {
                const field = this.mapField(node.field!);
                const placeholders = node.values!.map((val) => {
                    params.push(val);
                    return `$${paramIndex++}`;
                }).join(', ');

                if (node.operator === 'NOT IN') {
                    return `${field} NOT IN (${placeholders})`;
                }
                return `${field} IN (${placeholders})`;
            }

            if (node.type === 'comparison') {
                const field = this.mapField(node.field!);
                const operator = this.mapOperator(node.operator!);

                // Handle functions
                if (typeof node.value === 'string' && node.value.match(/^(?:currentUser|now|startOfDay|endOfDay)\s*\(\s*\)$/i)) {
                    const funcName = node.value.toLowerCase().replace(/\s*\(\s*\)/, '');

                    if (funcName === 'currentuser') {
                        params.push('CURRENT_USER');
                        return `${field} ${operator} $${paramIndex++}`;
                    } else if (funcName === 'now') {
                        return `${field} ${operator} NOW()`;
                    } else if (funcName === 'startofday') {
                        return `${field} ${operator} DATE_TRUNC('day', NOW())`;
                    } else if (funcName === 'endofday') {
                        return `${field} ${operator} DATE_TRUNC('day', NOW()) + INTERVAL '1 day'`;
                    }
                }

                // Handle relative dates (-7d, -1w, -30d)
                if (typeof node.value === 'string' && node.value.match(/^-?\d+[dwmy]$/i)) {
                    const interval = this.parseRelativeDate(node.value);
                    return `${field} ${operator} NOW() - INTERVAL '${interval}'`;
                }

                // Regular value
                params.push(node.value);
                return `${field} ${operator} $${paramIndex++}`;
            }

            return '';
        };

        const where = `i.tenant_id = $1 AND i.is_deleted = FALSE AND ${buildWhere(ast)}`;

        // Handle ORDER BY
        let orderBy: string | undefined;
        if (this.current < this.tokens.length) {
            const orderToken = this.tokens[this.current];
            if (orderToken && orderToken.type === 'ORDER' && orderToken.value.toUpperCase() === 'ORDER BY') {
                this.current++;
                const orderField = this.tokens[this.current];
                if (orderField && orderField.type === 'FIELD') {
                    this.current++;
                    const direction = this.tokens[this.current];
                    const dir = direction && direction.value.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
                    orderBy = `${this.mapField(orderField.value)} ${dir}`;
                }
            }
        }

        return { where, params, orderBy };
    }

    /**
     * Parse relative date (-7d, -1w, -30d) to PostgreSQL interval
     */
    private parseRelativeDate(value: string): string {
        const match = value.match(/^(-?\d+)([dwmy])$/i);
        if (!match) return '0 days';

        const amount = Math.abs(parseInt(match[1]));
        const unit = match[2].toLowerCase();

        switch (unit) {
            case 'd': return `${amount} days`;
            case 'w': return `${amount} weeks`;
            case 'm': return `${amount} months`;
            case 'y': return `${amount} years`;
            default: return '0 days';
        }
    }

    /**
     * Map JQL field names to database columns
     */
    private mapField(field: string): string {
        const fieldMap: Record<string, string> = {
            'project': 'i.project_id',
            'status': 's.name',
            'assignee': 'i.assignee_id',
            'reporter': 'i.reporter_id',
            'priority': 'i.priority',
            'type': 'it.name',
            'summary': 'i.summary',
            'description': 'i.description',
            'created': 'i.created_at',
            'updated': 'i.updated_at',
            'resolved': 'i.resolved_at',
            'duedate': 'i.due_date',
            'storypoints': 'i.story_points',
            'sprint': 'i.sprint_id',
            'epic': 'i.epic_id',
            'key': 'i.issue_key',
        };

        return fieldMap[field.toLowerCase()] || `i.${field}`;
    }

    /**
     * Map JQL operators to SQL operators
     */
    private mapOperator(operator: string): string {
        const operatorMap: Record<string, string> = {
            '=': '=',
            '!=': '!=',
            '>': '>',
            '<': '<',
            '>=': '>=',
            '<=': '<=',
            '~': 'ILIKE',
            '!~': 'NOT ILIKE',
            'IS': 'IS',
            'IS NOT': 'IS NOT',
        };

        return operatorMap[operator.toUpperCase()] || operator;
    }
}
