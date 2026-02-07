#!/usr/bin/env node

/**
 * Database Migration Runner
 * Executes SQL migration files in order
 * Tracks executed migrations in schema_migrations table
 */

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const MIGRATIONS_DIR = path.join(__dirname, '../migrations');

async function getMigrations() {
  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith('.sql'))
    .sort();
  
  return files;
}

async function getExecutedMigrations(client) {
  try {
    const result = await client.query(
      'SELECT migration_name FROM schema_migrations ORDER BY id'
    );
    return result.rows.map(row => row.migration_name);
  } catch (error) {
    // Table doesn't exist yet, return empty array
    if (error.code === '42P01') {
      return [];
    }
    throw error;
  }
}

async function executeMigration(client, filename) {
  const filepath = path.join(MIGRATIONS_DIR, filename);
  const sql = fs.readFileSync(filepath, 'utf8');
  
  console.log(`\n▶ Executing: ${filename}`);
  
  try {
    await client.query('BEGIN');
    
    // Execute the migration SQL
    await client.query(sql);
    
    await client.query('COMMIT');
    
    console.log(`✓ Success: ${filename}`);
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(`✗ Failed: ${filename}`);
    console.error(`  Error: ${error.message}`);
    throw error;
  }
}

async function runMigrations() {
  const client = await pool.connect();
  
  try {
    console.log('========================================');
    console.log('Database Migration Runner');
    console.log('========================================');
    console.log(`Database: ${process.env.DATABASE_URL?.split('@')[1] || 'unknown'}`);
    
    const availableMigrations = await getMigrations();
    const executedMigrations = await getExecutedMigrations(client);
    
    const pendingMigrations = availableMigrations.filter(
      m => !executedMigrations.includes(m)
    );
    
    if (pendingMigrations.length === 0) {
      console.log('\n✓ No pending migrations. Database is up to date.');
      return;
    }
    
    console.log(`\nFound ${pendingMigrations.length} pending migration(s):`);
    pendingMigrations.forEach(m => console.log(`  - ${m}`));
    
    for (const migration of pendingMigrations) {
      await executeMigration(client, migration);
    }
    
    console.log('\n========================================');
    console.log('✓ All migrations completed successfully');
    console.log('========================================\n');
    
  } catch (error) {
    console.error('\n========================================');
    console.error('✗ Migration failed');
    console.error('========================================');
    console.error(error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

// Run migrations
runMigrations();
