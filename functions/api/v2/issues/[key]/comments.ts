import { PagesFunction } from '@cloudflare/workers-types';
import { query } from '../../../../db';
import { verifyToken } from '../../../../auth-utils';

interface Env {
    DATABASE_URL: string;
    JWT_SECRET: string;
}

export const onRequest: PagesFunction<Env> = async (context) => {
    const { request, env, params } = context;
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
    const issueKey = params.key as string;

    try {
        // GET /api/v2/issues/:key/comments - List comments
        if (method === 'GET') {
            return await handleListComments(env.DATABASE_URL, tenantId, issueKey);
        }

        // POST /api/v2/issues/:key/comments - Add comment
        if (method === 'POST') {
            const body = await request.json();
            return await handleAddComment(env.DATABASE_URL, tenantId, userId, issueKey, body);
        }

        // PATCH /api/v2/issues/:key/comments/:commentId - Update comment
        if (method === 'PATCH') {
            const commentId = params.commentId as string;
            const body = await request.json();
            return await handleUpdateComment(env.DATABASE_URL, tenantId, userId, commentId, body);
        }

        // DELETE /api/v2/issues/:key/comments/:commentId - Delete comment
        if (method === 'DELETE') {
            const commentId = params.commentId as string;
            return await handleDeleteComment(env.DATABASE_URL, tenantId, userId, commentId);
        }

        return new Response(JSON.stringify({ error: 'Method not allowed' }), {
            status: 405,
            headers: { 'Content-Type': 'application/json' }
        });

    } catch (error: any) {
        console.error('Comments API Error:', error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' }
        });
    }
};

async function handleListComments(
    databaseUrl: string,
    tenantId: string,
    issueKey: string
) {
    // Get issue ID
    const issueResult = await query(
        databaseUrl,
        'SELECT id FROM issues WHERE issue_key = $1 AND tenant_id = $2 AND is_deleted = FALSE',
        [issueKey, tenantId]
    );

    if (issueResult.rows.length === 0) {
        return new Response(JSON.stringify({ error: 'Issue not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    const issueId = issueResult.rows[0].id;

    // Get comments with user info
    const result = await query(
        databaseUrl,
        `SELECT 
            c.*,
            u.first_name,
            u.last_name,
            u.email,
            u.avatar_url
         FROM comments c
         JOIN users u ON c.user_id = u.id
         WHERE c.issue_id = $1 
         AND c.tenant_id = $2 
         AND c.is_deleted = FALSE
         ORDER BY c.created_at ASC`,
        [issueId, tenantId]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { comments: result.rows }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleAddComment(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    issueKey: string,
    body: any
) {
    const { content, parentCommentId } = body;

    if (!content || content.trim().length === 0) {
        return new Response(JSON.stringify({ error: 'Content is required' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    // Get issue ID
    const issueResult = await query(
        databaseUrl,
        'SELECT id FROM issues WHERE issue_key = $1 AND tenant_id = $2 AND is_deleted = FALSE',
        [issueKey, tenantId]
    );

    if (issueResult.rows.length === 0) {
        return new Response(JSON.stringify({ error: 'Issue not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    const issueId = issueResult.rows[0].id;

    // Create comment
    const result = await query(
        databaseUrl,
        `INSERT INTO comments (tenant_id, issue_id, user_id, content, parent_comment_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [tenantId, issueId, userId, content, parentCommentId || null]
    );

    // Get comment with user info
    const commentResult = await query(
        databaseUrl,
        `SELECT 
            c.*,
            u.first_name,
            u.last_name,
            u.email,
            u.avatar_url
         FROM comments c
         JOIN users u ON c.user_id = u.id
         WHERE c.id = $1`,
        [result.rows[0].id]
    );

    return new Response(JSON.stringify({
        success: true,
        data: { comment: commentResult.rows[0] }
    }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleUpdateComment(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    commentId: string,
    body: any
) {
    const { content } = body;

    if (!content || content.trim().length === 0) {
        return new Response(JSON.stringify({ error: 'Content is required' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    // Update comment (only if user is the author)
    const result = await query(
        databaseUrl,
        `UPDATE comments 
         SET content = $1, updated_at = NOW()
         WHERE id = $2 
         AND tenant_id = $3 
         AND user_id = $4
         AND is_deleted = FALSE
         RETURNING *`,
        [content, commentId, tenantId, userId]
    );

    if (result.rows.length === 0) {
        return new Response(JSON.stringify({ error: 'Comment not found or unauthorized' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    return new Response(JSON.stringify({
        success: true,
        data: { comment: result.rows[0] }
    }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
    });
}

async function handleDeleteComment(
    databaseUrl: string,
    tenantId: string,
    userId: string,
    commentId: string
) {
    // Soft delete comment (only if user is the author)
    const result = await query(
        databaseUrl,
        `UPDATE comments 
         SET is_deleted = TRUE, updated_at = NOW()
         WHERE id = $1 
         AND tenant_id = $2 
         AND user_id = $3
         AND is_deleted = FALSE
         RETURNING id`,
        [commentId, tenantId, userId]
    );

    if (result.rows.length === 0) {
        return new Response(JSON.stringify({ error: 'Comment not found or unauthorized' }), {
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
