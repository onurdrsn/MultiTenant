import { query } from '../../db';

export interface WidgetData {
    type: string;
    data: any;
    metadata?: {
        totalCount?: number;
        executionTime?: number;
    };
}

export class DashboardService {
    constructor(private databaseUrl: string) { }

    /**
     * Get widget data based on widget type and configuration
     */
    async getWidgetData(
        widgetType: string,
        config: any,
        userId: string,
        tenantId: string
    ): Promise<WidgetData> {
        const startTime = Date.now();

        let data: any;
        let totalCount: number | undefined;

        switch (widgetType) {
            case 'ASSIGNED_TO_ME':
                data = await this.getAssignedIssues(userId, tenantId, config);
                break;
            case 'CREATED_BY_ME':
                data = await this.getCreatedIssues(userId, tenantId, config);
                break;
            case 'BURNDOWN':
                data = await this.getBurndownData(config.sprintId, tenantId);
                break;
            case 'ACTIVITY':
                data = await this.getRecentActivity(tenantId, config);
                break;
            case 'FILTER_RESULTS':
                data = await this.getFilterResults(config.filterId, tenantId, userId, config);
                break;
            case 'CREATED_VS_RESOLVED':
                data = await this.getCreatedVsResolved(tenantId, config);
                break;
            case 'SPRINT_HEALTH':
                data = await this.getSprintHealth(config.sprintId, tenantId);
                break;
            case 'ISSUE_STATISTICS':
                data = await this.getIssueStatistics(tenantId, config);
                break;
            case 'RECENT_ISSUES':
                data = await this.getRecentIssues(tenantId, config);
                break;
            default:
                throw new Error(`Unknown widget type: ${widgetType}`);
        }

        const executionTime = Date.now() - startTime;

        return {
            type: widgetType,
            data,
            metadata: {
                totalCount,
                executionTime
            }
        };
    }

    private async getAssignedIssues(userId: string, tenantId: string, config: any) {
        const limit = config.limit || 10;
        const statusFilter = config.statusFilter || [];

        let whereClause = 'WHERE i.tenant_id = $1 AND i.assignee_id = $2 AND i.is_deleted = FALSE';
        const params: any[] = [tenantId, userId];
        let paramIndex = 3;

        if (statusFilter.length > 0) {
            whereClause += ` AND s.name = ANY($${paramIndex})`;
            params.push(statusFilter);
            paramIndex++;
        }

        const result = await query(
            this.databaseUrl,
            `SELECT 
                i.issue_key,
                i.summary,
                i.priority,
                s.name as status,
                s.color as status_color,
                it.name as issue_type,
                p.name as project_name,
                i.created_at
             FROM issues i
             JOIN issue_statuses s ON i.status_id = s.id
             JOIN issue_types it ON i.issue_type_id = it.id
             JOIN projects p ON i.project_id = p.id
             ${whereClause}
             ORDER BY i.updated_at DESC
             LIMIT $${paramIndex}`,
            [...params, limit]
        );

        return result.rows;
    }

    private async getCreatedIssues(userId: string, tenantId: string, config: any) {
        const limit = config.limit || 10;

        const result = await query(
            this.databaseUrl,
            `SELECT 
                i.issue_key,
                i.summary,
                i.priority,
                s.name as status,
                s.color as status_color,
                it.name as issue_type,
                p.name as project_name,
                i.created_at
             FROM issues i
             JOIN issue_statuses s ON i.status_id = s.id
             JOIN issue_types it ON i.issue_type_id = it.id
             JOIN projects p ON i.project_id = p.id
             WHERE i.tenant_id = $1 AND i.reporter_id = $2 AND i.is_deleted = FALSE
             ORDER BY i.created_at DESC
             LIMIT $3`,
            [tenantId, userId, limit]
        );

        return result.rows;
    }

    private async getBurndownData(sprintId: string, tenantId: string) {
        if (!sprintId) {
            throw new Error('sprintId is required for BURNDOWN widget');
        }

        const result = await query(
            this.databaseUrl,
            `SELECT 
                snapshot_date,
                remaining_points,
                ideal_remaining
             FROM sprint_burndown_snapshots
             WHERE sprint_id = $1
             ORDER BY snapshot_date ASC`,
            [sprintId]
        );

        return result.rows;
    }

