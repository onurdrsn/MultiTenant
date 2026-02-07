-- Migration 004: Add role column to user_tenants
-- Simplify role management by adding direct role string to user_tenants

-- Add role column as VARCHAR (OWNER, ADMIN, MEMBER)
ALTER TABLE user_tenants 
ADD COLUMN role VARCHAR(50) NOT NULL DEFAULT 'MEMBER';

-- Update existing rows (set OWNER for first user in each tenant, others MEMBER)
WITH first_users AS (
    SELECT DISTINCT ON (tenant_id) 
        id, tenant_id
    FROM user_tenants 
    ORDER BY tenant_id, created_at ASC
)
UPDATE user_tenants ut
SET role = CASE 
    WHEN ut.id IN (SELECT id FROM first_users) THEN 'OWNER'
    ELSE 'MEMBER'
END;

-- Add constraint to ensure valid roles
ALTER TABLE user_tenants
ADD CONSTRAINT user_tenants_role_check 
CHECK (role IN ('OWNER', 'ADMIN', 'MEMBER'));

-- Index for role-based queries
CREATE INDEX idx_user_tenants_role ON user_tenants(role);

-- Track migration
INSERT INTO schema_migrations (migration_name) 
VALUES ('004_add_role_column.sql');
