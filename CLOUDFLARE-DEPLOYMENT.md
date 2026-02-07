# Cloudflare Pages Deployment Guide

Complete guide for deploying the Multi-Tenant Project Management System to Cloudflare Pages.

## 📋 Prerequisites

- Cloudflare account
- PostgreSQL database (Neon, Supabase, or any provider)
- GitHub repository (for automatic deployments)

## 🚀 Quick Deploy

### Method 1: Wrangler CLI (Recommended)

```bash
# 1. Install Wrangler globally (if not already)
npm install -g wrangler

# 2. Login to Cloudflare
npx wrangler login

# 3. Build frontend
cd web
npm run build

# 4. Deploy
cd ..
npx wrangler pages deploy web/dist --project-name=multitenant-pm

# 5. Set environment variables
npx wrangler pages secret put DATABASE_URL
npx wrangler pages secret put JWT_SECRET
npx wrangler pages secret put JWT_EXPIRES_IN
```

### Method 2: Cloudflare Dashboard

1. **Connect Repository**
   - Go to [Cloudflare Dashboard](https://dash.cloudflare.com)
   - Navigate to Pages
   - Click "Create a project"
   - Connect your GitHub repository

2. **Configure Build Settings**
   ```
   Framework preset: Vite
   Build command: cd web && npm run build
   Build output directory: web/dist
   Root directory: (leave empty)
   ```

3. **Environment Variables**
   
   Add in Pages project → Settings → Environment variables:
   
   **Production:**
   ```
   DATABASE_URL=postgresql://user:pass@host:5432/dbname
   JWT_SECRET=your-production-secret-key-min-32-chars
   JWT_EXPIRES_IN=7d
   NODE_ENV=production
   ```

4. **Deploy**
   - Save configuration
   - Trigger deployment
   - Wait for build to complete

## 🗄️ Database Setup

### Option 1: Neon (Recommended for Cloudflare)

1. Create account at [neon.tech](https://neon.tech)
2. Create new project
3. Copy connection string
4. Use in `DATABASE_URL` environment variable

### Option 2: Supabase

1. Create project at [supabase.com](https://supabase.com)
2. Go to Settings → Database
3. Copy "Connection string" (Pooler mode)
4. Use in `DATABASE_URL`

### Option 3: Your Own PostgreSQL

Ensure your database:
- Is accessible via HTTP/HTTPS (for Cloudflare Workers)
- Uses connection pooling
- Has SSL enabled

## 📝 Database Migration

Run SQL migrations before deploying:

```sql
-- Create tables (see shared/domain/models for full schema)

CREATE TABLE users (
    id UUID PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE tenants (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ... (add remaining tables)
```

## 🔐 Security Configuration

### JWT Secret Generation

```bash
# Generate a secure random secret
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Use the output as your `JWT_SECRET`.

### Environment Variable Security

- **Never commit** `.dev.vars` or `.env` files
- Use Cloudflare Dashboard or Wrangler CLI to set secrets
- Rotate secrets regularly
- Use different secrets for staging/production

## 🌍 Custom Domain

1. **Add Domain in Cloudflare Pages**
   - Pages project → Custom domains
   - Click "Set up a custom domain"
   - Enter your domain (e.g., `app.yourdomain.com`)

2. **DNS Configuration**
   - Cloudflare will provide a CNAME record
   - Add it to your DNS settings
   - Wait for DNS propagation (~5 minutes)

3. **SSL/TLS**
   - Automatic with Cloudflare
   - Certificate provisioned automatically
   - Force HTTPS enabled by default

## 🔧 Advanced Configuration

### Custom Build Command

If you need custom build steps, update `wrangler.toml`:

```toml
[build]
command = "npm run build:all"
```

### Node.js Compatibility

Already configured in `wrangler.toml`:

```toml
compatibility_flags = ["nodejs_compat"]
```

### Functions Configuration

Functions are auto-detected from `functions/` directory. No additional config needed.

## 🚦 Deployment Workflow

### Automatic Deployments (GitHub)

Every push to `main` branch triggers:
1. Cloudflare pulls latest code
2. Runs build command
3. Deploys to production
4. Updates live URL

### Preview Deployments

Every PR creates a preview deployment:
- Unique URL per PR
- Test before merging
- Auto-cleanup when PR closed

### Manual Deployments

```bash
# Deploy specific branch
npx wrangler pages deploy web/dist --branch=staging

# Deploy with custom project name
npx wrangler pages deploy web/dist --project-name=my-app
```

## 🐛 Troubleshooting

### Build Fails

**Check:**
- Node.js version (use 18+)
- All dependencies installed
- Build command is correct

**Fix:**
```bash
# Clear cache and rebuild
rm -rf node_modules web/node_modules
npm install
cd web && npm install && npm run build
```

### Database Connection Issues

**Verify:**
- `DATABASE_URL` is correctly formatted
- Database allows connections from Cloudflare IPs
- SSL is enabled if required

**Test locally:**
```bash
# Add to .dev.vars
DATABASE_URL=your-connection-string

# Run dev server
npm run dev
```

### Environment Variables Not Working

**Solutions:**
1. Use `npx wrangler pages secret put` for secrets
2. Restart deployment after adding variables
3. Check variable names match exactly

### Functions Not Working

**Check:**
- Functions are in `functions/` directory
- File structure matches API routes
- No syntax errors in TypeScript

## 📊 Monitoring

### Cloudflare Analytics

- Pages dashboard shows:
  - Request count
  - Bandwidth usage
  - Error rates
  - Cache hit ratio

### Logs

```bash
# View real-time logs
npx wrangler pages deployment tail

# Filter by status
npx wrangler pages deployment tail --status=error
```

### Performance

Monitor in Cloudflare Dashboard:
- Time to First Byte (TTFB)
- Core Web Vitals
- Geographic performance

## 💰 Pricing

**Cloudflare Pages:**
- Free tier: Unlimited requests
- Paid plan: $20/month for advanced features

**Database (Neon):**
- Free tier: 0.5GB storage
- Pro: Starting at $19/month

## 🔄 CI/CD Integration

### GitHub Actions Example

```yaml
name: Deploy to Cloudflare Pages

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18
      
      - name: Install dependencies
        run: npm install
      
      - name: Build
        run: cd web && npm run build
      
      - name: Deploy
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          command: pages deploy web/dist --project-name=multitenant-pm
```

## 📞 Support

- **Cloudflare Docs:** https://developers.cloudflare.com/pages
- **Community:** https://community.cloudflare.com
- **Discord:** Cloudflare Developers

## ✅ Deployment Checklist

- [ ] Database created and accessible
- [ ] SQL migrations executed
- [ ] Environment variables set
- [ ] Frontend builds successfully
- [ ] Custom domain configured (optional)
- [ ] SSL certificate active
- [ ] Test all API endpoints
- [ ] Monitor logs for errors
- [ ] Set up automatic deployments
- [ ] Configure preview deployments

---

**Deploy Time:** ~5 minutes  
**First deployment:** ~10 minutes (includes setup)

For local development, see [README.md](./README.md).
