-- ============================================================================
-- Migration 020: Custom Fields System
-- Description: Flexible custom fields with JSONB storage for enterprise use
-- ============================================================================

-- Custom field definitions
CREATE TABLE IF NOT EXISTS custom_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    
    -- Field metadata
    name VARCHAR(100) NOT NULL,
    description TEXT,
    field_key VARCHAR(50) NOT NULL, -- Unique identifier for API usage
    field_type VARCHAR(50) NOT NULL, -- TEXT, NUMBER, DATE, DATETIME, SELECT, MULTI_SELECT, USER_PICKER, CHECKBOX
    
    -- Configuration (JSONB for flexibility)
    -- Examples:
    -- TEXT: { "maxLength": 255, "defaultValue": "" }
    -- NUMBER: { "min": 0, "max": 100, "defaultValue": 0 }
    -- SELECT: { "options": ["Option 1", "Option 2"], "defaultValue": "Option 1" }
    -- USER_PICKER: { "allowMultiple": false }
    config JSONB DEFAULT '{}',
    
    -- Validation
    is_required BOOLEAN DEFAULT FALSE,
    
    -- Scope (NULL = global to tenant)
    project_id UUID REFERENCES projects(id), -- NULL = all projects
    issue_type_id UUID REFERENCES issue_types(id), -- NULL = all issue types
    
    -- Display
    display_order INTEGER DEFAULT 0,
    is_searchable BOOLEAN DEFAULT TRUE,
    is_visible BOOLEAN DEFAULT TRUE,
    
    -- Audit
    created_by UUID NOT NULL REFERENCES users(id),
    updated_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE,
    
    -- Constraints
    UNIQUE(tenant_id, field_key),
    CHECK (field_type IN ('TEXT', 'NUMBER', 'DATE', 'DATETIME', 'SELECT', 'MULTI_SELECT', 'USER_PICKER', 'CHECKBOX', 'URL', 'EMAIL'))
);

-- Custom field values (EAV pattern with JSONB)
CREATE TABLE IF NOT EXISTS custom_field_values (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    issue_id UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    custom_field_id UUID NOT NULL REFERENCES custom_fields(id) ON DELETE CASCADE,
    
    -- Value stored as JSONB for flexibility
    -- Examples:
    -- TEXT: { "value": "Some text" }
    -- NUMBER: { "value": 42 }
    -- DATE: { "value": "2024-01-15" }
    -- SELECT: { "value": "Option 1" }
    -- MULTI_SELECT: { "value": ["Option 1", "Option 2"] }
    -- USER_PICKER: { "value": "user-uuid" } or { "value": ["uuid1", "uuid2"] }
    value JSONB NOT NULL,
    
    -- Audit
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(issue_id, custom_field_id)
);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_custom_fields_tenant 
ON custom_fields(tenant_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_custom_fields_project 
ON custom_fields(tenant_id, project_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_custom_fields_issue_type 
ON custom_fields(tenant_id, issue_type_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_custom_fields_searchable 
ON custom_fields(tenant_id) WHERE is_searchable = TRUE AND is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_custom_field_values_issue 
ON custom_field_values(issue_id);

CREATE INDEX IF NOT EXISTS idx_custom_field_values_field 
ON custom_field_values(custom_field_id);

-- GIN index for JSONB value queries
CREATE INDEX IF NOT EXISTS idx_custom_field_values_value 
ON custom_field_values USING GIN(value);

-- Composite index for tenant + field queries
CREATE INDEX IF NOT EXISTS idx_custom_field_values_tenant_field 
ON custom_field_values(tenant_id, custom_field_id);

-- Function to get custom fields for an issue
CREATE OR REPLACE FUNCTION get_issue_custom_fields(p_issue_id UUID)
RETURNS TABLE (
    field_id UUID,
    field_name VARCHAR,
    field_key VARCHAR,
    field_type VARCHAR,
    field_value JSONB,
    is_required BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        cf.id,
        cf.name,
        cf.field_key,
        cf.field_type,
        COALESCE(cfv.value, cf.config->'defaultValue') as field_value,
        cf.is_required
    FROM custom_fields cf
    LEFT JOIN custom_field_values cfv ON cf.id = cfv.custom_field_id AND cfv.issue_id = p_issue_id
    WHERE cf.is_deleted = FALSE
    AND cf.is_visible = TRUE
    ORDER BY cf.display_order, cf.name;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_custom_field_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_custom_fields_timestamp ON custom_fields;
CREATE TRIGGER update_custom_fields_timestamp
    BEFORE UPDATE ON custom_fields
    FOR EACH ROW
    EXECUTE FUNCTION update_custom_field_timestamp();

DROP TRIGGER IF EXISTS update_custom_field_values_timestamp ON custom_field_values;
CREATE TRIGGER update_custom_field_values_timestamp
    BEFORE UPDATE ON custom_field_values
    FOR EACH ROW
    EXECUTE FUNCTION update_custom_field_timestamp();

-- Comments
COMMENT ON TABLE custom_fields IS 'Custom field definitions for flexible issue tracking';
COMMENT ON TABLE custom_field_values IS 'Custom field values stored as JSONB for flexibility';
COMMENT ON COLUMN custom_fields.config IS 'JSONB configuration for field-specific settings (options, validation, defaults)';
COMMENT ON COLUMN custom_field_values.value IS 'JSONB value storage supporting all field types';
COMMENT ON FUNCTION get_issue_custom_fields IS 'Retrieves all custom fields and their values for a given issue';
