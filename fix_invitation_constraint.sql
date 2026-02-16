-- Quick fix: Drop old constraint and create partial unique index
-- Run this directly in your database

BEGIN;

-- Drop the old constraint (if it exists)
ALTER TABLE user_invitations DROP CONSTRAINT IF EXISTS invitations_unique_email_tenant;

-- Drop the index if it exists (in case it was created as an index)
DROP INDEX IF EXISTS invitations_unique_email_tenant;

-- Create partial unique index (only for non-deleted records)
CREATE UNIQUE INDEX invitations_unique_email_tenant 
ON user_invitations(tenant_id, email) 
WHERE is_deleted = FALSE;

COMMIT;

-- Verify the fix
SELECT 
    indexname, 
    indexdef 
FROM pg_indexes 
WHERE tablename = 'user_invitations' 
AND indexname = 'invitations_unique_email_tenant';
