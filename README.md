# Multi-Tenant Project Management System

Modern, Cloudflare Workers-based project management platform with React frontend. Built for speed, scalability, and multi-tenancy.

## 🚀 Tech Stack

### Backend

- **Runtime:** Cloudflare Workers
- **Database:** PostgreSQL via @neondatabase/serverless
- **Auth:** Web Crypto API (JWT + SHA-256)
- **Language:** TypeScript

### Frontend

- **Framework:** React 19 + TypeScript
- **Build Tool:** Vite 7
- **Styling:** Tailwind CSS v4
- **Router:** React Router v7
- **State:** Zustand
- **Icons:** Lucide React

## 📁 Project Structure

```text
MultiTenant/
├── functions/          # Cloudflare Pages Functions (Backend API)
│   ├── api/
│   │   └── auth/      # Authentication endpoints
│   ├── queries/       # Database queries
│   ├── db.ts          # Database connection
│   └── auth-utils.ts  # JWT & password hashing
├── shared/            # Shared validation & domain logic
├── web/               # React frontend
│   └── src/
│       ├── components/ # UI components
│       ├── pages/      # Route pages
│       ├── services/   # API services
│       └── stores/     # Zustand stores
├── wrangler.toml      # Cloudflare configuration
└── .dev.vars          # Local environment variables
```

## 🛠️ Development Setup

### Prerequisites

- Node.js 18+
- PostgreSQL database
- npm or yarn

### 1. Install Dependencies

```bash
# Install root dependencies
npm install

# Install web dependencies
cd web
npm install
cd ..
```

### 2. Environment Variables

Create `.dev.vars` file in project root:

```bash
DATABASE_URL=postgresql://user:password@host:5432/dbname
JWT_SECRET=your-super-secret-key-min-32-chars
JWT_EXPIRES_IN=7d
NODE_ENV=development
```

### 3. Database Setup

Run the SQL migration to create tables:

```sql
-- See database schema in shared/domain/models/
-- Run migrations from your PostgreSQL client
```

### 4. Run Development Servers

#### Option 1: Run Both (Recommended)

```bash
# Terminal 1 - Backend (Cloudflare Workers)
npm run dev

# Terminal 2 - Frontend (Vite)
cd web
npm run dev
```

#### Option 2: Run Separately

**Backend only:**

```bash
npm run dev
# Runs on http://localhost:8788
```

**Frontend only:**

```bash
cd web
npm run dev
# Runs on http://localhost:5173
```

### 5. Access Application

- **Frontend:** [http://localhost:5173](http://localhost:5173)
- **Backend API:** [http://localhost:8788/api](http://localhost:8788/api)

## 🔐 Authentication

### Register

```bash
POST http://localhost:8788/api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePass123",
  "firstName": "John",
  "lastName": "Doe",
  "organizationName": "Acme Inc",
  "organizationSlug": "acme-inc"
}
```

### Login

```bash
POST http://localhost:8788/api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePass123"
}
```

### Get User Info

```bash
GET http://localhost:8788/api/auth/me
Authorization: Bearer YOUR_JWT_TOKEN
```

## 🎨 UI Components

All components use **pure Tailwind CSS** - zero custom CSS:

- **Alert** - 4 variants (info, success, warning, error)
- **Button** - 5 variants with loading states
- **Input** - Error states & validation
- **Card** - Composed card components

## 📦 Build for Production

### Frontend Build

```bash
cd web
npm run build
# Output: web/dist/
```

### Backend Build

```bash
npm run build:shared
# Compiles TypeScript in shared/
```

## 🚀 Deployment

See [CLOUDFLARE-DEPLOYMENT.md](./CLOUDFLARE-DEPLOYMENT.md) for detailed deployment instructions.

**Quick Deploy:**

```bash
# Login to Cloudflare
npx wrangler login

# Deploy
npx wrangler pages deploy web/dist
```

## 🔧 Available Scripts

### Root Level

- `npm run dev` - Start backend dev server
- `npm run build:shared` - Build shared package
- `npm run build:all` - Build all packages

### Web Directory (cd web)

- `npm run dev` - Start frontend dev server
- `npm run build` - Build production bundle
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## 🗄️ Database Schema

Key tables:

- `users` - User accounts
- `tenants` - Organizations
- `user_tenants` - User-organization relationships
- `roles` - User roles (OWNER, ADMIN, MEMBER)
- `projects` - Projects
- `tasks` - Tasks within projects

## 🔐 Security Features

- **Password Hashing:** SHA-256 via Web Crypto API
- **JWT Authentication:** HMAC-SHA256 signed tokens
- **Multi-tenancy:** Row-level tenant isolation
- **CORS:** Configured in middleware
- **Input Validation:** Shared validation schemas

## 🎯 Key Features

- ✅ Multi-tenant architecture
- ✅ JWT authentication
- ✅ Cloudflare Workers compatible
- ✅ PostgreSQL via HTTP
- ✅ Modern React UI
- ✅ Pure Tailwind CSS
- ✅ TypeScript throughout
- ✅ Responsive design

## 📝 License

MIT

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing`)
5. Open Pull Request

## 📧 Support

For issues and questions, please open a GitHub issue.
