-- ============================================================================
-- Migration 014: Comments and Attachments
-- Description: Comments with threading and file attachments
-- ============================================================================

-- Comments (with threading support)
CREATE TABLE IF NOT EXISTS comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    issue_id UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),
    content TEXT NOT NULL,
    parent_comment_id UUID REFERENCES comments(id), -- For threaded replies
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_issue 
ON comments(tenant_id, issue_id, created_at) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_comments_user 
ON comments(user_id, created_at DESC) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_comments_parent 
ON comments(parent_comment_id) WHERE parent_comment_id IS NOT NULL AND is_deleted = FALSE;

-- Full-text search on comments
CREATE INDEX IF NOT EXISTS idx_comments_fulltext 
ON comments USING GIN(to_tsvector('english', content));

-- Attachments (files stored in Cloudflare R2)
CREATE TABLE IF NOT EXISTS attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    issue_id UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    file_url VARCHAR(1000) NOT NULL, -- Cloudflare R2 URL
    file_size BIGINT NOT NULL, -- bytes
    mime_type VARCHAR(100),
    uploaded_by UUID NOT NULL REFERENCES users(id),
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attachments_issue 
ON attachments(tenant_id, issue_id) WHERE is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_attachments_user 
ON attachments(uploaded_by, created_at DESC) WHERE is_deleted = FALSE;

-- Watchers (users watching an issue for notifications)
CREATE TABLE IF NOT EXISTS issue_watchers (
    issue_id UUID NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY(issue_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_watchers_user 
ON issue_watchers(user_id);

-- Comments
COMMENT ON TABLE comments IS 'Comments on issues with threading support';
COMMENT ON TABLE attachments IS 'File attachments stored in Cloudflare R2';
COMMENT ON TABLE issue_watchers IS 'Users watching issues for notifications';
COMMENT ON COLUMN comments.parent_comment_id IS 'For threaded comment replies';
COMMENT ON COLUMN attachments.file_url IS 'Cloudflare R2 public URL';
