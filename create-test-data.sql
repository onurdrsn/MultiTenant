-- Quick Test Data Script
-- Run this in your Neon database console to create test issues

-- First, get your IDs (replace these with actual values from your database)
-- Run these queries first to get the IDs:

-- SELECT id FROM tenants WHERE slug = 'your-org-slug' LIMIT 1;
-- SELECT id FROM users WHERE email = 'onurdrsn55@outlook.com.tr' LIMIT 1;
-- SELECT id FROM projects WHERE is_deleted = FALSE LIMIT 1;
-- SELECT id FROM issue_types WHERE name = 'Task' LIMIT 1;
-- SELECT id FROM issue_statuses WHERE name = 'TODO' LIMIT 1;
-- SELECT id FROM issue_statuses WHERE name = 'IN_PROGRESS' LIMIT 1;
-- SELECT id FROM issue_statuses WHERE name = 'DONE' LIMIT 1;

-- Then replace the UUIDs below and run:

DO $$
DECLARE
    v_tenant_id UUID := '5c09d71b-db43-4e69-8979-9d6de185836c'; -- Your tenant ID from search logs
    v_user_id UUID := '18d0b1ef-ba58-4183-bce5-4b97a24a1949'; -- Get from: SELECT id FROM users WHERE email = 'onurdrsn55@outlook.com.tr'
    v_project_id UUID := 'b927bf89-9f38-46d6-8e32-c360cdfd0828'; -- Get from: SELECT id FROM projects WHERE tenant_id = v_tenant_id LIMIT 1
    v_task_type_id UUID := '1545ea15-a562-4f7e-b027-427bce177ce6'; -- Get from: SELECT id FROM issue_types WHERE name = 'Task'
    v_bug_type_id UUID := '1545ea15-a562-4f7e-b027-427bce177ce6'; -- Get from: SELECT id FROM issue_types WHERE name = 'Bug'
    v_todo_status_id UUID := '1545ea15-a562-4f7e-b027-427bce177ce6'; -- Get from: SELECT id FROM issue_statuses WHERE name = 'TODO'
    v_progress_status_id UUID := '1545ea15-a562-4f7e-b027-427bce177ce6'; -- Get from: SELECT id FROM issue_statuses WHERE name = 'IN_PROGRESS'
    v_done_status_id UUID := '1545ea15-a562-4f7e-b027-427bce177ce6'; -- Get from: SELECT id FROM issue_statuses WHERE name = 'DONE'
    v_issue_number INTEGER;
BEGIN
    -- Create 5 TODO issues
    FOR i IN 1..5 LOOP
        v_issue_number := get_next_issue_number(v_tenant_id, v_project_id);
        
        INSERT INTO issues (
            tenant_id, project_id, issue_key, issue_number,
            summary, description, issue_type_id, status_id,
            priority, assignee_id, reporter_id, created_by
        ) VALUES (
            v_tenant_id, v_project_id, 
            'PROJ-' || v_issue_number, v_issue_number,
            'Test TODO Issue ' || i,
            'This is a test issue for search testing - TODO status',
            v_task_type_id, v_todo_status_id,
            CASE WHEN i % 3 = 0 THEN 'HIGH' WHEN i % 2 = 0 THEN 'MEDIUM' ELSE 'LOW' END,
            v_user_id, v_user_id, v_user_id
        );
    END LOOP;
    
    -- Create 3 IN_PROGRESS issues
    FOR i IN 1..3 LOOP
        v_issue_number := get_next_issue_number(v_tenant_id, v_project_id);
        
        INSERT INTO issues (
            tenant_id, project_id, issue_key, issue_number,
            summary, description, issue_type_id, status_id,
            priority, assignee_id, reporter_id, created_by
        ) VALUES (
            v_tenant_id, v_project_id,
            'PROJ-' || v_issue_number, v_issue_number,
            'Test IN_PROGRESS Issue ' || i,
            'This is a test issue for search testing - IN_PROGRESS status',
            v_bug_type_id, v_progress_status_id,
            'HIGH', v_user_id, v_user_id, v_user_id
        );
    END LOOP;
    
    -- Create 2 DONE issues
    FOR i IN 1..2 LOOP
        v_issue_number := get_next_issue_number(v_tenant_id, v_project_id);
        
        INSERT INTO issues (
            tenant_id, project_id, issue_key, issue_number,
            summary, description, issue_type_id, status_id,
            priority, reporter_id, created_by, resolved_at
        ) VALUES (
            v_tenant_id, v_project_id,
            'PROJ-' || v_issue_number, v_issue_number,
            'Test DONE Issue ' || i,
            'This is a test issue for search testing - DONE status',
            v_task_type_id, v_done_status_id,
            'MEDIUM', v_user_id, v_user_id, NOW()
        );
    END LOOP;
    
    RAISE NOTICE 'Created 10 test issues successfully!';
END $$;

-- Verify the issues were created
SELECT 
    issue_key, 
    summary, 
    s.name as status,
    priority,
    created_at
FROM issues i
JOIN issue_statuses s ON i.status_id = s.id
WHERE i.tenant_id = '5c09d71b-db43-4e69-8979-9d6de185836c'
  AND i.is_deleted = FALSE
ORDER BY i.created_at DESC
LIMIT 20;
