import { PagesFunction } from '@cloudflare/workers-types';
import { query } from '../../db';
import { verifyToken } from '../../auth-utils';
import { JQLParser } from '../../search/JQLParser';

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
        // POST /api/v2/search - Execute JQL query
        if (method === 'POST') {
            const body = await request.json();
            return await handleSearch(env.DATABASE_URL, tenantId, userId, body);
        }

        // GET /api/v2/search/suggestions - Get search suggestions
        if (method === 'GET' && url.pathname.includes('/suggestions')) {
            const query = url.searchParams.get('q') || '';
            return await handleSuggestions(env.DATABASE_URL, tenantId, query);
        }

        return new Response(JSON.stringify({ error: 'Method not allowed' }), {
            status: 405,
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error: any) {
        console.error('Search API Error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
};

async function handleSearch(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    body: any
) {
    const { jql, limit = 50, offset = 0 } = body;

    if (!jql) {
        return new Response(JSON.stringify({ error: 'JQL query is required' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    const startTime = Date.now();

    try {
        // Parse JQL
        const parser = new JQLParser();
        const sqlQuery = parser.parse(jql, tenantId);

        // Replace CURRENT_USER placeholder with actual userId
        const params = sqlQuery.params.map(p => {
            if (p === 'CURRENT_USER') {
                return userId;
            }
            return p;
        });

        // Build full query
        let fullQuery = `
            SELECT 
                i.*,
                it.name as issue_type_name,
                it.icon as issue_type_icon,
                s.name as status_name,
                s.category as status_category,
                s.color as status_color,
                p.name as project_name,
                u_assignee.first_name as assignee_first_name,
                u_assignee.last_name as assignee_last_name,
                u_reporter.first_name as reporter_first_name,
                u_reporter.last_name as reporter_last_name
            FROM issues i
            JOIN issue_types it ON i.issue_type_id = it.id
            JOIN issue_statuses s ON i.status_id = s.id
            JOIN projects p ON i.project_id = p.id
            LEFT JOIN users u_assignee ON i.assignee_id = u_assignee.id
            LEFT JOIN users u_reporter ON i.reporter_id = u_reporter.id
            WHERE ${sqlQuery.where}
        `;

        if (sqlQuery.orderBy) {
            fullQuery += ` ORDER BY ${sqlQuery.orderBy}`;
        } else {
            fullQuery += ` ORDER BY i.created_at DESC`;
        }

        fullQuery += ` LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;

        const result = await query(
            databaseUrl,
            fullQuery,
            [...params, limit, offset]
        );

        const executionTime = Date.now() - startTime;

        // Log search history
        await query(
            databaseUrl,
            `INSERT INTO search_history (tenant_id, user_id, query, result_count, execution_time_ms)
             VALUES ($1, $2, $3, $4, $5)`,
            [tenantId, userId, jql, result.rows.length, executionTime]
        );

        return new Response(JSON.stringify({
            success: true,
            data: {
                issues: result.rows,
                total: result.rows.length,
                executionTime
            }
        }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error: any) {
        return new Response(JSON.stringify({
            success: false,
            error: `JQL Parse Error: ${error.message}`
        }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

async function handleSuggestions(
    databaseUrl: string,
    tenantId: string,
    searchQuery: string
) {
    // Get recent searches
    const historyResult = await query(
        databaseUrl,
        `SELECT DISTINCT query, MAX(created_at) as last_used
         FROM search_history
         WHERE tenant_id = $1 AND query ILIKE $2
         GROUP BY query
         ORDER BY last_used DESC
         LIMIT 5`,
        [tenantId, `%${searchQuery}%`]
    );

    // Get matching issue keys
    const issuesResult = await query(
        databaseUrl,
        `SELECT issue_key, summary
         FROM issues
         WHERE tenant_id = $1 
         AND (issue_key ILIKE $2 OR summary ILIKE $2)
         AND is_deleted = FALSE
         LIMIT 5`,
        [tenantId, `%${searchQuery}%`]
    );

    return new Response(JSON.stringify({
        success: true,
        data: {
            recentSearches: historyResult.rows,
            matchingIssues: issuesResult.rows
        }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}
