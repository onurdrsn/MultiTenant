-- ============================================================================
-- Migration 018: Sprints and Burndown
-- Description: Sprint lifecycle management and burndown tracking
-- ============================================================================

-- Sprints
CREATE TABLE IF NOT EXISTS sprints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    goal TEXT,
    
    -- Sprint dates
    start_date DATE,
    end_date DATE,
    completed_date DATE,
    
    -- Sprint state
    state VARCHAR(20) NOT NULL DEFAULT 'FUTURE' CHECK (state IN ('FUTURE', 'ACTIVE', 'CLOSED')),
    
    -- Sequence number for ordering
    sequence INTEGER NOT NULL,
    
    is_deleted BOOLEAN DEFAULT FALSE,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(board_id, sequence)
);

CREATE INDEX IF NOT EXISTS idx_sprints_board 
ON sprints(tenant_id, board_id, state) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_sprints_dates 
ON sprints(tenant_id, start_date, end_date) WHERE is_deleted = FALSE;

-- Add sprint_id to issues table
ALTER TABLE issues 
ADD COLUMN IF NOT EXISTS sprint_id UUID REFERENCES sprints(id);

CREATE INDEX IF NOT EXISTS idx_issues_sprint 
ON issues(sprint_id) WHERE is_deleted = FALSE AND sprint_id IS NOT NULL;

