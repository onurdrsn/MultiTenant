# Database Migration Instructions

Run this migration to add the `role` column to `user_tenants` table:

```sql
-- Connect to your PostgreSQL database
psql $DATABASE_URL

-- Run migration
\i migrations/004_add_role_column.sql
```

## What Changed

1. **Added `role` VARCHAR column** to `user_tenants` table
   - Default value: `'MEMBER'`
   - Allowed values: `'OWNER'`, `'ADMIN'`, `'MEMBER'`
   - Indexed for performance

2. **Updated existing data**
   - First user in each tenant → `'OWNER'`
   - All other users → `'MEMBER'`

3. **Backend Changes**
   - `register.ts`: Now inserts `role` directly instead of looking up `role_id`
   - `auth.ts`: Query already uses `ut.role` - no changes needed

## Why This Change

- Simpler data model (no JOIN to roles table needed)
- Faster queries (direct column access)
- Default role is MEMBER for all new registrations
- First user becomes OWNER automatically

## Testing

After running migration:

```bash
# Test registration
curl -X POST http://localhost:8788/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "firstName": "Test",
    "lastName": "User",
    "organizationName": "Test Org",
    "organizationSlug": "test-org"
  }'

# Test login
curl -X POST http://localhost:8788/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

Both should work without "column ut.role does not exist" error.
