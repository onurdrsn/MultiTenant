-- Fix invitation unique constraint to support soft deletes
-- This migration drops the old constraint and creates a partial unique index

-- Drop the old constraint
ALTER TABLE user_invitations DROP CONSTRAINT IF EXISTS invitations_unique_email_tenant;

-- Create partial unique index (only for non-deleted records)
CREATE UNIQUE INDEX IF NOT EXISTS invitations_unique_email_tenant 
ON user_invitations(tenant_id, email) 
WHERE is_deleted = FALSE;

-- Verify
SELECT 
    indexname, 
    indexdef 
FROM pg_indexes 
WHERE tablename = 'user_invitations' 
AND indexname = 'invitations_unique_email_tenant';
