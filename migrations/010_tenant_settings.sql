-- Migration 010: Tenant Settings
-- Organization-level settings (maintenance mode, member management, notifications)

-- ============================================================================
-- TENANT SETTINGS TABLE
-- ============================================================================

CREATE TABLE tenant_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
    
    -- Organization settings
    maintenance_mode BOOLEAN DEFAULT FALSE,
    allow_new_members BOOLEAN DEFAULT TRUE,
    email_notifications BOOLEAN DEFAULT TRUE,
    
    -- Audit fields
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX idx_tenant_settings_tenant 
  ON tenant_settings(tenant_id);

-- ============================================================================
-- TRIGGER: Auto-update updated_at
-- ============================================================================

CREATE OR REPLACE FUNCTION update_tenant_settings_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_tenant_settings_updated
    BEFORE UPDATE ON tenant_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_tenant_settings_timestamp();

-- ============================================================================
-- DEFAULT SETTINGS FOR EXISTING TENANTS
-- ============================================================================

-- Create default settings for all existing tenants
INSERT INTO tenant_settings (tenant_id, maintenance_mode, allow_new_members, email_notifications)
SELECT id, FALSE, TRUE, TRUE
FROM tenants
WHERE id NOT IN (SELECT tenant_id FROM tenant_settings);

-- ============================================================================
-- MIGRATION TRACKING
-- ============================================================================

INSERT INTO schema_migrations (migration_name) 
VALUES ('010_tenant_settings.sql')
ON CONFLICT (migration_name) DO NOTHING;

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE tenant_settings IS 
  'Organization-level settings controlled by OWNER/ADMIN roles';

COMMENT ON COLUMN tenant_settings.maintenance_mode IS 
  'When enabled, only OWNER users can access the system';

COMMENT ON COLUMN tenant_settings.allow_new_members IS 
  'Controls whether new members can join via invitations';
