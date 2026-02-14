-- Migration 008: Notifications System
-- In-app and email notifications for task assignments and updates

-- ============================================================================
-- NOTIFICATIONS TABLE
-- ============================================================================

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Notification details
    type VARCHAR(50) NOT NULL, -- 'TASK_ASSIGNED', 'TASK_UPDATED', 'COMMENT_ADDED', 'MENTION', 'INVITE_RECEIVED'
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    
    -- Related entity
    entity_type VARCHAR(50), -- 'TASK', 'PROJECT', 'COMMENT', 'INVITATION'
    entity_id UUID,
    action_url VARCHAR(500), -- URL to navigate when clicked
    
    -- Read status
    is_read BOOLEAN DEFAULT FALSE,
    read_at TIMESTAMP WITH TIME ZONE,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    is_deleted BOOLEAN DEFAULT FALSE
);

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================

-- Primary query: Get user's unread notifications
CREATE INDEX idx_notifications_user_unread 
  ON notifications(user_id, is_read, created_at DESC) 
  WHERE is_deleted = FALSE;

-- Tenant isolation
CREATE INDEX idx_notifications_tenant 
  ON notifications(tenant_id) 
  WHERE is_deleted = FALSE;

-- Entity lookups
CREATE INDEX idx_notifications_entity 
  ON notifications(entity_type, entity_id) 
  WHERE is_deleted = FALSE;

-- Created date for pagination
CREATE INDEX idx_notifications_created 
  ON notifications(created_at DESC);

-- ============================================================================
-- MIGRATION TRACKING
-- ============================================================================

INSERT INTO schema_migrations (migration_name) 
VALUES ('008_notifications.sql')
ON CONFLICT (migration_name) DO NOTHING;

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE notifications IS 
  'Stores in-app notifications for users. Triggered by task assignments, comments, mentions, etc.';

COMMENT ON COLUMN notifications.type IS 
  'Notification type: TASK_ASSIGNED, TASK_UPDATED, COMMENT_ADDED, MENTION, INVITE_RECEIVED';

COMMENT ON COLUMN notifications.action_url IS 
  'Relative URL to navigate to when notification is clicked, e.g., /tasks/123';
