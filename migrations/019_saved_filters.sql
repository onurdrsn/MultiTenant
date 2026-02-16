-- ============================================================================
-- Migration 019: Saved Filters and Search
-- Description: Saved filters for JQL queries
-- ============================================================================

-- Saved Filters (for JQL queries)
CREATE TABLE IF NOT EXISTS saved_filters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    user_id UUID REFERENCES users(id), -- NULL = shared filter
    name VARCHAR(255) NOT NULL,
    description TEXT,
    jql TEXT NOT NULL,
    
    -- Sharing settings
    is_favorite BOOLEAN DEFAULT FALSE,
    is_shared BOOLEAN DEFAULT FALSE, -- Shared with team
    
    -- Permissions
    view_permission VARCHAR(100), -- 'PROJECT_ADMIN', 'TEAM_MEMBER', etc.
    edit_permission VARCHAR(100),
    
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saved_filters_user 
ON saved_filters(tenant_id, user_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_saved_filters_shared 
ON saved_filters(tenant_id, is_shared) WHERE is_deleted = FALSE AND is_shared = TRUE;

-- Filter Subscriptions (for notifications on filter results)
CREATE TABLE IF NOT EXISTS filter_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filter_id UUID NOT NULL REFERENCES saved_filters(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),
    notification_frequency VARCHAR(20) DEFAULT 'DAILY', -- INSTANT, DAILY, WEEKLY
    last_notified_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(filter_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_filter_subscriptions_user 
ON filter_subscriptions(user_id, is_active);

-- Search History (for autocomplete and suggestions)
CREATE TABLE IF NOT EXISTS search_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    user_id UUID NOT NULL REFERENCES users(id),
    query TEXT NOT NULL,
    result_count INTEGER DEFAULT 0,
    execution_time_ms INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_history_user 
ON search_history(user_id, created_at DESC);

-- Create index for faster text search on issues
CREATE INDEX IF NOT EXISTS idx_issues_text_search 
ON issues USING GIN(
    to_tsvector('english', 
        COALESCE(issue_key, '') || ' ' ||
        COALESCE(summary, '') || ' ' || 
        COALESCE(description, '')
    )
);

-- Comments
COMMENT ON TABLE saved_filters IS 'Saved JQL filters for quick access';
COMMENT ON TABLE filter_subscriptions IS 'User subscriptions to filter notifications';
COMMENT ON TABLE search_history IS 'Search query history for analytics and autocomplete';
COMMENT ON COLUMN saved_filters.jql IS 'JQL query string';
COMMENT ON COLUMN saved_filters.is_shared IS 'Whether filter is shared with team';
