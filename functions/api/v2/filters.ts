import { PagesFunction } from '@cloudflare/workers-types';
import { query } from '../../db';
import { verifyToken } from '../../auth-utils';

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
        // GET /api/v2/filters - List saved filters
        if (method === 'GET' && !url.pathname.match(/\/filters\/[^/]+/)) {
            return await handleListFilters(env.DATABASE_URL, tenantId, userId);
        }

        // POST /api/v2/filters - Create saved filter
        if (method === 'POST') {
            const body = await request.json();
            return await handleCreateFilter(env.DATABASE_URL, tenantId, userId, body);
        }

        // GET /api/v2/filters/:id - Get filter
        if (method === 'GET' && url.pathname.match(/\/filters\/[^/]+$/)) {
            const filterId = url.pathname.split('/').pop()!;
            return await handleGetFilter(env.DATABASE_URL, tenantId, userId, filterId);
        }

        // PATCH /api/v2/filters/:id - Update filter
        if (method === 'PATCH') {
            const filterId = url.pathname.split('/').pop()!;
            const body = await request.json();
            return await handleUpdateFilter(env.DATABASE_URL, tenantId, userId, filterId, body);
        }

        // DELETE /api/v2/filters/:id - Delete filter
        if (method === 'DELETE') {
            const filterId = url.pathname.split('/').pop()!;
            return await handleDeleteFilter(env.DATABASE_URL, tenantId, userId, filterId);
        }

        return new Response(JSON.stringify({ error: 'Not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error: any) {
        console.error('Filters API Error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
};

async function handleListFilters(
    databaseUrl: string,
    tenantId: string,
    userId: string
) {
    const result = await query(
        databaseUrl,
        `SELECT * FROM saved_filters
         WHERE tenant_id = $1 
         AND (user_id = $2 OR is_shared = TRUE)
         AND is_deleted = FALSE
         ORDER BY is_favorite DESC, name ASC`,
        [tenantId, userId]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { filters: result.rows }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleCreateFilter(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    body: any
) {
    const { name, description, jql, isShared, isFavorite } = body;

    if (!name || !jql) {
        return new Response(JSON.stringify({ error: 'Name and JQL are required' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    const result = await query(
        databaseUrl,
        `INSERT INTO saved_filters (
            tenant_id, user_id, name, description, jql, is_shared, is_favorite
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [tenantId, userId, name, description || null, jql, isShared || false, isFavorite || false]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { filter: result.rows[0] }
    }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleGetFilter(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    filterId: string
) {
    const result = await query(
        databaseUrl,
        `SELECT * FROM saved_filters
         WHERE id = $1 
         AND tenant_id = $2
         AND (user_id = $3 OR is_shared = TRUE)
         AND is_deleted = FALSE`,
        [filterId, tenantId, userId]
    );

    if (result.rows.length === 0) {
        return new Response(JSON.stringify({ error: 'Filter not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    return new Response(JSON.stringify({
        success: true,
        data: { filter: result.rows[0] }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleUpdateFilter(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    filterId: string,
    body: any
) {
    const { name, description, jql, isShared, isFavorite } = body;

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (name !== undefined) {
        updates.push(`name = $${paramIndex}`);
        values.push(name);
        paramIndex++;
    }

    if (description !== undefined) {
        updates.push(`description = $${paramIndex}`);
        values.push(description);
        paramIndex++;
    }

    if (jql !== undefined) {
        updates.push(`jql = $${paramIndex}`);
        values.push(jql);
        paramIndex++;
    }

    if (isShared !== undefined) {
        updates.push(`is_shared = $${paramIndex}`);
        values.push(isShared);
        paramIndex++;
    }

    if (isFavorite !== undefined) {
        updates.push(`is_favorite = $${paramIndex}`);
        values.push(isFavorite);
        paramIndex++;
    }

    if (updates.length === 0) {
        return new Response(JSON.stringify({ error: 'No fields to update' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    values.push(filterId, tenantId, userId);

    const result = await query(
        databaseUrl,
        `UPDATE saved_filters 
         SET ${updates.join(', ')}, updated_at = NOW()
         WHERE id = $${paramIndex} 
         AND tenant_id = $${paramIndex + 1}
         AND user_id = $${paramIndex + 2}
         RETURNING *`,
        values
    );

    if (result.rows.length === 0) {
        return new Response(JSON.stringify({ error: 'Filter not found or unauthorized' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    return new Response(JSON.stringify({
        success: true,
        data: { filter: result.rows[0] }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleDeleteFilter(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    filterId: string
) {
    const result = await query(
        databaseUrl,
        `UPDATE saved_filters 
         SET is_deleted = TRUE, updated_at = NOW()
         WHERE id = $1 
         AND tenant_id = $2
         AND user_id = $3
         RETURNING id`,
        [filterId, tenantId, userId]
    );

    if (result.rows.length === 0) {
        return new Response(JSON.stringify({ error: 'Filter not found or unauthorized' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    return new Response(JSON.stringify({
        success: true,
        data: { deleted: true }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}
