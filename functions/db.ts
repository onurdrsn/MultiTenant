/**
 * Cloudflare Workers Database Connection
 * Uses @neondatabase/serverless for HTTP-based PostgreSQL
 */

import { Pool, neonConfig } from '@neondatabase/serverless';
import type { PoolClient, QueryResult, QueryResultRow } from '@neondatabase/serverless';
import ws from 'ws';

// Enable WebSocket for local development
if (typeof WebSocket === 'undefined') {
    neonConfig.webSocketConstructor = ws;
}

// Connection pool cache
const pools = new Map<string, Pool>();

/**
 * Get or create a connection pool for the given database URL
 */
function getPool(databaseUrl: string): Pool {
    if (!pools.has(databaseUrl)) {
        pools.set(databaseUrl, new Pool({ connectionString: databaseUrl }));
    }
    return pools.get(databaseUrl)!;
}

/**
 * Execute a query
 */
export async function query<T extends QueryResultRow = any>(
    databaseUrl: string,
    text: string,
    params?: any[]
): Promise<QueryResult<T>> {
    const poolInstance = getPool(databaseUrl);
    const start = Date.now();

    try {
        const result = await poolInstance.query<T>(text, params);
        const duration = Date.now() - start;
        console.log('Executed query', { text, duration, rows: result.rowCount });
        return result;
    } catch (error) {
        console.error('Query error:', error);
        throw error;
    }
}

/**
 * Execute a transaction
 */
export async function transaction<T>(
    databaseUrl: string,
    callback: (client: PoolClient) => Promise<T>
): Promise<T> {
    const poolInstance = getPool(databaseUrl);
    const client = await poolInstance.connect();

    try {
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

/**
 * Close all connection pools (for cleanup)
 */
export async function closeAll(): Promise<void> {
    for (const pool of pools.values()) {
        await pool.end();
    }
    pools.clear();
}
