import { successResponse, errorResponse, extractToken, verifyToken } from '../auth-utils';
import { createProject, getProjectsByTenant, findProjectByName } from '../queries/projects';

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

        const { name, description } = await request.json() as { name: string; description?: string };

        if (!name) {
            return errorResponse('Project name is required', 400);
        }

        // Check for duplicate name
        const existingProject = await findProjectByName(env.DATABASE_URL, user.tenantId, name);
        if (existingProject) {
            return errorResponse('A project with this name already exists', 409);
        }

        const project = await createProject(env.DATABASE_URL, {
            tenantId: user.tenantId,
            name,
            description,
            createdBy: user.userId
        });

        return successResponse({ project });

    } catch (error: any) {
        console.error('Projects API Error:', error);
        // Return 500 for internal errors to distinguish from 400
        return errorResponse(error.message || 'Internal server error', 500);
    }
};

export const onRequestGet: PagesFunction<{ DATABASE_URL: string; JWT_SECRET: string }> = async (context) => {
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

        const projects = await getProjectsByTenant(env.DATABASE_URL, user.tenantId);

        return successResponse({ projects });

    } catch (error: any) {
        console.error('Projects API Error (GET):', error);
        return errorResponse(error.message || 'Internal server error', 500);
    }
};
