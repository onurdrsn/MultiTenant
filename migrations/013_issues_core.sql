-- ============================================================================
-- Migration 013: Issues Core Table
-- Description: Main issues table with Jira-like fields and safe key generation
-- ============================================================================

-- Issue sequence for safe key generation (PROJ-123)
CREATE TABLE IF NOT EXISTS issue_sequences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    project_id UUID NOT NULL REFERENCES projects(id),
    last_number INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, project_id)
);

-- Function to get next issue number (race-condition safe)
CREATE OR REPLACE FUNCTION get_next_issue_number(p_tenant_id UUID, p_project_id UUID)
RETURNS INTEGER AS $$
DECLARE
    next_num INTEGER;
BEGIN
    INSERT INTO issue_sequences (tenant_id, project_id, last_number)
    VALUES (p_tenant_id, p_project_id, 1)
    ON CONFLICT (tenant_id, project_id) 
    DO UPDATE SET 
        last_number = issue_sequences.last_number + 1,
        updated_at = NOW()
    RETURNING last_number INTO next_num;
    
    RETURN next_num;
END;
$$ LANGUAGE plpgsql;

-- Main issues table
CREATE TABLE IF NOT EXISTS issues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    project_id UUID NOT NULL REFERENCES projects(id),
    
    -- Issue key (PROJ-123)
    issue_key VARCHAR(20) NOT NULL,
    issue_number INTEGER NOT NULL,
    
    -- Core fields
    summary VARCHAR(500) NOT NULL,
    description TEXT,
    issue_type_id UUID NOT NULL REFERENCES issue_types(id),
    status_id UUID NOT NULL REFERENCES issue_statuses(id),
    priority VARCHAR(20) DEFAULT 'MEDIUM', -- LOW, MEDIUM, HIGH, CRITICAL
    
    -- Assignment
    assignee_id UUID REFERENCES users(id),
    reporter_id UUID NOT NULL REFERENCES users(id),
    
    -- Hierarchy (for epics and subtasks)
    parent_id UUID REFERENCES issues(id), -- For subtasks
    epic_id UUID REFERENCES issues(id), -- Link to epic
    
    -- Estimation & Time Tracking
    story_points DECIMAL(5,2),
    original_estimate INTEGER, -- minutes
    remaining_estimate INTEGER, -- minutes
    time_spent INTEGER, -- minutes
    
    -- Sprint & Release (will be added in Phase 2)
    sprint_id UUID, -- References sprints(id) - added later
    fix_version_id UUID, -- References release_versions(id) - added later
    
    -- Resolution
    resolution VARCHAR(50), -- 'DONE', 'WONT_FIX', 'DUPLICATE', 'CANNOT_REPRODUCE'
    resolved_at TIMESTAMPTZ,
    due_date DATE,
    
    -- Optimistic locking (prevents concurrent update conflicts)
    version INTEGER DEFAULT 1,
    
    -- Audit fields
    is_deleted BOOLEAN DEFAULT FALSE,
    created_by UUID NOT NULL REFERENCES users(id),
    updated_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(tenant_id, project_id, issue_number),
    UNIQUE(tenant_id, issue_key),
    
    -- Validation
    CHECK (story_points IS NULL OR story_points >= 0),
    CHECK (original_estimate IS NULL OR original_estimate >= 0),
    CHECK (remaining_estimate IS NULL OR remaining_estimate >= 0),
    CHECK (time_spent IS NULL OR time_spent >= 0)
);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_issues_tenant_project 
ON issues(tenant_id, project_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_issues_key 
ON issues(tenant_id, issue_key) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_issues_assignee 
ON issues(tenant_id, assignee_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_issues_reporter 
ON issues(tenant_id, reporter_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_issues_status 
ON issues(tenant_id, status_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_issues_type 
ON issues(tenant_id, issue_type_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_issues_parent 
ON issues(parent_id) WHERE is_deleted = FALSE AND parent_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_issues_epic 
ON issues(epic_id) WHERE is_deleted = FALSE AND epic_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_issues_created 
ON issues(tenant_id, created_at DESC) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_issues_updated 
ON issues(tenant_id, updated_at DESC) WHERE is_deleted = FALSE;

-- Full-text search index (for JQL search)
CREATE INDEX IF NOT EXISTS idx_issues_fulltext 
ON issues USING GIN(
    to_tsvector('english', 
        COALESCE(summary, '') || ' ' || 
        COALESCE(description, '') || ' ' || 
        COALESCE(issue_key, '')
    )
);

-- Issue History (immutable audit trail)
CREATE TABLE IF NOT EXISTS issue_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    issue_id UUID NOT NULL REFERENCES issues(id),
    field_name VARCHAR(100) NOT NULL,
    old_value TEXT,
    new_value TEXT,
    changed_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_issue_history_issue 
ON issue_history(tenant_id, issue_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_issue_history_user 
ON issue_history(changed_by, created_at DESC);

-- Prevent updates and deletes on history (immutable)
CREATE OR REPLACE RULE issue_history_no_update AS 
ON UPDATE TO issue_history DO INSTEAD NOTHING;

CREATE OR REPLACE RULE issue_history_no_delete AS 
ON DELETE TO issue_history DO INSTEAD NOTHING;

-- Trigger to track issue changes
CREATE OR REPLACE FUNCTION track_issue_changes()
RETURNS TRIGGER AS $$
BEGIN
    -- Track status changes
    IF OLD.status_id IS DISTINCT FROM NEW.status_id THEN
        INSERT INTO issue_history (tenant_id, issue_id, field_name, old_value, new_value, changed_by)
        VALUES (NEW.tenant_id, NEW.id, 'status_id', OLD.status_id::text, NEW.status_id::text, NEW.updated_by);
    END IF;
    
    -- Track assignee changes
    IF OLD.assignee_id IS DISTINCT FROM NEW.assignee_id THEN
        INSERT INTO issue_history (tenant_id, issue_id, field_name, old_value, new_value, changed_by)
        VALUES (NEW.tenant_id, NEW.id, 'assignee_id', OLD.assignee_id::text, NEW.assignee_id::text, NEW.updated_by);
    END IF;
    
    -- Track priority changes
    IF OLD.priority IS DISTINCT FROM NEW.priority THEN
        INSERT INTO issue_history (tenant_id, issue_id, field_name, old_value, new_value, changed_by)
        VALUES (NEW.tenant_id, NEW.id, 'priority', OLD.priority, NEW.priority, NEW.updated_by);
    END IF;
    
    -- Track summary changes
    IF OLD.summary IS DISTINCT FROM NEW.summary THEN
        INSERT INTO issue_history (tenant_id, issue_id, field_name, old_value, new_value, changed_by)
        VALUES (NEW.tenant_id, NEW.id, 'summary', OLD.summary, NEW.summary, NEW.updated_by);
    END IF;
    
    -- Increment version for optimistic locking
    NEW.version = OLD.version + 1;
    NEW.updated_at = NOW();
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS track_issue_changes_trigger ON issues;

CREATE TRIGGER track_issue_changes_trigger
    BEFORE UPDATE ON issues
    FOR EACH ROW
    WHEN (OLD.* IS DISTINCT FROM NEW.*)
    EXECUTE FUNCTION track_issue_changes();

-- Comments
COMMENT ON TABLE issues IS 'Core issues table with Jira-like functionality';
COMMENT ON TABLE issue_sequences IS 'Sequence generator for issue numbers (PROJ-123)';
COMMENT ON TABLE issue_history IS 'Immutable audit trail of all issue changes';
COMMENT ON COLUMN issues.issue_key IS 'Human-readable key like PROJ-123';
COMMENT ON COLUMN issues.version IS 'Optimistic locking version to prevent concurrent update conflicts';
COMMENT ON COLUMN issues.story_points IS 'Estimation in story points (Fibonacci: 1,2,3,5,8,13,21)';
COMMENT ON COLUMN issues.original_estimate IS 'Original time estimate in minutes';
COMMENT ON COLUMN issues.remaining_estimate IS 'Remaining time estimate in minutes';
COMMENT ON COLUMN issues.time_spent IS 'Actual time spent in minutes';
