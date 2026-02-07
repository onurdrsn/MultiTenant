/**
 * erp-api/db/pool.ts
 * PostgreSQL connection pool with proper configuration
 * CRITICAL: All queries must include tenant_id filtering
 */

import { Pool, PoolClient, QueryResult } from 'pg';

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 20, // Maximum connections in pool
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

// Log pool errors
pool.on('error', (err) => {
    console.error('Unexpected error on idle client', err);
    process.exit(-1);
});

/**
 * Execute a query with automatic connection management
 */
export async function query<T = any>(
    text: string,
    params?: any[]
): Promise<QueryResult<T>> {
    const start = Date.now();
    try {
        const result = await pool.query<T>(text, params);
        const duration = Date.now() - start;

        // Log slow queries
        if (duration > 1000) {
            console.warn('Slow query detected', {
                text,
                duration,
                rows: result.rowCount,
            });
        }

        return result;
    } catch (error) {
        console.error('Database query error', {
            text,
            params,
            error,
        });
        throw error;
    }
}

/**
 * Get a client for transaction management
 */
export async function getClient(): Promise<PoolClient> {
    return await pool.connect();
}

/**
 * Execute multiple queries in a transaction
 */
export async function transaction<T>(
    callback: (client: PoolClient) => Promise<T>
): Promise<T> {
    const client = await getClient();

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

export { pool };
