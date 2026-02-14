import { successResponse, errorResponse, extractToken, verifyToken } from '../auth-utils';
import { createTask, getTasksByProject, updateTask } from '../queries/tasks';
import { getProjectsByTenant } from '../queries/projects';
import { createNotification } from '../queries/notifications';
import { query } from '../db';

export const onRequestPost: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string }> = async (context) => {
    try {
        const { request, env } = context;
        const token = extractToken(request);

        if (!token) {
            return errorResponse('Unauthorized', 401);
        }

        const user = await verifyToken(token, env.JWT_SECRET);
        if (!user) {
            return errorResponse('Invalid token', 401);
        }

        const { projectId, title, description, status, priority, assignedTo } = await request.json() as any;

        if (!projectId || !title) {
            return errorResponse('Project ID and Title are required', 400);
        }

        // Verify project belongs to tenant (security check)
        const projects = await getProjectsByTenant(env.DATABASE_URL, user.tenantId);
        const projectExists = projects.find(p => p.id === projectId);

        if (!projectExists) {
            return errorResponse('Project not found or access denied', 404);
        }

        const task = await createTask(env.DATABASE_URL, {
            tenantId: user.tenantId,
            projectId,
            title,
            description,
            status,
            priority,
            assignedTo,
            createdBy: user.userId
        });

        // Create notification if task is assigned to someone
        if (assignedTo && assignedTo !== user.userId) {
            // Get assigner name
            const assignerResult = await query(
                env.DATABASE_URL,
                'SELECT first_name, last_name FROM users WHERE id = $1',
                [user.userId]
            );
            const assigner = assignerResult.rows[0];
            const assignerName = `${assigner.first_name} ${assigner.last_name}`;

            await createNotification(env.DATABASE_URL, {
                tenantId: user.tenantId,
                userId: assignedTo,
                type: 'TASK_ASSIGNED',
                title: 'New Task Assigned',
                message: `${assignerName} assigned you a task: "${title}"`,
                entityType: 'TASK',
                entityId: task.id,
                actionUrl: `/tasks/${task.id}`
            });
        }

        console.log('Task created successfully:', task);
        return successResponse({ task });

    } catch (error: any) {
        console.error('Task creation error:', error);
        console.error('Error details:', {
            message: error.message,
            stack: error.stack,
            code: error.code
        });
        return errorResponse(error.message || 'Internal server error', 500);
    }
};

export const onRequestPatch: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string }> = async (context) => {
    try {
        const { request, env } = context;
        const token = extractToken(request);

        if (!token) {
            return errorResponse('Unauthorized', 401);
        }

        const user = await verifyToken(token, env.JWT_SECRET);
        if (!user) {
            return errorResponse('Invalid token', 401);
        }

        const { taskId, status, priority, assignedTo, description, title } = await request.json() as any;

        console.log('PATCH request body:', { taskId, status, priority, assignedTo, description, title });

        if (!taskId) {
            return errorResponse('Task ID is required', 400);
        }

        // Get old task data to check if assignee changed
        const oldTaskResult = await query(
            env.DATABASE_URL,
            'SELECT assigned_to, title FROM tasks WHERE id = $1 AND tenant_id = $2',
            [taskId, user.tenantId]
        );
        const oldTask = oldTaskResult.rows[0];

        const task = await updateTask(env.DATABASE_URL, {
            taskId,
            tenantId: user.tenantId,
            status,
            priority,
            assignedTo,
            description,
            title
        });

        if (!task) {
            return errorResponse('Task not found or access denied', 404);
        }

        // Create notification if task was reassigned to a different user
        if (assignedTo && assignedTo !== oldTask.assigned_to && assignedTo !== user.userId) {
            // Get assigner name
            const assignerResult = await query(
                env.DATABASE_URL,
                'SELECT first_name, last_name FROM users WHERE id = $1',
                [user.userId]
            );
            const assigner = assignerResult.rows[0];
            const assignerName = `${assigner.first_name} ${assigner.last_name}`;

            await createNotification(env.DATABASE_URL, {
                tenantId: user.tenantId,
                userId: assignedTo,
                type: 'TASK_ASSIGNED',
                title: 'Task Reassigned',
                message: `${assignerName} assigned you a task: "${title || oldTask.title}"`,
                entityType: 'TASK',
                entityId: taskId,
                actionUrl: `/tasks/${taskId}`
            });
        }

        return successResponse({ task });

    } catch (error: any) {
        console.error('PATCH task error:', error);
        return errorResponse(error.message || 'Internal server error', 500);
    }
};

export const onRequestGet: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string }> = async (context) => {
    // Parsing query params to get projectId
    const url = new URL(context.request.url);
    const projectId = url.searchParams.get('projectId');

    if (!projectId) {
        return errorResponse('Project ID is required', 400);
    }

    try {
        const { request, env } = context;
        const token = extractToken(request);

        if (!token) {
            return errorResponse('Unauthorized', 401);
        }

        const user = await verifyToken(token, env.JWT_SECRET);
        if (!user) {
            return errorResponse('Invalid token', 401);
        }

        // Verify project belongs to tenant
        const projects = await getProjectsByTenant(env.DATABASE_URL, user.tenantId);
        const projectExists = projects.find(p => p.id === projectId);

        if (!projectExists) {
            return errorResponse('Project not found or access denied', 404);
        }

        const tasks = await getTasksByProject(env.DATABASE_URL, projectId);

        return successResponse({ tasks });

    } catch (error: any) {
        return errorResponse(error.message || 'Internal server error');
    }
};
