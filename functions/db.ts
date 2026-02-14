/**
 * Cloudflare Workers Database Connection
 */
import { Pool, neonConfig, neon } from '@neondatabase/serverless';
import type { PoolClient, QueryResult, QueryResultRow } from '@neondatabase/serverless';
import ws from 'ws';

// Enable WebSocket for local development
if (typeof WebSocket === 'undefined') {
    neonConfig.webSocketConstructor = ws;
}



/**
 * Execute a query using the lightweight HTTP driver
 * This is faster for single queries in serverless environments
 */
export async function query<T extends QueryResultRow = any>(
    databaseUrl: string,
    text: string,
    params?: any[]
): Promise<QueryResult<T>> {
    const start = Date.now();
    const sql = neon(databaseUrl);

    try {
        // neon() returns a function that executes the query and returns rows directly
        // It does not return a full QueryResult object with rowCount etc. by default
        // But we can wrap it to match our existing interface

        // Execute query
        // Execute query
        // The neon() function returns a tagged template literal function.
        // For dynamic parameterized queries with $1, $2 syntax, newer versions require explicit handling.
        // We try to call it as a function first, but if that fails (as per the error), we might need another approach.
        // However, the error message explicitly suggested: sql(text, params) might be deprecated in favor of tagged template or sql.query().
        // Let's try to use the suggestion from the error message.
        // @ts-ignore - sql.query might not be in the type definition yet
        const rows = await (sql as any).query(text, params || []) as T[];

        const duration = Date.now() - start;
        console.log('Executed query (HTTP)', { text, duration, rows: rows.length });

        // Return a mock QueryResult to maintain compatibility
        return {
            rows,
            rowCount: rows.length,
            command: 'SELECT', // Approximation
            oid: 0,
            fields: []
        };
    } catch (error: any) {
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
    const pool = new Pool({ connectionString: databaseUrl });
    let client: PoolClient | null = null;

    try {
        client = await pool.connect();
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        if (client) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('Rollback failed:', rollbackError);
            }
        }
        throw error;
    } finally {
        if (client) {
            client.release();
        }
        await pool.end();
    }
}

