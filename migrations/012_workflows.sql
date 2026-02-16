-- ============================================================================
-- Migration 012: Workflows and Transitions
-- Description: Workflow engine for state machine transitions
-- ============================================================================

-- Workflows (can be per-project or tenant-wide)
CREATE TABLE IF NOT EXISTS workflows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    project_id UUID REFERENCES projects(id), -- NULL = tenant-wide default
    name VARCHAR(255) NOT NULL,
    description TEXT,
    is_default BOOLEAN DEFAULT FALSE,
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workflows_tenant 
ON workflows(tenant_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_workflows_project 
ON workflows(tenant_id, project_id) WHERE is_deleted = FALSE;

-- Workflow States (which statuses are in this workflow)
CREATE TABLE IF NOT EXISTS workflow_states (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    status_id UUID NOT NULL REFERENCES issue_statuses(id),
    position INTEGER NOT NULL, -- Display order
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(workflow_id, status_id)
);

CREATE INDEX IF NOT EXISTS idx_workflow_states_workflow 
ON workflow_states(workflow_id);

-- Workflow Transitions (allowed state changes)
CREATE TABLE IF NOT EXISTS workflow_transitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL, -- 'Start Progress', 'Complete', 'Reopen'
    from_status_id UUID REFERENCES issue_statuses(id), -- NULL = from any status
    to_status_id UUID NOT NULL REFERENCES issue_statuses(id),
    
    -- Permission required to execute this transition
    required_permission VARCHAR(100), -- 'issue.transition', 'issue.close'
    
    -- Conditions that must be met (JSONB for flexibility)
    -- Example: [{"type": "field_equals", "field": "assignee", "value": "not_null"}]
    conditions JSONB DEFAULT '[]'::jsonb,
    
    -- Validators to run before transition
    -- Example: [{"type": "required_field", "field": "resolution"}]
    validators JSONB DEFAULT '[]'::jsonb,
    
    -- Post-functions to execute after transition
    -- Example: [{"type": "assign_to_lead"}, {"type": "send_notification"}]
    post_functions JSONB DEFAULT '[]'::jsonb,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workflow_transitions_workflow 
ON workflow_transitions(workflow_id);

CREATE INDEX IF NOT EXISTS idx_workflow_transitions_from 
ON workflow_transitions(workflow_id, from_status_id);

-- Create default workflow for each tenant
INSERT INTO workflows (id, tenant_id, name, description, is_default)
SELECT 
    gen_random_uuid(),
    id as tenant_id,
    'Default Workflow',
    'Standard workflow for all issue types',
    TRUE
FROM tenants
WHERE NOT EXISTS (
    SELECT 1 FROM workflows WHERE tenant_id = tenants.id AND is_default = TRUE
);

-- Add all statuses to default workflow
INSERT INTO workflow_states (workflow_id, status_id, position)
SELECT 
    w.id as workflow_id,
    s.id as status_id,
    CASE s.name
        WHEN 'To Do' THEN 1
        WHEN 'In Progress' THEN 2
        WHEN 'In Review' THEN 3
        WHEN 'Done' THEN 4
        ELSE 99
    END as position
FROM workflows w
CROSS JOIN issue_statuses s
WHERE w.is_default = TRUE 
AND w.tenant_id = s.tenant_id
AND NOT EXISTS (
    SELECT 1 FROM workflow_states ws 
    WHERE ws.workflow_id = w.id AND ws.status_id = s.id
);

-- Create default transitions
-- To Do -> In Progress
INSERT INTO workflow_transitions (workflow_id, name, from_status_id, to_status_id, required_permission)
SELECT 
    w.id,
    'Start Progress',
    s1.id,
    s2.id,
    'issue.transition'
FROM workflows w
JOIN issue_statuses s1 ON s1.tenant_id = w.tenant_id AND s1.name = 'To Do'
JOIN issue_statuses s2 ON s2.tenant_id = w.tenant_id AND s2.name = 'In Progress'
WHERE w.is_default = TRUE
AND NOT EXISTS (
    SELECT 1 FROM workflow_transitions wt 
    WHERE wt.workflow_id = w.id 
    AND wt.from_status_id = s1.id 
    AND wt.to_status_id = s2.id
);

-- In Progress -> In Review
INSERT INTO workflow_transitions (workflow_id, name, from_status_id, to_status_id, required_permission)
SELECT 
    w.id,
    'Submit for Review',
    s1.id,
    s2.id,
    'issue.transition'
FROM workflows w
JOIN issue_statuses s1 ON s1.tenant_id = w.tenant_id AND s1.name = 'In Progress'
JOIN issue_statuses s2 ON s2.tenant_id = w.tenant_id AND s2.name = 'In Review'
WHERE w.is_default = TRUE
AND NOT EXISTS (
    SELECT 1 FROM workflow_transitions wt 
    WHERE wt.workflow_id = w.id 
    AND wt.from_status_id = s1.id 
    AND wt.to_status_id = s2.id
);

-- In Review -> Done
INSERT INTO workflow_transitions (workflow_id, name, from_status_id, to_status_id, required_permission)
SELECT 
    w.id,
    'Complete',
    s1.id,
    s2.id,
    'issue.transition'
FROM workflows w
JOIN issue_statuses s1 ON s1.tenant_id = w.tenant_id AND s1.name = 'In Review'
JOIN issue_statuses s2 ON s2.tenant_id = w.tenant_id AND s2.name = 'Done'
WHERE w.is_default = TRUE
AND NOT EXISTS (
    SELECT 1 FROM workflow_transitions wt 
    WHERE wt.workflow_id = w.id 
    AND wt.from_status_id = s1.id 
    AND wt.to_status_id = s2.id
);

-- Done -> In Progress (Reopen)
INSERT INTO workflow_transitions (workflow_id, name, from_status_id, to_status_id, required_permission)
SELECT 
    w.id,
    'Reopen',
    s1.id,
    s2.id,
    'issue.reopen'
FROM workflows w
JOIN issue_statuses s1 ON s1.tenant_id = w.tenant_id AND s1.name = 'Done'
JOIN issue_statuses s2 ON s2.tenant_id = w.tenant_id AND s2.name = 'In Progress'
WHERE w.is_default = TRUE
AND NOT EXISTS (
    SELECT 1 FROM workflow_transitions wt 
    WHERE wt.workflow_id = w.id 
    AND wt.from_status_id = s1.id 
    AND wt.to_status_id = s2.id
);

-- Comments
COMMENT ON TABLE workflows IS 'Defines workflows (state machines) for issue transitions';
COMMENT ON TABLE workflow_states IS 'Links statuses to workflows';
COMMENT ON TABLE workflow_transitions IS 'Defines allowed transitions between statuses';
COMMENT ON COLUMN workflow_transitions.conditions IS 'JSONB array of conditions that must be met';
COMMENT ON COLUMN workflow_transitions.validators IS 'JSONB array of validators to run before transition';
COMMENT ON COLUMN workflow_transitions.post_functions IS 'JSONB array of actions to execute after transition';
