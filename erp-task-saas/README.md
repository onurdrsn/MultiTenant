# Multi-Tenant ERP Task Management SaaS

Production-grade task and project management system with strict multi-tenant isolation, role-based permissions, and enterprise-ready architecture.

## 🎯 Product Overview

Real, production-ready SaaS for managing tasks and projects across multiple organizations. Built with:

- **Multi-tenant architecture** with database-level isolation
- **Role-based access control** (OWNER, ADMIN, MEMBER)
- **Granular permissions** enforced at backend
- **Kanban-style task management** with drag-drop
- **Immutable activity logging** for compliance
- **PostgreSQL** with transaction-safe operations

## 🏗️ Architecture

```
erp-task-saas/
├── erp-core/          # Shared domain logic (permissions, validation)
├── erp-api/           # Backend (Netlify Functions + PostgreSQL)
├── erp-ui/            # Frontend (React + TypeScript)
├── migrations/        # Database migration scripts
└── scripts/           # Database management tools
```

### Monorepo Structure

- **erp-core**: Shared between frontend and backend
  - Permission enums and role mappings
  - Domain validation logic
  - Authorization helpers (no HTTP, DB, or UI)

- **erp-api**: Backend API (Netlify Functions)
  - JWT-based authentication
  - Tenant resolution middleware
  - Permission-enforced endpoints
  - Raw SQL queries (no ORM)

- **erp-ui**: Frontend application
  - ERP-style layout (sidebar + topbar)
  - Table and form-oriented UI
  - State management with stores
  - Service layer for API calls

## 🗄️ Database Design

### Core Principles

1. **Tenant Isolation**: Every table includes `tenant_id` with composite indexes
2. **Soft Deletes**: `is_deleted` flag instead of hard deletes
3. **UUID Primary Keys**: Prevents enumeration attacks
4. **Audit Trail**: Immutable activity logs with JSONB metadata
5. **Transaction Safety**: Position recalculation and task moves in transactions

### Tables

- `tenants` - Organizations
- `users` - Global user accounts
- `user_tenants` - User membership with roles
- `roles` / `permissions` / `role_permissions` - Permission system
- `projects` - Project containers
- `tasks` - Task items with kanban positioning
- `task_comments` - Threaded comments
- `activity_logs` - Immutable audit trail

## 🔐 Permission System

### Roles

- **OWNER**: Full access, cannot be removed
- **ADMIN**: User and project management
- **MEMBER**: Task management on assigned items

### Permission Categories

- `USER_*` - User management
- `PROJECT_*` - Project CRUD and archiving
- `TASK_*` - Task operations, assignment, commenting
- `SETTINGS_UPDATE` - Organization settings
- `ACTIVITY_VIEW_ALL` - Full audit access
- `ADMIN_PANEL_ACCESS` - Admin interface

Permissions are checked in middleware **before** any mutation.

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- npm or yarn

### Installation

```bash
# Clone and install dependencies
cd erp-task-saas
npm install

# Set up environment
cp .env.example .env
# Edit .env with your database credentials

# Create database
createdb erp_task_saas

# Run migrations
npm run db:migrate
```

### Development

```bash
# Reset database (DEVELOPMENT ONLY)
npm run db:reset

# Run migrations
npm run db:migrate

# Start API (Netlify Functions)
npm run dev:api

# Start UI (in another terminal)
npm run dev:ui
```

## 📊 Database Migrations

Migrations are pure SQL files in `migrations/` directory:

- `001_initial_schema.sql` - Core tables and indexes
- `002_seed_roles_permissions.sql` - Permission system seed data
- `003_create_functions.sql` - Stored procedures and triggers

### Migration Commands

```bash
# Run pending migrations
npm run db:migrate

# Reset database (drops all tables)
npm run db:reset

# Seed development data
npm run db:seed
```

## 🔒 Security

### Multi-Tenant Isolation

- All queries MUST include `tenant_id` filter
- Composite indexes enforce tenant-scoped queries
- Middleware validates tenant access on every request

### Authentication

JWT tokens contain:
- `user_id`
- `tenant_id`
- `role`

Never trust frontend input. All authorization happens in backend.

### Activity Logging

- Append-only table (never UPDATE or DELETE)
- JSONB metadata for full change context
- Automatic logging via stored functions

## 🧪 Testing

### Verification Tests

```bash
# Test tenant isolation
psql $DATABASE_URL -f tests/verify-tenant-isolation.sql

# Test permission resolution
psql $DATABASE_URL -f tests/verify-permissions.sql

# Test soft deletes
psql $DATABASE_URL -f tests/verify-soft-delete.sql
```

## 📦 Production Deployment

### Environment Variables

```
DATABASE_URL=postgresql://user:pass@host:5432/dbname
JWT_SECRET=your-production-secret
NODE_ENV=production
```

### Database Setup

```bash
# On production database
npm run db:migrate
```

### Netlify Deployment

```bash
# Build and deploy
npm run build:api
npm run build:ui
netlify deploy --prod
```

## 🚫 Anti-Patterns Avoided

- ❌ Cross-tenant data access
- ❌ Frontend-only authorization
- ❌ ORM magic and hidden queries
- ❌ Hardcoded role checks in UI
- ❌ Demo shortcuts or placeholder components
- ❌ Fake data or non-functional buttons

## 📝 Development Guidelines

### Backend Rules

1. Every request must resolve `tenant_id`
2. Every SQL query must include `tenant_id`
3. Permission check before any mutation
4. Use transactions for multi-step operations
5. No ORM - explicit SQL only

### Frontend Rules

1. Dense, information-rich layouts
2. Neutral color palette (ERP discipline)
3. Clear action buttons and forms
4. Handle loading and error states
5. No dead code or dummy components

## 🛠️ Technology Stack

- **Backend**: Netlify Functions + TypeScript
- **Database**: PostgreSQL 14+
- **Frontend**: React + TypeScript + Vite
- **Auth**: JWT
- **State**: Custom stores
- **Styling**: Vanilla CSS (no Tailwind for ERP look)

## 📚 Additional Resources

- [Permission System Design](docs/permissions.md)
- [Migration Guide](docs/migrations.md)
- [API Documentation](docs/api.md)
- [Frontend Architecture](docs/frontend.md)

## 🤝 Contributing

This is a production-grade project. All contributions must:
- Include tests
- Follow security guidelines
- Maintain backward compatibility
- Include migration scripts for schema changes

## 📄 License

Proprietary - Internal Use Only
