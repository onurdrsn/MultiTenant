-- ============================================================================
-- Migration 015: Labels and Components
-- Description: Issue labels and project components
-- ============================================================================

-- Labels (can be project-specific or tenant-wide)
CREATE TABLE IF NOT EXISTS labels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    project_id UUID REFERENCES projects(id), -- NULL = tenant-wide
    name VARCHAR(100) NOT NULL,
    color VARCHAR(7) DEFAULT '#94A3B8', -- Hex color
    description TEXT,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, project_id, name)
);

CREATE INDEX IF NOT EXISTS idx_labels_tenant 
ON labels(tenant_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_labels_project 
ON labels(tenant_id, project_id) WHERE is_deleted = FALSE;

-- Issue-Label junction table
CREATE TABLE IF NOT EXISTS issue_labels (
    issue_id UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    label_id UUID NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY(issue_id, label_id)
);

CREATE INDEX IF NOT EXISTS idx_issue_labels_label 
ON issue_labels(label_id);

-- Components (project subsystems/modules)
CREATE TABLE IF NOT EXISTS components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    project_id UUID NOT NULL REFERENCES projects(id),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    lead_id UUID REFERENCES users(id), -- Component lead
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, project_id, name)
);

CREATE INDEX IF NOT EXISTS idx_components_project 
ON components(tenant_id, project_id) WHERE is_deleted = FALSE;

-- Issue-Component junction table
CREATE TABLE IF NOT EXISTS issue_components (
    issue_id UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    component_id UUID NOT NULL REFERENCES components(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY(issue_id, component_id)
);

CREATE INDEX IF NOT EXISTS idx_issue_components_component 
ON issue_components(component_id);

-- Comments
COMMENT ON TABLE labels IS 'Labels for categorizing issues (e.g., frontend, backend, urgent)';
COMMENT ON TABLE components IS 'Project components/modules (e.g., API, UI, Database)';
COMMENT ON COLUMN labels.project_id IS 'NULL means label is available tenant-wide';
COMMENT ON COLUMN components.lead_id IS 'User responsible for this component';
