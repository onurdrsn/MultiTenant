import { query } from '../db';

export interface Project {
    id: string;
    tenant_id: string;
    name: string;
    description: string;
    created_by: string;
    created_at: string;
}

export async function createProject(
    databaseUrl: string,
    project: {
        tenantId: string;
        name: string;
        description?: string;
        createdBy: string;
    }
): Promise<Project> {
    const result = await query<Project>(
        databaseUrl,
        `INSERT INTO projects (tenant_id, name, description, created_by)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [project.tenantId, project.name, project.description || null, project.createdBy]
    );
    return result.rows[0];
}

export async function getProjectsByTenant(
    databaseUrl: string,
    tenantId: string
): Promise<Project[]> {
    const result = await query<Project>(
        databaseUrl,
        `SELECT * FROM projects 
         WHERE tenant_id = $1 AND is_deleted = FALSE
         ORDER BY created_at DESC`,
        [tenantId]
    );
    return result.rows;
}

export async function findProjectByName(
    databaseUrl: string,
    tenantId: string,
    name: string
): Promise<Project | null> {
    const result = await query<Project>(
        databaseUrl,
        'SELECT * FROM projects WHERE tenant_id = $1 AND name = $2 AND is_deleted = FALSE',
        [tenantId, name]
    );
    return result.rows[0] || null;
}
