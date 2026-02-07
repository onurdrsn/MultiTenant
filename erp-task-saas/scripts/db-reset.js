#!/usr/bin/env node

/**
 * Database Reset Script
 * WARNING: Drops all tables and re-runs migrations
 * FOR DEVELOPMENT ONLY
 */

const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

async function resetDatabase() {
    const client = await pool.connect();

    try {
        console.log('========================================');
        console.log('⚠️  DATABASE RESET (DEVELOPMENT ONLY)');
        console.log('========================================');
        console.log('This will DROP all tables and data!');

        if (process.env.NODE_ENV === 'production') {
            console.error('\n✗ ERROR: Cannot run db:reset in production!');
            process.exit(1);
        }

        console.log('\nDropping all tables...');

        await client.query('BEGIN');

        // Drop all tables in reverse order of dependencies
        const dropQueries = [
            'DROP TABLE IF EXISTS activity_logs CASCADE',
            'DROP TABLE IF EXISTS task_comments CASCADE',
            'DROP TABLE IF EXISTS tasks CASCADE',
            'DROP TABLE IF EXISTS projects CASCADE',
            'DROP TABLE IF EXISTS user_tenants CASCADE',
            'DROP TABLE IF EXISTS role_permissions CASCADE',
            'DROP TABLE IF EXISTS permissions CASCADE',
            'DROP TABLE IF EXISTS roles CASCADE',
            'DROP TABLE IF EXISTS users CASCADE',
            'DROP TABLE IF EXISTS tenants CASCADE',
            'DROP TABLE IF EXISTS schema_migrations CASCADE',
            'DROP EXTENSION IF EXISTS pgcrypto CASCADE'
        ];

        for (const query of dropQueries) {
            await client.query(query);
        }

        await client.query('COMMIT');

        console.log('✓ All tables dropped successfully');
        console.log('\nRun "npm run db:migrate" to recreate the schema.');
        console.log('========================================\n');

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('\n✗ Reset failed');
        console.error(error);
        process.exit(1);
    } finally {
        client.release();
        await pool.end();
    }
}

resetDatabase();
