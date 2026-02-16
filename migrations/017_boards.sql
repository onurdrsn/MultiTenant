-- ============================================================================
-- Migration 017: Boards System
-- Description: Board system for Kanban and Scrum
-- ============================================================================

-- Boards (Kanban or Scrum)
CREATE TABLE IF NOT EXISTS boards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    project_id UUID NOT NULL REFERENCES projects(id),
    name VARCHAR(255) NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('KANBAN', 'SCRUM')),
    description TEXT,
    
    -- JQL filter for board (which issues to show)
    filter_jql TEXT,
    
    -- Swimlane configuration
    swimlane_strategy VARCHAR(50) DEFAULT 'NONE', -- NONE, EPIC, ASSIGNEE, PRIORITY
    
    -- Column configuration
    column_constraint VARCHAR(50) DEFAULT 'STATUS', -- STATUS, STATUS_CATEGORY
    
    is_deleted BOOLEAN DEFAULT FALSE,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_boards_project 
ON boards(tenant_id, project_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_boards_type 
ON boards(tenant_id, type) WHERE is_deleted = FALSE;

-- Board Columns (status mapping to columns)
CREATE TABLE IF NOT EXISTS board_columns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    status_id UUID NOT NULL REFERENCES issue_statuses(id),
    name VARCHAR(100) NOT NULL,
    position INTEGER NOT NULL, -- Display order
    
    -- WIP (Work In Progress) limit
    wip_limit INTEGER, -- NULL = no limit
    
    -- Min/Max constraints for Kanban
    min_issues INTEGER DEFAULT 0,
    max_issues INTEGER,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(board_id, status_id)
);

CREATE INDEX IF NOT EXISTS idx_board_columns_board 
ON board_columns(board_id, position);

-- Quick Filters (for board filtering)
CREATE TABLE IF NOT EXISTS board_quick_filters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    jql TEXT NOT NULL,
    position INTEGER NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quick_filters_board 
ON board_quick_filters(board_id, position);

-- Board Settings (additional configuration)
CREATE TABLE IF NOT EXISTS board_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE UNIQUE,
    
    -- Estimation settings
    estimation_field VARCHAR(50) DEFAULT 'story_points', -- story_points, original_estimate
    estimation_unit VARCHAR(20) DEFAULT 'points', -- points, hours, days
    
    -- Card settings
    show_days_in_column BOOLEAN DEFAULT FALSE,
    show_epic_link BOOLEAN DEFAULT TRUE,
    show_subtasks BOOLEAN DEFAULT TRUE,
    
    -- Working days (for burndown)
    working_days INTEGER[] DEFAULT ARRAY[1,2,3,4,5], -- Monday-Friday
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create default board for each project
INSERT INTO boards (tenant_id, project_id, name, type, created_by)
SELECT 
    p.tenant_id,
    p.id as project_id,
    p.name || ' Board',
    'SCRUM',
    p.created_by
FROM projects p
WHERE NOT EXISTS (
    SELECT 1 FROM boards b WHERE b.project_id = p.id
)
AND p.is_deleted = FALSE;

-- Create default columns for new boards
INSERT INTO board_columns (board_id, status_id, name, position)
SELECT 
    b.id as board_id,
    s.id as status_id,
    s.name,
    CASE s.name
        WHEN 'To Do' THEN 1
        WHEN 'In Progress' THEN 2
        WHEN 'In Review' THEN 3
        WHEN 'Done' THEN 4
        ELSE 99
    END as position
FROM boards b
CROSS JOIN issue_statuses s
WHERE b.tenant_id = s.tenant_id
AND NOT EXISTS (
    SELECT 1 FROM board_columns bc 
    WHERE bc.board_id = b.id AND bc.status_id = s.id
);

-- Create default board settings
INSERT INTO board_settings (board_id)
SELECT id FROM boards
WHERE NOT EXISTS (
    SELECT 1 FROM board_settings WHERE board_id = boards.id
);

-- Comments
COMMENT ON TABLE boards IS 'Kanban or Scrum boards for visualizing work';
COMMENT ON TABLE board_columns IS 'Column configuration for boards';
COMMENT ON TABLE board_quick_filters IS 'Quick filters for board views';
COMMENT ON TABLE board_settings IS 'Additional board configuration';
COMMENT ON COLUMN boards.type IS 'KANBAN or SCRUM';
COMMENT ON COLUMN boards.filter_jql IS 'JQL query to filter which issues appear on board';
COMMENT ON COLUMN boards.swimlane_strategy IS 'How to group issues: NONE, EPIC, ASSIGNEE, PRIORITY';
COMMENT ON COLUMN board_columns.wip_limit IS 'Work In Progress limit (NULL = no limit)';