-- Sprint Burndown Snapshots (daily snapshots for burndown chart)
CREATE TABLE IF NOT EXISTS sprint_burndown_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sprint_id UUID NOT NULL REFERENCES sprints(id) ON DELETE CASCADE,
    snapshot_date DATE NOT NULL,
    
    -- Story points
    total_story_points DECIMAL(10,2) DEFAULT 0,
    completed_story_points DECIMAL(10,2) DEFAULT 0,
    remaining_story_points DECIMAL(10,2) DEFAULT 0,
    
    -- Issue counts
    total_issues INTEGER DEFAULT 0,
    completed_issues INTEGER DEFAULT 0,
    remaining_issues INTEGER DEFAULT 0,
    
    -- Time tracking (minutes)
    total_estimate INTEGER DEFAULT 0,
    time_spent INTEGER DEFAULT 0,
    remaining_estimate INTEGER DEFAULT 0,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(sprint_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_burndown_sprint 
ON sprint_burndown_snapshots(sprint_id, snapshot_date);

-- Sprint Events (audit trail for sprint changes)
CREATE TABLE IF NOT EXISTS sprint_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    sprint_id UUID NOT NULL REFERENCES sprints(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL, -- CREATED, STARTED, COMPLETED, ISSUE_ADDED, ISSUE_REMOVED
    event_data JSONB,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sprint_events_sprint 
ON sprint_events(sprint_id, created_at DESC);

-- Function to get next sprint sequence
CREATE OR REPLACE FUNCTION get_next_sprint_sequence(p_board_id UUID)
RETURNS INTEGER AS $$
DECLARE
    next_seq INTEGER;
BEGIN
    SELECT COALESCE(MAX(sequence), 0) + 1 INTO next_seq
    FROM sprints
    WHERE board_id = p_board_id;
    
    RETURN next_seq;
END;
$$ LANGUAGE plpgsql;

-- Function to calculate burndown snapshot
CREATE OR REPLACE FUNCTION calculate_burndown_snapshot(p_sprint_id UUID, p_date DATE)
RETURNS void AS $$
DECLARE
    v_total_points DECIMAL(10,2);
    v_completed_points DECIMAL(10,2);
    v_total_issues INTEGER;
    v_completed_issues INTEGER;
    v_total_estimate INTEGER;
    v_time_spent INTEGER;
    v_remaining_estimate INTEGER;
BEGIN
    -- Calculate story points
    SELECT 
        COALESCE(SUM(story_points), 0),
        COALESCE(SUM(CASE WHEN s.category = 'DONE' THEN story_points ELSE 0 END), 0),
        COUNT(*),
        COUNT(CASE WHEN s.category = 'DONE' THEN 1 END),
        COALESCE(SUM(original_estimate), 0),
        COALESCE(SUM(time_spent), 0),
        COALESCE(SUM(remaining_estimate), 0)
    INTO 
        v_total_points,
        v_completed_points,
        v_total_issues,
        v_completed_issues,
        v_total_estimate,
        v_time_spent,
        v_remaining_estimate
    FROM issues i
    JOIN issue_statuses s ON i.status_id = s.id
    WHERE i.sprint_id = p_sprint_id
    AND i.is_deleted = FALSE;
    
    -- Insert or update snapshot
    INSERT INTO sprint_burndown_snapshots (
        sprint_id,
        snapshot_date,
        total_story_points,
        completed_story_points,
        remaining_story_points,
        total_issues,
        completed_issues,
        remaining_issues,
        total_estimate,
        time_spent,
        remaining_estimate
    ) VALUES (
        p_sprint_id,
        p_date,
        v_total_points,
        v_completed_points,
        v_total_points - v_completed_points,
        v_total_issues,
        v_completed_issues,
        v_total_issues - v_completed_issues,
        v_total_estimate,
        v_time_spent,
        v_remaining_estimate
    )
    ON CONFLICT (sprint_id, snapshot_date)
    DO UPDATE SET
        total_story_points = EXCLUDED.total_story_points,
        completed_story_points = EXCLUDED.completed_story_points,
        remaining_story_points = EXCLUDED.remaining_story_points,
        total_issues = EXCLUDED.total_issues,
        completed_issues = EXCLUDED.completed_issues,
        remaining_issues = EXCLUDED.remaining_issues,
        total_estimate = EXCLUDED.total_estimate,
        time_spent = EXCLUDED.time_spent,
        remaining_estimate = EXCLUDED.remaining_estimate;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update burndown when issue changes
CREATE OR REPLACE FUNCTION update_sprint_burndown()
RETURNS TRIGGER AS $$
BEGIN
    -- If issue is in a sprint, recalculate burndown for today
    IF NEW.sprint_id IS NOT NULL THEN
        PERFORM calculate_burndown_snapshot(NEW.sprint_id, CURRENT_DATE);
    END IF;
    
    -- If issue was moved from another sprint, recalculate that sprint too
    IF OLD.sprint_id IS NOT NULL AND OLD.sprint_id != NEW.sprint_id THEN
        PERFORM calculate_burndown_snapshot(OLD.sprint_id, CURRENT_DATE);
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_sprint_burndown_trigger ON issues;

CREATE TRIGGER update_sprint_burndown_trigger
    AFTER UPDATE ON issues
    FOR EACH ROW
    WHEN (OLD.sprint_id IS DISTINCT FROM NEW.sprint_id 
          OR OLD.status_id IS DISTINCT FROM NEW.status_id
          OR OLD.story_points IS DISTINCT FROM NEW.story_points)
    EXECUTE FUNCTION update_sprint_burndown();

-- Release Versions (for fix versions)
CREATE TABLE IF NOT EXISTS release_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    project_id UUID NOT NULL REFERENCES projects(id),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    
    -- Release dates
    start_date DATE,
    release_date DATE,
    released_date DATE,
    
    -- Release state
    state VARCHAR(20) NOT NULL DEFAULT 'UNRELEASED' CHECK (state IN ('UNRELEASED', 'RELEASED', 'ARCHIVED')),
    
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(tenant_id, project_id, name)
);

CREATE INDEX IF NOT EXISTS idx_versions_project 
ON release_versions(tenant_id, project_id, state) WHERE is_deleted = FALSE;

-- Add fix_version_id to issues table
ALTER TABLE issues 
ADD COLUMN IF NOT EXISTS fix_version_id UUID REFERENCES release_versions(id);

CREATE INDEX IF NOT EXISTS idx_issues_version 
ON issues(fix_version_id) WHERE is_deleted = FALSE AND fix_version_id IS NOT NULL;

-- Comments
COMMENT ON TABLE sprints IS 'Sprint lifecycle management for Scrum boards';
COMMENT ON TABLE sprint_burndown_snapshots IS 'Daily snapshots for burndown charts';
COMMENT ON TABLE sprint_events IS 'Audit trail of sprint changes';
COMMENT ON TABLE release_versions IS 'Release versions for fix version tracking';
COMMENT ON COLUMN sprints.state IS 'FUTURE, ACTIVE, or CLOSED';
COMMENT ON COLUMN sprints.sequence IS 'Sprint number for ordering (Sprint 1, Sprint 2, etc.)';
COMMENT ON COLUMN sprint_burndown_snapshots.snapshot_date IS 'Date of snapshot (one per day)';
