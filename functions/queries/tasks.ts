import { query } from '../db';

export interface Task {
    id: string;
    tenant_id: string;
    project_id: string;
    title: string;
    description: string;
    status: 'TODO' | 'IN_PROGRESS' | 'DONE' | 'BLOCKED';
    priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
    assigned_to: string;
    created_by: string;
    created_at: string;
}

export async function createTask(
    databaseUrl: string,
    task: {
        tenantId: string;
        projectId: string;
        title: string;
        description?: string;
        status?: string;
        priority?: string;
        assignedTo?: string;
        createdBy: string;
    }
): Promise<Task> {
    const result = await query<Task>(
        databaseUrl,
        `INSERT INTO tasks (tenant_id, project_id, title, description, status, priority, assigned_to, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
            task.tenantId,
            task.projectId,
            task.title,
            task.description || null,
            task.status || 'TODO',
            task.priority || 'MEDIUM',
            task.assignedTo || null,
            task.createdBy
        ]
    );
    return result.rows[0];
}

export async function getTasksByProject(
    databaseUrl: string,
    projectId: string
): Promise<Task[]> {
    const result = await query<Task>(
        databaseUrl,
        `SELECT t.*, u.first_name as assignee_name, u.last_name as assignee_last_name
         FROM tasks t
         LEFT JOIN users u ON t.assigned_to = u.id
         WHERE t.project_id = $1 AND t.is_deleted = FALSE
         ORDER BY t.created_at DESC`,
        [projectId]
    );
    return result.rows;
}

export async function updateTask(
    databaseUrl: string,
    task: {
        taskId: string;
        tenantId: string;
        status?: string;
        priority?: string;
        assignedTo?: string;
        description?: string;
        title?: string;
    }
): Promise<Task | null> {
    const updates: string[] = [];
    const values: any[] = [task.taskId, task.tenantId];
    let paramIndex = 3;

    if (task.status !== undefined) {
        updates.push(`status = $${paramIndex++}`);
        values.push(task.status);
    }
    if (task.priority !== undefined) {
        updates.push(`priority = $${paramIndex++}`);
        values.push(task.priority);
    }
    if (task.assignedTo !== undefined) {
        updates.push(`assigned_to = $${paramIndex++}`);
        values.push(task.assignedTo);
    }
    if (task.description !== undefined) {
        updates.push(`description = $${paramIndex++}`);
        values.push(task.description);
    }
    if (task.title !== undefined) {
        updates.push(`title = $${paramIndex++}`);
        values.push(task.title);
    }

    if (updates.length === 0) {
        return null;
    }

    const result = await query<Task>(
        databaseUrl,
        `UPDATE tasks 
         SET ${updates.join(', ')}, updated_at = NOW()
         WHERE id = $1 AND tenant_id = $2 AND is_deleted = FALSE
         RETURNING *`,
        values
    );

    return result.rows[0] || null;
}
