import { PagesFunction } from '@cloudflare/workers-types';
import { query } from '../../db';
import { verifyToken } from '../../auth-utils';
import { CustomFieldValidator } from '../../domain/customfields/CustomFieldValidator';

interface Env {
    DATABASE_URL: string;
    JWT_SECRET: string;
}

export const onRequest: PagesFunction<Env> = async (context) => {
    const { request, env } = context;
    const url = new URL(request.url);
    const method = request.method;

    // Extract tenant and user from JWT
    const token = request.headers.get('Authorization')?.replace('Bearer ', '');
    if (!token) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    const user = await verifyToken(token, env.JWT_SECRET);
    if (!user) {
        return new Response(JSON.stringify({ error: 'Invalid token' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    const tenantId = user.tenantId;
    const userId = user.userId;

    try {
        // GET /api/v2/custom-fields - List custom fields
        if (method === 'GET' && !url.pathname.includes('/custom-fields/')) {
            return await handleListCustomFields(env.DATABASE_URL, tenantId, url.searchParams);
        }

        // POST /api/v2/custom-fields - Create custom field
        if (method === 'POST') {
            const body = await request.json();
            return await handleCreateCustomField(env.DATABASE_URL, tenantId, userId, body);
        }

        // GET /api/v2/custom-fields/:id - Get custom field
        if (method === 'GET' && url.pathname.match(/\/custom-fields\/[a-f0-9-]+$/)) {
            const fieldId = url.pathname.split('/').pop()!;
            return await handleGetCustomField(env.DATABASE_URL, tenantId, fieldId);
        }

        // PATCH /api/v2/custom-fields/:id - Update custom field
        if (method === 'PATCH' && url.pathname.match(/\/custom-fields\/[a-f0-9-]+$/)) {
            const fieldId = url.pathname.split('/').pop()!;
            const body = await request.json();
            return await handleUpdateCustomField(env.DATABASE_URL, tenantId, userId, fieldId, body);
        }

        // DELETE /api/v2/custom-fields/:id - Delete custom field
        if (method === 'DELETE' && url.pathname.match(/\/custom-fields\/[a-f0-9-]+$/)) {
            const fieldId = url.pathname.split('/').pop()!;
            return await handleDeleteCustomField(env.DATABASE_URL, tenantId, fieldId);
        }

        return new Response(JSON.stringify({ error: 'Not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error: any) {
        console.error('Custom Fields API Error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
};

async function handleListCustomFields(
    databaseUrl: string,
    tenantId: string,
    params: URLSearchParams
) {
    const projectId = params.get('projectId');
    const issueTypeId = params.get('issueTypeId');
    const searchable = params.get('searchable');

    let whereClause = 'WHERE cf.tenant_id = $1 AND cf.is_deleted = FALSE';
    const queryParams: any[] = [tenantId];
    let paramIndex = 2;

    if (projectId) {
        whereClause += ` AND (cf.project_id = $${paramIndex} OR cf.project_id IS NULL)`;
        queryParams.push(projectId);
        paramIndex++;
    }

    if (issueTypeId) {
        whereClause += ` AND (cf.issue_type_id = $${paramIndex} OR cf.issue_type_id IS NULL)`;
        queryParams.push(issueTypeId);
        paramIndex++;
    }

    if (searchable === 'true') {
        whereClause += ' AND cf.is_searchable = TRUE';
    }

    const result = await query(
        databaseUrl,
        `SELECT 
            cf.*,
            p.name as project_name,
            it.name as issue_type_name,
            u.first_name || ' ' || u.last_name as created_by_name
         FROM custom_fields cf
         LEFT JOIN projects p ON cf.project_id = p.id
         LEFT JOIN issue_types it ON cf.issue_type_id = it.id
         LEFT JOIN users u ON cf.created_by = u.id
         ${whereClause}
         ORDER BY cf.display_order, cf.name`,
        queryParams
    );

    return new Response(JSON.stringify({
        success: true,
        data: { customFields: result.rows }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleCreateCustomField(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    body: any
) {
    const { name, description, fieldKey, fieldType, config, isRequired, projectId, issueTypeId, displayOrder, isSearchable } = body;

    // Validate required fields
    if (!name || !fieldKey || !fieldType) {
        throw new Error('name, fieldKey, and fieldType are required');
    }

    // Validate field type
    const validTypes = ['TEXT', 'NUMBER', 'DATE', 'DATETIME', 'SELECT', 'MULTI_SELECT', 'USER_PICKER', 'CHECKBOX', 'URL', 'EMAIL'];
    if (!validTypes.includes(fieldType)) {
        throw new Error(`Invalid field type. Must be one of: ${validTypes.join(', ')}`);
    }

    // Create custom field
    const result = await query(
        databaseUrl,
        `INSERT INTO custom_fields (
            tenant_id, name, description, field_key, field_type,
            config, is_required, project_id, issue_type_id,
            display_order, is_searchable, created_by
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING *`,
        [
            tenantId, name, description || null, fieldKey, fieldType,
            JSON.stringify(config || {}), isRequired || false, projectId || null, issueTypeId || null,
            displayOrder || 0, isSearchable !== false, userId
        ]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { customField: result.rows[0] }
    }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleGetCustomField(
    databaseUrl: string,
    tenantId: string,
    fieldId: string
) {
    const result = await query(
        databaseUrl,
        `SELECT 
            cf.*,
            p.name as project_name,
            it.name as issue_type_name
         FROM custom_fields cf
         LEFT JOIN projects p ON cf.project_id = p.id
         LEFT JOIN issue_types it ON cf.issue_type_id = it.id
         WHERE cf.id = $1 AND cf.tenant_id = $2 AND cf.is_deleted = FALSE`,
        [fieldId, tenantId]
    );

    if (result.rows.length === 0) {
        return new Response(JSON.stringify({ error: 'Custom field not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    return new Response(JSON.stringify({
        success: true,
        data: { customField: result.rows[0] }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleUpdateCustomField(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    fieldId: string,
    body: any
) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    const allowedFields = ['name', 'description', 'config', 'is_required', 'display_order', 'is_searchable', 'is_visible'];

    for (const field of allowedFields) {
        if (body[field] !== undefined) {
            updates.push(`${field} = $${paramIndex}`);
            values.push(field === 'config' ? JSON.stringify(body[field]) : body[field]);
            paramIndex++;
        }
    }

    if (updates.length === 0) {
        throw new Error('No fields to update');
    }

    updates.push(`updated_by = $${paramIndex}`);
    values.push(userId);
    paramIndex++;

    values.push(fieldId);
    values.push(tenantId);

    const result = await query(
        databaseUrl,
        `UPDATE custom_fields 
         SET ${updates.join(', ')}
         WHERE id = $${paramIndex} AND tenant_id = $${paramIndex + 1} AND is_deleted = FALSE
         RETURNING *`,
        values
    );

    if (result.rows.length === 0) {
        throw new Error('Custom field not found');
    }

    return new Response(JSON.stringify({
        success: true,
        data: { customField: result.rows[0] }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleDeleteCustomField(
    databaseUrl: string,
    tenantId: string,
    fieldId: string
) {
    const result = await query(
        databaseUrl,
        `UPDATE custom_fields 
         SET is_deleted = TRUE
         WHERE id = $1 AND tenant_id = $2 AND is_deleted = FALSE
         RETURNING id`,
        [fieldId, tenantId]
    );

    if (result.rows.length === 0) {
        throw new Error('Custom field not found');
    }

    return new Response(JSON.stringify({
        success: true,
        data: { deleted: true }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}
