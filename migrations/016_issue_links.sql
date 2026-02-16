-- ============================================================================
-- Migration 016: Issue Links
-- Description: Link issues together (blocks, duplicates, relates to, etc.)
-- ============================================================================

-- Issue Link Types
CREATE TABLE IF NOT EXISTS issue_link_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    name VARCHAR(50) NOT NULL, -- 'blocks', 'duplicates', 'relates to'
    inward_name VARCHAR(50), -- 'is blocked by'
    outward_name VARCHAR(50), -- 'blocks'
    is_system BOOLEAN DEFAULT FALSE,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_issue_link_types_tenant 
ON issue_link_types(tenant_id) WHERE is_deleted = FALSE;

-- Issue Links
CREATE TABLE IF NOT EXISTS issue_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    source_issue_id UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    target_issue_id UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    link_type_id UUID NOT NULL REFERENCES issue_link_types(id),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(source_issue_id, target_issue_id, link_type_id),
    CHECK (source_issue_id != target_issue_id) -- Cannot link to self
);

CREATE INDEX IF NOT EXISTS idx_issue_links_source 
ON issue_links(tenant_id, source_issue_id);

CREATE INDEX IF NOT EXISTS idx_issue_links_target 
ON issue_links(tenant_id, target_issue_id);

-- Insert default link types for each tenant
INSERT INTO issue_link_types (tenant_id, name, inward_name, outward_name, is_system)
SELECT 
    id as tenant_id,
    'blocks',
    'is blocked by',
    'blocks',
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM issue_link_types 
    WHERE tenant_id = tenants.id AND name = 'blocks'
);

INSERT INTO issue_link_types (tenant_id, name, inward_name, outward_name, is_system)
SELECT 
    id as tenant_id,
    'duplicates',
    'is duplicated by',
    'duplicates',
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM issue_link_types 
    WHERE tenant_id = tenants.id AND name = 'duplicates'
);

INSERT INTO issue_link_types (tenant_id, name, inward_name, outward_name, is_system)
SELECT 
    id as tenant_id,
    'relates to',
    'relates to',
    'relates to',
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM issue_link_types 
    WHERE tenant_id = tenants.id AND name = 'relates to'
);

INSERT INTO issue_link_types (tenant_id, name, inward_name, outward_name, is_system)
SELECT 
    id as tenant_id,
    'causes',
    'is caused by',
    'causes',
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM issue_link_types 
    WHERE tenant_id = tenants.id AND name = 'causes'
);

-- Comments
COMMENT ON TABLE issue_link_types IS 'Types of relationships between issues';
COMMENT ON TABLE issue_links IS 'Links between issues (blocks, duplicates, etc.)';
COMMENT ON COLUMN issue_link_types.inward_name IS 'How the link appears from target issue perspective';
COMMENT ON COLUMN issue_link_types.outward_name IS 'How the link appears from source issue perspective';
