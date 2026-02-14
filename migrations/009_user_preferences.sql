-- Migration 009: User Preferences
-- Store user-specific settings (language, theme, timezone, notification preferences)

-- ============================================================================
-- USER PREFERENCES TABLE
-- ============================================================================

CREATE TABLE user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    
    -- Display preferences
    language VARCHAR(10) DEFAULT 'en', -- 'en', 'tr', 'es', 'fr', 'de'
    theme VARCHAR(20) DEFAULT 'system', -- 'light', 'dark', 'system'
    timezone VARCHAR(50) DEFAULT 'UTC', -- e.g., 'Europe/Istanbul', 'America/New_York'
    
    -- Notification preferences
    email_notifications BOOLEAN DEFAULT TRUE,
    task_notifications BOOLEAN DEFAULT TRUE,
    invite_notifications BOOLEAN DEFAULT TRUE,
    
    -- Timestamps
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX idx_user_preferences_user 
  ON user_preferences(user_id);

-- ============================================================================
-- TRIGGER: Auto-update updated_at
-- ============================================================================

CREATE OR REPLACE FUNCTION update_user_preferences_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_user_preferences_updated
    BEFORE UPDATE ON user_preferences
    FOR EACH ROW
    EXECUTE FUNCTION update_user_preferences_timestamp();

-- ============================================================================
-- MIGRATION TRACKING
-- ============================================================================

INSERT INTO schema_migrations (migration_name) 
VALUES ('009_user_preferences.sql')
ON CONFLICT (migration_name) DO NOTHING;

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE user_preferences IS 
  'User-specific preferences for UI, language, timezone, and notifications';

COMMENT ON COLUMN user_preferences.theme IS 
  'UI theme preference: light, dark, or system (follows OS setting)';

COMMENT ON COLUMN user_preferences.timezone IS 
  'User timezone for displaying dates/times in their local time';
