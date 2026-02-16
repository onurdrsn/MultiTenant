-- ============================================================================
-- Migration 021: Dashboards and Widgets System
-- Description: User-configurable dashboards with flexible widget system
-- ============================================================================

-- Dashboards
CREATE TABLE IF NOT EXISTS dashboards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    owner_id UUID NOT NULL REFERENCES users(id),
    
    -- Dashboard metadata
    name VARCHAR(200) NOT NULL,
    description TEXT,
    
    -- Sharing and visibility
    is_shared BOOLEAN DEFAULT FALSE,
    is_default BOOLEAN DEFAULT FALSE, -- Default dashboard for tenant
    is_favorite BOOLEAN DEFAULT FALSE, -- User's favorite dashboard
    
    -- Layout configuration (grid system)
    layout_config JSONB DEFAULT '{"columns": 12, "rowHeight": 100}',
    
    -- Audit
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE,
    
    -- Constraints
    UNIQUE(tenant_id, owner_id, name)
);

-- Dashboard widgets
CREATE TABLE IF NOT EXISTS dashboard_widgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dashboard_id UUID NOT NULL REFERENCES dashboards(id) ON DELETE CASCADE,
    
    -- Widget type and configuration
    widget_type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    
    -- Widget-specific configuration
    -- Examples:
    -- ASSIGNED_TO_ME: { "limit": 10, "statusFilter": ["In Progress"] }
    -- BURNDOWN: { "sprintId": "uuid" }
    -- ACTIVITY: { "limit": 20, "types": ["comment", "transition"] }
    -- FILTER_RESULTS: { "filterId": "uuid", "limit": 10 }
    -- CREATED_VS_RESOLVED: { "days": 30 }
    -- SPRINT_HEALTH: { "sprintId": "uuid" }
    config JSONB DEFAULT '{}',
    
    -- Grid position and size
    position_x INTEGER DEFAULT 0,
    position_y INTEGER DEFAULT 0,
    width INTEGER DEFAULT 4, -- Grid columns (out of 12)
    height INTEGER DEFAULT 3, -- Grid rows
    
    -- Display
    is_visible BOOLEAN DEFAULT TRUE,
    display_order INTEGER DEFAULT 0,
    
    -- Audit
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    CHECK (widget_type IN (
        'ASSIGNED_TO_ME',
        'CREATED_BY_ME', 
        'BURNDOWN',
        'ACTIVITY',
        'FILTER_RESULTS',
        'CREATED_VS_RESOLVED',
        'SPRINT_HEALTH',
        'ISSUE_STATISTICS',
        'RECENT_ISSUES',
        'PIE_CHART',
        'BAR_CHART'
    )),
    CHECK (width > 0 AND width <= 12),
    CHECK (height > 0),
    CHECK (position_x >= 0),
    CHECK (position_y >= 0)
);

