-- ============================================================================
-- Migration 011: Issue Types and Statuses
-- Description: Core issue type and status tables for Jira-like functionality
-- ============================================================================

-- Issue Types (Epic, Story, Task, Bug, Subtask)
CREATE TABLE IF NOT EXISTS issue_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    name VARCHAR(50) NOT NULL,
    description TEXT,
    icon VARCHAR(50), -- 'epic', 'story', 'task', 'bug', 'subtask'
    color VARCHAR(7) DEFAULT '#4A90E2', -- Hex color
    is_subtask BOOLEAN DEFAULT FALSE,
    hierarchy_level INTEGER DEFAULT 0, -- 0=Epic, 1=Story, 2=Task, 3=Subtask
    is_system BOOLEAN DEFAULT FALSE, -- System types cannot be deleted
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_issue_types_tenant 
ON issue_types(tenant_id) WHERE is_deleted = FALSE;

-- Issue Statuses (TODO, IN_PROGRESS, DONE, etc.)
CREATE TABLE IF NOT EXISTS issue_statuses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    name VARCHAR(50) NOT NULL,
    category VARCHAR(20) NOT NULL, -- 'TODO', 'IN_PROGRESS', 'DONE'
    description TEXT,
    color VARCHAR(7) DEFAULT '#94A3B8',
    is_system BOOLEAN DEFAULT FALSE,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_issue_statuses_tenant 
ON issue_statuses(tenant_id) WHERE is_deleted = FALSE;

-- Insert default issue types (will be copied per tenant on signup)
INSERT INTO issue_types (id, tenant_id, name, description, icon, color, is_subtask, hierarchy_level, is_system)
SELECT 
    gen_random_uuid(),
    id as tenant_id,
    'Epic',
    'A large body of work that can be broken down into stories',
    'epic',
    '#7C3AED',
    FALSE,
    0,
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM issue_types WHERE tenant_id = tenants.id AND name = 'Epic'
);

INSERT INTO issue_types (id, tenant_id, name, description, icon, color, is_subtask, hierarchy_level, is_system)
SELECT 
    gen_random_uuid(),
    id as tenant_id,
    'Story',
    'A user story or feature request',
    'story',
    '#10B981',
    FALSE,
    1,
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM issue_types WHERE tenant_id = tenants.id AND name = 'Story'
);

INSERT INTO issue_types (id, tenant_id, name, description, icon, color, is_subtask, hierarchy_level, is_system)
SELECT 
    gen_random_uuid(),
    id as tenant_id,
    'Task',
    'A task that needs to be done',
    'task',
    '#3B82F6',
    FALSE,
    2,
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM issue_types WHERE tenant_id = tenants.id AND name = 'Task'
);

INSERT INTO issue_types (id, tenant_id, name, description, icon, color, is_subtask, hierarchy_level, is_system)
SELECT 
    gen_random_uuid(),
    id as tenant_id,
    'Bug',
    'A problem that needs to be fixed',
    'bug',
    '#EF4444',
    FALSE,
    2,
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM issue_types WHERE tenant_id = tenants.id AND name = 'Bug'
);

INSERT INTO issue_types (id, tenant_id, name, description, icon, color, is_subtask, hierarchy_level, is_system)
SELECT 
    gen_random_uuid(),
    id as tenant_id,
    'Subtask',
    'A subtask of a parent issue',
    'subtask',
    '#8B5CF6',
    TRUE,
    3,
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM issue_types WHERE tenant_id = tenants.id AND name = 'Subtask'
);

-- Insert default statuses
INSERT INTO issue_statuses (id, tenant_id, name, category, color, is_system)
SELECT 
    gen_random_uuid(),
    id as tenant_id,
    'To Do',
    'TODO',
    '#94A3B8',
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM issue_statuses WHERE tenant_id = tenants.id AND name = 'To Do'
);

INSERT INTO issue_statuses (id, tenant_id, name, category, color, is_system)
SELECT 
    gen_random_uuid(),
    id as tenant_id,
    'In Progress',
    'IN_PROGRESS',
    '#3B82F6',
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM issue_statuses WHERE tenant_id = tenants.id AND name = 'In Progress'
);

INSERT INTO issue_statuses (id, tenant_id, name, category, color, is_system)
SELECT 
    gen_random_uuid(),
    id as tenant_id,
    'In Review',
    'IN_PROGRESS',
    '#F59E0B',
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM issue_statuses WHERE tenant_id = tenants.id AND name = 'In Review'
);

INSERT INTO issue_statuses (id, tenant_id, name, category, color, is_system)
SELECT 
    gen_random_uuid(),
    id as tenant_id,
    'Done',
    'DONE',
    '#10B981',
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM issue_statuses WHERE tenant_id = tenants.id AND name = 'Done'
);

-- Comments
COMMENT ON TABLE issue_types IS 'Defines types of issues (Epic, Story, Task, Bug, Subtask)';
COMMENT ON TABLE issue_statuses IS 'Defines possible statuses for issues (To Do, In Progress, Done)';
COMMENT ON COLUMN issue_types.hierarchy_level IS '0=Epic, 1=Story, 2=Task/Bug, 3=Subtask';
COMMENT ON COLUMN issue_statuses.category IS 'Groups statuses into TODO, IN_PROGRESS, or DONE for board columns';
