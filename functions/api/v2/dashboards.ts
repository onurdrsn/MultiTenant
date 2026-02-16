import { PagesFunction } from '@cloudflare/workers-types';
import { query } from '../../db';
import { verifyToken } from '../../auth-utils';
import { DashboardService } from '../../services/DashboardService';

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
        // GET /api/v2/dashboards - List dashboards
        if (method === 'GET' && !url.pathname.includes('/dashboards/')) {
            return await handleListDashboards(env.DATABASE_URL, tenantId, userId);
        }

        // POST /api/v2/dashboards - Create dashboard
        if (method === 'POST' && !url.pathname.includes('/dashboards/')) {
            const body = await request.json();
            return await handleCreateDashboard(env.DATABASE_URL, tenantId, userId, body);
        }

        // GET /api/v2/dashboards/:id - Get dashboard
        if (method === 'GET' && url.pathname.match(/\/dashboards\/[a-f0-9-]+$/) && !url.pathname.includes('/widgets')) {
            const dashboardId = url.pathname.split('/').pop()!;
            return await handleGetDashboard(env.DATABASE_URL, tenantId, userId, dashboardId);
        }

        // PATCH /api/v2/dashboards/:id - Update dashboard
        if (method === 'PATCH' && url.pathname.match(/\/dashboards\/[a-f0-9-]+$/)) {
            const dashboardId = url.pathname.split('/').pop()!;
            const body = await request.json();
            return await handleUpdateDashboard(env.DATABASE_URL, tenantId, userId, dashboardId, body);
        }

        // DELETE /api/v2/dashboards/:id - Delete dashboard
        if (method === 'DELETE' && url.pathname.match(/\/dashboards\/[a-f0-9-]+$/)) {
            const dashboardId = url.pathname.split('/').pop()!;
            return await handleDeleteDashboard(env.DATABASE_URL, tenantId, userId, dashboardId);
        }

        // POST /api/v2/dashboards/:id/widgets - Add widget
        if (method === 'POST' && url.pathname.includes('/widgets')) {
            const dashboardId = url.pathname.split('/')[4];
            const body = await request.json();
            return await handleAddWidget(env.DATABASE_URL, tenantId, userId, dashboardId, body);
        }

        // GET /api/v2/dashboards/:id/widgets/:widgetId/data - Get widget data
        if (method === 'GET' && url.pathname.includes('/widgets/') && url.pathname.endsWith('/data')) {
            const parts = url.pathname.split('/');
            const dashboardId = parts[4];
            const widgetId = parts[6];
            return await handleGetWidgetData(env.DATABASE_URL, tenantId, userId, dashboardId, widgetId);
        }

        // PATCH /api/v2/dashboards/:id/widgets/:widgetId - Update widget
        if (method === 'PATCH' && url.pathname.includes('/widgets/')) {
            const parts = url.pathname.split('/');
            const dashboardId = parts[4];
            const widgetId = parts[6];
            const body = await request.json();
            return await handleUpdateWidget(env.DATABASE_URL, dashboardId, widgetId, body);
        }

        // DELETE /api/v2/dashboards/:id/widgets/:widgetId - Delete widget
        if (method === 'DELETE' && url.pathname.includes('/widgets/')) {
            const parts = url.pathname.split('/');
            const dashboardId = parts[4];
            const widgetId = parts[6];
            return await handleDeleteWidget(env.DATABASE_URL, dashboardId, widgetId);
        }

        return new Response(JSON.stringify({ error: 'Not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error: any) {
        console.error('Dashboards API Error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
};

async function handleListDashboards(
    databaseUrl: string,
    tenantId: string,
    userId: string
) {
    const result = await query(
        databaseUrl,
        'SELECT * FROM get_user_dashboards($1, $2)',
        [userId, tenantId]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { dashboards: result.rows }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleCreateDashboard(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    body: any
) {
    const { name, description, isShared, isDefault, layoutConfig } = body;

    if (!name) {
        throw new Error('name is required');
    }

    const result = await query(
        databaseUrl,
        `INSERT INTO dashboards (tenant_id, owner_id, name, description, is_shared, is_default, layout_config)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
            tenantId,
            userId,
            name,
            description || null,
            isShared || false,
            isDefault || false,
            JSON.stringify(layoutConfig || { columns: 12, rowHeight: 100 })
        ]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { dashboard: result.rows[0] }
    }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleGetDashboard(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    dashboardId: string
) {
    // Check access
    const accessResult = await query(
        databaseUrl,
        'SELECT can_access_dashboard($1, $2) as can_access',
        [dashboardId, userId]
    );

    if (!accessResult.rows[0].can_access) {
        return new Response(JSON.stringify({ error: 'Access denied' }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    // Get dashboard with widgets
    const dashboardResult = await query(
        databaseUrl,
        `SELECT * FROM dashboards WHERE id = $1 AND tenant_id = $2 AND is_deleted = FALSE`,
        [dashboardId, tenantId]
    );

    if (dashboardResult.rows.length === 0) {
        return new Response(JSON.stringify({ error: 'Dashboard not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    const widgetsResult = await query(
        databaseUrl,
        `SELECT * FROM dashboard_widgets 
         WHERE dashboard_id = $1 AND is_visible = TRUE
         ORDER BY display_order, position_y, position_x`,
        [dashboardId]
    );

    return new Response(JSON.stringify({
        success: true,
        data: {
            dashboard: dashboardResult.rows[0],
            widgets: widgetsResult.rows
        }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleUpdateDashboard(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    dashboardId: string,
    body: any
) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    const allowedFields = ['name', 'description', 'is_shared', 'is_default', 'is_favorite', 'layout_config'];

    for (const field of allowedFields) {
        if (body[field] !== undefined) {
            updates.push(`${field} = $${paramIndex}`);
            values.push(field === 'layout_config' ? JSON.stringify(body[field]) : body[field]);
            paramIndex++;
        }
    }

    if (updates.length === 0) {
        throw new Error('No fields to update');
    }

    values.push(dashboardId);
    values.push(tenantId);
    values.push(userId);

    const result = await query(
        databaseUrl,
        `UPDATE dashboards 
         SET ${updates.join(', ')}
         WHERE id = $${paramIndex} AND tenant_id = $${paramIndex + 1} AND owner_id = $${paramIndex + 2} AND is_deleted = FALSE
         RETURNING *`,
        values
    );

    if (result.rows.length === 0) {
        throw new Error('Dashboard not found or access denied');
    }

    return new Response(JSON.stringify({
        success: true,
        data: { dashboard: result.rows[0] }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleDeleteDashboard(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    dashboardId: string
) {
    const result = await query(
        databaseUrl,
        `UPDATE dashboards 
         SET is_deleted = TRUE
         WHERE id = $1 AND tenant_id = $2 AND owner_id = $3 AND is_deleted = FALSE
         RETURNING id`,
        [dashboardId, tenantId, userId]
    );

    if (result.rows.length === 0) {
        throw new Error('Dashboard not found or access denied');
    }

    return new Response(JSON.stringify({
        success: true,
        data: { deleted: true }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleAddWidget(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    dashboardId: string,
    body: any
) {
    const { widgetType, title, config, positionX, positionY, width, height } = body;

    if (!widgetType || !title) {
        throw new Error('widgetType and title are required');
    }

    // Verify dashboard access
    const accessResult = await query(
        databaseUrl,
        'SELECT can_access_dashboard($1, $2) as can_access',
        [dashboardId, userId]
    );

    if (!accessResult.rows[0].can_access) {
        throw new Error('Access denied');
    }

    const result = await query(
        databaseUrl,
        `INSERT INTO dashboard_widgets (
            dashboard_id, widget_type, title, config,
            position_x, position_y, width, height
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
            dashboardId,
            widgetType,
            title,
            JSON.stringify(config || {}),
            positionX || 0,
            positionY || 0,
            width || 4,
            height || 3
        ]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { widget: result.rows[0] }
    }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleGetWidgetData(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    dashboardId: string,
    widgetId: string
) {
    // Get widget
    const widgetResult = await query(
        databaseUrl,
        'SELECT * FROM dashboard_widgets WHERE id = $1 AND dashboard_id = $2',
        [widgetId, dashboardId]
    );

    if (widgetResult.rows.length === 0) {
        throw new Error('Widget not found');
    }

    const widget = widgetResult.rows[0];

    // Get widget data using DashboardService
    const service = new DashboardService(databaseUrl);
    const widgetData = await service.getWidgetData(
        widget.widget_type,
        widget.config,
        userId,
        tenantId
    );

    return new Response(JSON.stringify({
        success: true,
        data: widgetData
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleUpdateWidget(
    databaseUrl: string,
    dashboardId: string,
    widgetId: string,
    body: any
) {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    const allowedFields = ['title', 'config', 'position_x', 'position_y', 'width', 'height', 'is_visible'];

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

    values.push(widgetId);
    values.push(dashboardId);

    const result = await query(
        databaseUrl,
        `UPDATE dashboard_widgets 
         SET ${updates.join(', ')}
         WHERE id = $${paramIndex} AND dashboard_id = $${paramIndex + 1}
         RETURNING *`,
        values
    );

    if (result.rows.length === 0) {
        throw new Error('Widget not found');
    }

    return new Response(JSON.stringify({
        success: true,
        data: { widget: result.rows[0] }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleDeleteWidget(
    databaseUrl: string,
    dashboardId: string,
    widgetId: string
) {
    const result = await query(
        databaseUrl,
        'DELETE FROM dashboard_widgets WHERE id = $1 AND dashboard_id = $2 RETURNING id',
        [widgetId, dashboardId]
    );

    if (result.rows.length === 0) {
        throw new Error('Widget not found');
    }

    return new Response(JSON.stringify({
        success: true,
        data: { deleted: true }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}