    private async getRecentActivity(tenantId: string, config: any) {
        const limit = config.limit || 20;
        const types = config.types || ['comment', 'transition', 'created'];

        // Get recent issue history
        const result = await query(
            this.databaseUrl,
            `SELECT 
                ih.id,
                ih.issue_id,
                i.issue_key,
                i.summary,
                ih.field_name,
                ih.old_value,
                ih.new_value,
                ih.created_at,
                u.first_name || ' ' || u.last_name as user_name
             FROM issue_history ih
             JOIN issues i ON ih.issue_id = i.id
             JOIN users u ON ih.created_by = u.id
             WHERE i.tenant_id = $1
             ORDER BY ih.created_at DESC
             LIMIT $2`,
            [tenantId, limit]
        );

        return result.rows;
    }

    private async getFilterResults(filterId: string, tenantId: string, userId: string, config: any) {
        if (!filterId) {
            throw new Error('filterId is required for FILTER_RESULTS widget');
        }

        const limit = config.limit || 10;

        // Get filter
        const filterResult = await query(
            this.databaseUrl,
            'SELECT jql FROM saved_filters WHERE id = $1 AND tenant_id = $2',
            [filterId, tenantId]
        );

        if (filterResult.rows.length === 0) {
            throw new Error('Filter not found');
        }

        // Execute filter (simplified - would use JQL parser in production)
        const result = await query(
            this.databaseUrl,
            `SELECT 
                i.issue_key,
                i.summary,
                i.priority,
                s.name as status,
                it.name as issue_type
             FROM issues i
             JOIN issue_statuses s ON i.status_id = s.id
             JOIN issue_types it ON i.issue_type_id = it.id
             WHERE i.tenant_id = $1 AND i.is_deleted = FALSE
             ORDER BY i.created_at DESC
             LIMIT $2`,
            [tenantId, limit]
        );

        return result.rows;
    }

    private async getCreatedVsResolved(tenantId: string, config: any) {
        const days = config.days || 30;

        const result = await query(
            this.databaseUrl,
            `SELECT 
                DATE(created_at) as date,
                COUNT(*) FILTER (WHERE created_at IS NOT NULL) as created,
                COUNT(*) FILTER (WHERE resolved_at IS NOT NULL) as resolved
             FROM issues
             WHERE tenant_id = $1
             AND created_at >= NOW() - INTERVAL '1 day' * $2
             AND is_deleted = FALSE
             GROUP BY DATE(created_at)
             ORDER BY date ASC`,
            [tenantId, days]
        );

        return result.rows;
    }

    private async getSprintHealth(sprintId: string, tenantId: string) {
        if (!sprintId) {
            throw new Error('sprintId is required for SPRINT_HEALTH widget');
        }

        const result = await query(
            this.databaseUrl,
            `SELECT 
                s.name,
                s.start_date,
                s.end_date,
                s.status,
                COUNT(i.id) as total_issues,
                COUNT(i.id) FILTER (WHERE ist.category = 'DONE') as completed_issues,
                SUM(i.story_points) as total_points,
                SUM(i.story_points) FILTER (WHERE ist.category = 'DONE') as completed_points
             FROM sprints s
             LEFT JOIN issues i ON i.sprint_id = s.id AND i.is_deleted = FALSE
             LEFT JOIN issue_statuses ist ON i.status_id = ist.id
             WHERE s.id = $1
             GROUP BY s.id, s.name, s.start_date, s.end_date, s.status`,
            [sprintId]
        );

        return result.rows[0] || null;
    }

    private async getIssueStatistics(tenantId: string, config: any) {
        const result = await query(
            this.databaseUrl,
            `SELECT 
                COUNT(*) as total_issues,
                COUNT(*) FILTER (WHERE s.category = 'TODO') as todo,
                COUNT(*) FILTER (WHERE s.category = 'IN_PROGRESS') as in_progress,
                COUNT(*) FILTER (WHERE s.category = 'DONE') as done,
                COUNT(*) FILTER (WHERE priority = 'HIGH') as high_priority,
                COUNT(*) FILTER (WHERE priority = 'CRITICAL') as critical
             FROM issues i
             JOIN issue_statuses s ON i.status_id = s.id
             WHERE i.tenant_id = $1 AND i.is_deleted = FALSE`,
            [tenantId]
        );

        return result.rows[0];
    }

    private async getRecentIssues(tenantId: string, config: any) {
        const limit = config.limit || 10;

        const result = await query(
            this.databaseUrl,
            `SELECT 
                i.issue_key,
                i.summary,
                i.priority,
                s.name as status,
                it.name as issue_type,
                i.created_at
             FROM issues i
             JOIN issue_statuses s ON i.status_id = s.id
             JOIN issue_types it ON i.issue_type_id = it.id
             WHERE i.tenant_id = $1 AND i.is_deleted = FALSE
             ORDER BY i.created_at DESC
             LIMIT $2`,
            [tenantId, limit]
        );

        return result.rows;
    }
}
