-- Migration 003: Create Functions & Triggers
-- Automated timestamp management and helper functions

-- ============================================================================
-- FUNCTION: Auto-update updated_at timestamp
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- TRIGGERS: Apply updated_at to all relevant tables
-- ============================================================================

CREATE TRIGGER trigger_tenants_updated_at
    BEFORE UPDATE ON tenants
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_roles_updated_at
    BEFORE UPDATE ON roles
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_user_tenants_updated_at
    BEFORE UPDATE ON user_tenants
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_projects_updated_at
    BEFORE UPDATE ON projects
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_tasks_updated_at
    BEFORE UPDATE ON tasks
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_task_comments_updated_at
    BEFORE UPDATE ON task_comments
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- FUNCTION: Recalculate task positions within a status column
-- ============================================================================
-- Used after task moves/deletes to normalize positions and prevent gaps
CREATE OR REPLACE FUNCTION recalculate_task_positions(
    p_tenant_id UUID,
    p_project_id UUID,
    p_status VARCHAR(50)
)
RETURNS VOID AS $$
DECLARE
    task_record RECORD;
    new_position INTEGER := 0;
BEGIN
    -- Lock rows to prevent race conditions during reordering
    FOR task_record IN
        SELECT id
        FROM tasks
        WHERE tenant_id = p_tenant_id
          AND project_id = p_project_id
          AND status = p_status
          AND is_deleted = FALSE
        ORDER BY position ASC, created_at ASC
        FOR UPDATE
    LOOP
        UPDATE tasks
        SET position = new_position
        WHERE id = task_record.id;
        
        new_position := new_position + 1;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION recalculate_task_positions IS 'Normalizes task positions within a status column. Call after moves/deletes.';

-- ============================================================================
-- FUNCTION: Log activity helper
-- ============================================================================
CREATE OR REPLACE FUNCTION log_activity(
    p_tenant_id UUID,
    p_user_id UUID,
    p_action VARCHAR(100),
    p_entity_type VARCHAR(50),
    p_entity_id UUID,
    p_metadata JSONB DEFAULT '{}'::JSONB
)
RETURNS UUID AS $$
DECLARE
    log_id UUID;
BEGIN
    INSERT INTO activity_logs (
        tenant_id,
        user_id,
        action,
        entity_type,
        entity_id,
        metadata
    ) VALUES (
        p_tenant_id,
        p_user_id,
        p_action,
        p_entity_type,
        p_entity_id,
        p_metadata
    )
    RETURNING id INTO log_id;
    
    RETURN log_id;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION log_activity IS 'Helper to insert activity logs with validation';

-- Track migration
INSERT INTO schema_migrations (migration_name) VALUES ('003_create_functions.sql');