-- Dashboard sharing (for team dashboards)
CREATE TABLE IF NOT EXISTS dashboard_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dashboard_id UUID NOT NULL REFERENCES dashboards(id) ON DELETE CASCADE,
    
    -- Share with user or team
    shared_with_user_id UUID REFERENCES users(id),
    shared_with_team_id UUID REFERENCES teams(id),
    
    -- Permissions
    can_edit BOOLEAN DEFAULT FALSE,
    can_view BOOLEAN DEFAULT TRUE,
    
    -- Audit
    shared_by UUID NOT NULL REFERENCES users(id),
    shared_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Constraints
    CHECK (
        (shared_with_user_id IS NOT NULL AND shared_with_team_id IS NULL) OR
        (shared_with_user_id IS NULL AND shared_with_team_id IS NOT NULL)
    ),
    UNIQUE(dashboard_id, shared_with_user_id),
    UNIQUE(dashboard_id, shared_with_team_id)
);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_dashboards_tenant 
ON dashboards(tenant_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_dashboards_owner 
ON dashboards(tenant_id, owner_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_dashboards_shared 
ON dashboards(tenant_id) WHERE is_shared = TRUE AND is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_dashboards_default 
ON dashboards(tenant_id) WHERE is_default = TRUE AND is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_dashboard_widgets_dashboard 
ON dashboard_widgets(dashboard_id) WHERE is_visible = TRUE;

CREATE INDEX IF NOT EXISTS idx_dashboard_widgets_type 
ON dashboard_widgets(widget_type);

CREATE INDEX IF NOT EXISTS idx_dashboard_shares_user 
ON dashboard_shares(shared_with_user_id);

CREATE INDEX IF NOT EXISTS idx_dashboard_shares_team 
ON dashboard_shares(shared_with_team_id);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_dashboard_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_dashboards_timestamp ON dashboards;
CREATE TRIGGER update_dashboards_timestamp
    BEFORE UPDATE ON dashboards
    FOR EACH ROW
    EXECUTE FUNCTION update_dashboard_timestamp();

DROP TRIGGER IF EXISTS update_dashboard_widgets_timestamp ON dashboard_widgets;
CREATE TRIGGER update_dashboard_widgets_timestamp
    BEFORE UPDATE ON dashboard_widgets
    FOR EACH ROW
    EXECUTE FUNCTION update_dashboard_timestamp();

-- Function to get user's accessible dashboards
CREATE OR REPLACE FUNCTION get_user_dashboards(p_user_id UUID, p_tenant_id UUID)
RETURNS TABLE (
    dashboard_id UUID,
    dashboard_name VARCHAR,
    dashboard_description TEXT,
    is_owner BOOLEAN,
    is_shared BOOLEAN,
    is_default BOOLEAN,
    widget_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        d.id,
        d.name,
        d.description,
        d.owner_id = p_user_id as is_owner,
        d.is_shared,
        d.is_default,
        COUNT(dw.id) as widget_count
    FROM dashboards d
    LEFT JOIN dashboard_widgets dw ON d.id = dw.dashboard_id AND dw.is_visible = TRUE
    WHERE d.tenant_id = p_tenant_id
    AND d.is_deleted = FALSE
    AND (
        d.owner_id = p_user_id OR
        d.is_shared = TRUE OR
        EXISTS (
            SELECT 1 FROM dashboard_shares ds
            WHERE ds.dashboard_id = d.id
            AND ds.shared_with_user_id = p_user_id
        )
    )
    GROUP BY d.id, d.name, d.description, d.owner_id, d.is_shared, d.is_default
    ORDER BY d.is_default DESC, d.is_favorite DESC, d.name;
END;
$$ LANGUAGE plpgsql;

-- Function to check dashboard access
CREATE OR REPLACE FUNCTION can_access_dashboard(p_dashboard_id UUID, p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_can_access BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM dashboards d
        WHERE d.id = p_dashboard_id
        AND d.is_deleted = FALSE
        AND (
            d.owner_id = p_user_id OR
            d.is_shared = TRUE OR
            EXISTS (
                SELECT 1 FROM dashboard_shares ds
                WHERE ds.dashboard_id = d.id
                AND ds.shared_with_user_id = p_user_id
            )
        )
    ) INTO v_can_access;
    
    RETURN v_can_access;
END;
$$ LANGUAGE plpgsql;

-- Comments
COMMENT ON TABLE dashboards IS 'User-configurable dashboards for data visualization';
COMMENT ON TABLE dashboard_widgets IS 'Widget instances on dashboards with position and configuration';
COMMENT ON TABLE dashboard_shares IS 'Dashboard sharing permissions';
COMMENT ON COLUMN dashboard_widgets.config IS 'JSONB configuration specific to widget type';
COMMENT ON FUNCTION get_user_dashboards IS 'Returns all dashboards accessible to a user';
COMMENT ON FUNCTION can_access_dashboard IS 'Checks if user has access to a dashboard';
