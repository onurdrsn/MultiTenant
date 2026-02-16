-- Migration: Add User Invitations Table
-- This enables tracking of pending invitations with expiry

CREATE TABLE IF NOT EXISTS user_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    role_id UUID NOT NULL REFERENCES roles(id),
    invited_by UUID NOT NULL REFERENCES users(id),
    status VARCHAR(20) DEFAULT 'PENDING' NOT NULL,
    token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    accepted_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE,
    CONSTRAINT invitations_status_check CHECK (status IN ('PENDING', 'ACCEPTED', 'EXPIRED', 'CANCELLED'))
);

-- Create partial unique index (only for non-deleted records)
CREATE UNIQUE INDEX invitations_unique_email_tenant 
ON user_invitations(tenant_id, email) 
WHERE is_deleted = FALSE;

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_invitations_tenant ON user_invitations(tenant_id) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_invitations_token ON user_invitations(token) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_invitations_status ON user_invitations(status) WHERE is_deleted = FALSE;

-- Comments
COMMENT ON TABLE user_invitations IS 'Tracks user invitations with pending/accepted status';
COMMENT ON COLUMN user_invitations.status IS 'PENDING: awaiting acceptance, ACCEPTED: user created, EXPIRED: past expiry date, CANCELLED: manually cancelled';
COMMENT ON COLUMN user_invitations.token IS 'Unique token for invitation link verification';
COMMENT ON COLUMN user_invitations.expires_at IS 'Invitation expiry timestamp (typically 7 days from creation)';
