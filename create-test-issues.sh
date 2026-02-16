#!/bin/bash
# Create test issues via API - READY TO RUN!

API_URL="http://localhost:8788"
EMAIL="onurdrsn55@outlook.com.tr"
PASSWORD="1230055Onurx."

echo "🔐 Logging in..."
LOGIN_RESPONSE=$(curl -s -X POST "$API_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")

TOKEN=$(echo $LOGIN_RESPONSE | jq -r '.data.token // empty')

if [ -z "$TOKEN" ]; then
  echo "❌ Login failed!"
  exit 1
fi

echo "✅ Logged in successfully"

# Your IDs from database
PROJECT_ID="b927bf89-9f38-46d6-8e32-c360cdfd0828"
TASK_TYPE_ID="f32c1a60-a6ab-49c7-9db2-336cb853b6db"
USER_ID="18d0b1ef-ba58-4183-bce5-4b97a24a1949"

# Status IDs
TODO_STATUS_ID="631a77eb-594a-4c72-b9b8-3e96ade017f5"
PROGRESS_STATUS_ID="158a0275-5286-4ba4-ab15-eb632f2de92e"
REVIEW_STATUS_ID="1545ea15-a562-4f7e-b027-427bce177ce6"
DONE_STATUS_ID="eb62c0f6-c5a0-4058-b4ee-905847e28852"

echo ""
echo "📝 Creating test issues..."
echo ""

# Create 3 TODO issues
for i in {1..3}; do
  echo "Creating TODO issue $i..."
  RESPONSE=$(curl -s -X POST "$API_URL/api/v2/issues" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
      \"projectId\": \"$PROJECT_ID\",
      \"summary\": \"Test TODO Issue $i - Search Testing\",
      \"description\": \"This is test issue $i for verifying JQL search functionality. Status: TODO\",
      \"issueTypeId\": \"$TASK_TYPE_ID\",
      \"statusId\": \"$TODO_STATUS_ID\",
      \"priority\": \"HIGH\",
      \"reporterId\": \"$USER_ID\"
    }")
  
  if echo "$RESPONSE" | jq -e '.success' > /dev/null 2>&1; then
    ISSUE_KEY=$(echo "$RESPONSE" | jq -r '.data.issue.issue_key')
    echo "  ✅ Created: $ISSUE_KEY"
  else
    echo "  ❌ Failed: $(echo "$RESPONSE" | jq -r '.error // "Unknown error"')"
  fi
done

# Create 2 IN_PROGRESS issues
for i in {1..2}; do
  echo "Creating IN_PROGRESS issue $i..."
  RESPONSE=$(curl -s -X POST "$API_URL/api/v2/issues" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
      \"projectId\": \"$PROJECT_ID\",
      \"summary\": \"Test IN_PROGRESS Issue $i - Search Testing\",
      \"description\": \"This is test issue $i for verifying JQL search functionality. Status: IN_PROGRESS\",
      \"issueTypeId\": \"$TASK_TYPE_ID\",
      \"statusId\": \"$PROGRESS_STATUS_ID\",
      \"priority\": \"MEDIUM\",
      \"reporterId\": \"$USER_ID\",
      \"assigneeId\": \"$USER_ID\"
    }")
  
  if echo "$RESPONSE" | jq -e '.success' > /dev/null 2>&1; then
    ISSUE_KEY=$(echo "$RESPONSE" | jq -r '.data.issue.issue_key')
    echo "  ✅ Created: $ISSUE_KEY"
  else
    echo "  ❌ Failed: $(echo "$RESPONSE" | jq -r '.error // "Unknown error"')"
  fi
done

# Create 2 IN_REVIEW issues
for i in {1..2}; do
  echo "Creating IN_REVIEW issue $i..."
  RESPONSE=$(curl -s -X POST "$API_URL/api/v2/issues" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
      \"projectId\": \"$PROJECT_ID\",
      \"summary\": \"Test IN_REVIEW Issue $i - Search Testing\",
      \"description\": \"This is test issue $i for verifying JQL search functionality. Status: IN_REVIEW\",
      \"issueTypeId\": \"$TASK_TYPE_ID\",
      \"statusId\": \"$REVIEW_STATUS_ID\",
      \"priority\": \"LOW\",
      \"reporterId\": \"$USER_ID\",
      \"assigneeId\": \"$USER_ID\"
    }")
  
  if echo "$RESPONSE" | jq -e '.success' > /dev/null 2>&1; then
    ISSUE_KEY=$(echo "$RESPONSE" | jq -r '.data.issue.issue_key')
    echo "  ✅ Created: $ISSUE_KEY"
  else
    echo "  ❌ Failed: $(echo "$RESPONSE" | jq -r '.error // "Unknown error"')"
  fi
done

# Create 1 DONE issue
echo "Creating DONE issue..."
RESPONSE=$(curl -s -X POST "$API_URL/api/v2/issues" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"projectId\": \"$PROJECT_ID\",
    \"summary\": \"Test DONE Issue - Search Testing\",
    \"description\": \"This is a completed test issue for verifying JQL search functionality. Status: DONE\",
    \"issueTypeId\": \"$TASK_TYPE_ID\",
    \"statusId\": \"$DONE_STATUS_ID\",
    \"priority\": \"HIGH\",
    \"reporterId\": \"$USER_ID\"
  }")

if echo "$RESPONSE" | jq -e '.success' > /dev/null 2>&1; then
  ISSUE_KEY=$(echo "$RESPONSE" | jq -r '.data.issue.issue_key')
  echo "  ✅ Created: $ISSUE_KEY"
else
  echo "  ❌ Failed: $(echo "$RESPONSE" | jq -r '.error // "Unknown error"')"
fi

echo ""
echo "🎉 Done! Created 8 test issues."
echo ""
echo "Now try these JQL queries in the search UI:"
echo "  status = \"To Do\"           → Should find 3 issues"
echo "  status = \"In Progress\"     → Should find 2 issues"
echo "  status = \"In Review\"       → Should find 2 issues"
echo "  status = \"Done\"            → Should find 1 issue"
echo "  priority = \"HIGH\"          → Should find 4 issues"
echo "  assignee = currentUser()   → Should find 4 issues (assigned to you)"
echo ""
