# Cloudflare Monorepo Deployment Guide

Complete guide for deploying the Multi-Tenant Project Management System (Monorepo) to Cloudflare Pages and Workers.

## 📋 Prerequisites

- Cloudflare account
- PostgreSQL database (Neon, Supabase, or any provider)
- GitHub repository (for automatic deployments)
- Node.js 22+ installed locally
- npm 10+ installed locally

---

## 🎯 Deployment Options

İki farklı kurulum yöntemi mevcuttur:

1. **Pages + Worker Birlikte (Recommended)** - Tek proje, her şey Pages altında
2. **Pages ve Worker Ayrı** - İki ayrı Cloudflare projesi

---

## ✅ Option 1: Pages + Worker Birlikte (Recommended)

Hem frontend hem API tüm adımlarını tek Cloudflare Pages project'inde çalıştırılır.

### Avantajları

- ✅ Basit kurulum, tek deployment pipeline
- ✅ Düşük maliyet (her şey Pages'te)
- ✅ Hızlı deploy işlemi
- ✅ Kolay yönetim ve monitoring
- ✅ Otomatik skalasyon

### Dezavantajları

- ❌ Frontend ve API'nın ayrı skalasyon imkanı yok
- ❌ Büyük scale projeler için uygun değil

### 📋 Kurulum Adımları

#### Step 1: Yerel Hazırlık

```bash
# Repository klonla
git clone <your-repo-url>
cd tenant-task-saas

# Tüm dependencies yükle
npm run install:all

# Environment ayarla
cp .dev.vars.example .dev.vars

# .dev.vars dosyasını düzenle
nano .dev.vars
# DATABASE_URL, JWT_SECRET vb. ekle

# Database migrations çalıştır
npm run db:migrate

# Tüm paketleri derle
npm run build:all

# Build'i doğrula
npm run verify-build
```

#### Step 2: Cloudflare Dashboard'da Proje Oluştur

1. [Cloudflare Dashboard](https://dash.cloudflare.com) aç
2. **Pages** → **Create a project** → **Connect to Git**
3. GitHub repository'ni seç
4. **Build settings** yapılandır:

```text
Framework preset: None (custom)
Build command: npm ci && npm run build:all
Build output directory: web/dist
Root directory: .
```

5. **Save and Deploy** tıkla

#### Step 3: Environment Variables Ekle

Cloudflare Pages project settings'de:

1. **Settings** → **Environment variables**
2. Aşağıdaki değişkenleri ekle:

| Variable | Value | Environment |
| -------- | ----- | ----------- |
| DATABASE_URL | `postgresql://...` | Production |
| JWT_SECRET | `your-secret-key` | Production |
| JWT_EXPIRES_IN | `7d` | Production |
| NODE_ENV | `production` | Production |
| APP_URL | `your-url` | Production |
| FROM_EMAIL | `resend custom domail your mail` | Production |
| RESEND_API_KEY | `resend.com api key` | Production |

3. **Save** tıkla

#### Step 4: Secrets Ekle (Wrangler CLI ile)

```bash
# Cloudflare'e giriş yap
npx wrangler login

# Pages project adını belirt
npx wrangler pages secret put DATABASE_URL --project-name=tenant-task-saas

npx wrangler pages secret put JWT_SECRET --project-name=tenant-task-saas

npx wrangler pages secret put JWT_EXPIRES_IN --project-name=tenant-task-saas
```

İstenecek değerleri gir.

#### Step 5: Custom Domain Ekle (Opsiyonel)

1. Pages project → **Custom domains**
2. **Set up a custom domain**
3. Domainini gir (ör. `app.yourdomain.com`)
4. DNS configuration talimatlarını takip et

#### Step 6: Test Et

```bash
# Live URL'yi test et
curl https://your-project.pages.dev/api/health

# API endpoint'lerini test et
curl -X POST https://your-project.pages.dev/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password"}'
```

---

## 🔀 Option 2: Pages ve Worker Ayrı (Advanced)

Frontend ve API'nın iki ayrı Cloudflare project'inde olması. Bağımsız skalasyon ve yönetim imkanı.

### Avantajları

- ✅ Frontend ve API bağımsız skalasyon
- ✅ Ayrı ayrı deploy edilebilir
- ✅ Büyük scale projeler için uygun
- ✅ Daha iyi performans kontrolü

### Dezavantajları

- ❌ Daha kompleks kurulum
- ❌ İki ayrı project yönetimi
- ❌ CI/CD pipeline'ı daha karmaşık
- ❌ Biraz daha yüksek maliyet

### 📋 Kurulum Adımları

#### Step 1: Yerel Hazırlık

```bash
# Repository klonla
git clone github.com/onurdrsn/MultiTenant
cd MultiTenant

# Tüm dependencies yükle
npm run install:all

# Environment ayarla
cp .dev.vars.example .dev.vars
nano .dev.vars

# Derle
npm run build:all

# Doğrula
npm run verify-build
```

#### Step 2: PROJECT A - Cloudflare Pages (Frontend)

##### 2.1. Dashboard'da Pages Projesi Oluştur

1. [Cloudflare Dashboard](https://dash.cloudflare.com) aç
2. **Pages** → **Create a project** → **Connect to Git**
3. GitHub repository'ni seç
4. **Build settings:**

```text
Framework preset: None (custom)
Build command: npm ci && npm run build:web
Build output directory: web/dist
Root directory: .
```

5. Project adı: `tenant-task-saas-pages`
6. **Save and Deploy**

##### 2.2. Pages Environment Variables

1. **Settings** → **Environment variables**
2. Frontend için değişkenler:

```text
VITE_API_URL = https://api.yourdomain.com
NODE_ENV = production
```

3. **Save**

#### Step 3: PROJECT B - Cloudflare Workers (Backend API)

##### 3.1. Wrangler ile Workers Project Oluştur

```bash
# Wrangler'i yükle (global)
npm install -g wrangler

# Cloudflare'e giriş yap
wrangler login

# Workers project oluştur
wrangler publish --name tenant-task-saas-api
```

##### 3.2. wrangler-workers.toml Oluştur

Proje root'unda dosya oluştur:

```toml
name = "tenant-task-saas-api"
main = "functions/index.ts"
compatibility_date = "2026-02-07"
compatibility_flags = ["nodejs_compat"]

[build]
command = "npm ci && npm run build:functions"
cwd = "."

[env.production]
name = "tenant-task-saas-api-prod"

[[env.production.routes]]
pattern = "api.yourdomain.com/*"
zone_pattern = "yourdomain.com/*"

[env.staging]
name = "tenant-task-saas-api-staging"

[[env.staging.routes]]
pattern = "api-staging.yourdomain.com/*"
zone_pattern = "yourdomain.com/*"
```

##### 3.3. Workers Build Script Ekle

`package.json`'a ekle:

```json
"scripts": {
  "build:functions": "tsc --project functions/tsconfig.json",
  "deploy:workers": "wrangler deploy --config wrangler-workers.toml",
  "deploy:workers-prod": "wrangler deploy --config wrangler-workers.toml --env production"
}
```

##### 3.4. Workers Secrets Ekle

```bash
# Production
npx wrangler secret put DATABASE_URL --env production

npx wrangler secret put JWT_SECRET --env production

npx wrangler secret put JWT_EXPIRES_IN --env production

# Staging (opsiyonel)
npx wrangler secret put DATABASE_URL --env staging
npx wrangler secret put JWT_SECRET --env staging
npx wrangler secret put JWT_EXPIRES_IN --env staging
```

##### 3.5. Workers Deploy Et

```bash
# Staging'e deploy
wrangler deploy --config wrangler-workers.toml --env staging

# Production'a deploy
wrangler deploy --config wrangler-workers.toml --env production
```

#### Step 4: DNS Configuration

API domain'ini Cloudflare Workers'a işaret et:

1. DNS ayarları / CNAME records:

```text
api.yourdomain.com → tenant-task-saas-api.yourdomain.workers.dev
```

2. Cloudflare'de configure et

#### Step 5: CI/CD - GitHub Actions Güncelle

`.github/workflows/deploy.yml` güncelle:

```yaml
name: Deploy Pages + Workers

on:
  push:
    branches: [main, develop]

jobs:
  deploy-pages:
    name: Deploy to Cloudflare Pages
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Build web
        run: npm run build:web

      - name: Deploy Pages
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          command: pages deploy web/dist --project-name=tenant-task-saas-pages

  deploy-workers:
    name: Deploy to Cloudflare Workers
    runs-on: ubuntu-latest
    needs: deploy-pages
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Build functions
        run: npm run build:functions

      - name: Deploy Workers
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: deploy --config wrangler-workers.toml --env=production
          secrets: |
            DATABASE_URL
            JWT_SECRET
            JWT_EXPIRES_IN
```

#### Step 6: Frontend konfigürasyon

`web/vite.config.ts` güncelleştir:

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL || 'http://localhost:8788',
        changeOrigin: true,
      }
    }
  }
})
```

`web/.env.production` oluştur:

```
VITE_API_URL=https://api.yourdomain.com
```

#### Step 7: Test Et

```bash
# Pages frontend test
curl https://tenant-task-saas-pages.pages.dev

# Workers API test
curl https://api.yourdomain.com/api/health

# Full test
curl -X POST https://api.yourdomain.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password"}'
```

---

## 📊 Karşılaştırma

| Feature | Option 1 (Pages Only) | Option 2 (Pages + Workers) |
|---------|----------------------|--------------------------|
| Kurulum Zorluğu | Kolay ⭐ | Orta ⭐⭐⭐ |
| Deploy Hızı | Hızlı ⭐⭐⭐ | Orta ⭐⭐ |
| Maliyet | Düşük ⭐⭐⭐ | Orta ⭐⭐ |
| Frontend Skalasyon | Sınırlı | İyi ⭐⭐⭐ |
| API Skalasyon | Sınırlı | İyi ⭐⭐⭐ |
| Monitoring | Basit ⭐⭐ | İyi ⭐⭐⭐ |

---

## 🔐 Güvenlik En İyi Uygulamaları

### Secrets Yönetimi

- **Asla commitleme:** `.dev.vars`, `.env` dosyaları
- **GitHub Secrets kullan:** Sensitive values için
- **Cloudflare Dashboard:** Production secrets için
- **Rotate Secrets:** Düzenli olarak
- **Environment ayrımı:** Dev, staging, production

### Environment Variables

**Local Development (.dev.vars):**
```
DATABASE_URL=postgresql://localhost/testdb
JWT_SECRET=dev-secret-key-min-32-chars-here
JWT_EXPIRES_IN=7d
NODE_ENV=development
VITE_API_URL=http://localhost:8788
RESEND_API_KEY=re_123456789
FROM_EMAIL=onboarding@resend.com
APP_URL=http://localhost:5173

```

**Production:**
```
DATABASE_URL=postgresql://prod-host/proddb
JWT_SECRET=<production-secret-from-vault>
JWT_EXPIRES_IN=7d
NODE_ENV=production
VITE_API_URL=https://api.yourdomain.com
RESEND_API_KEY=re_123456789
FROM_EMAIL=no-reply@yourdomain.com
APP_URL=https://yourdomain.com

```

---

## 🗄️ Database Setup

### Neon (Recommended for Cloudflare)

1. [neon.tech](https://neon.tech) hesap oluştur
2. Yeni project oluştur
3. Connection string kopyala (PooledMode)
4. `DATABASE_URL` olarak ekle

### Running Migrations

```bash
# Local'de test etmek için
npm run db:migrate

# Production'a gitmeden önce
npm run db:reset  # Veya kendi migration script'iniz
```

---

## 🔐 JWT Secret Generation

```bash
# Güvenli random secret oluştur (32+ karakter)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Output'u `JWT_SECRET` olarak kullan.

---

## 📊 Monitoring & Troubleshooting

### Build Hataları

**Kontrol Et:**

- Node.js 22+ yüklü mü?
- Dependencies yüklü mü? (`npm ci`)
- Build command doğru mu?

**Çöz:**

```bash
# Cache temizle
npm run clean
npm run install:all
npm run build:all
npm run verify-build
```

### Database Connection Hatası

**Kontrol Et:**

- `DATABASE_URL` formatı doğru mu?
- Database'ye erişim var mı?
- SSL enabled mi?

**Test Et:**

```bash
# Local'de test
cat .dev.vars | grep DATABASE_URL
npm run db:migrate
```

### Environment Variables Çalışmıyor

**Çöz:**

1. Secrets Dashboard'da mı ekli?
2. Variable names doğru mu?
3. Deployment restart ettiniz mi?

```bash
# Secrets kontrol et
npx wrangler pages secret list --project-name=tenant-task-saas
```

---

## 📞 Yardım Kaynakları

- [Cloudflare Pages Docs](https://developers.cloudflare.com/pages)
- [Cloudflare Workers Docs](https://developers.cloudflare.com/workers)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler)
- [GitHub Actions](https://docs.github.com/en/actions)

---

## ✅ Pre-Deployment Kontrol Listesi

- [ ] Database hazır ve migrate'lenmiş
- [ ] Environment variables tanımlı
- [ ] `.dev.vars` gitignore'da
- [ ] Build local'de başarılı
- [ ] Tests geçti
- [ ] Type checking clean
- [ ] Linting clean
- [ ] Production URL hazır
- [ ] DNS records hazır
- [ ] SSL sertifikası aktif
- [ ] Analytics enabled
- [ ] Backups konfigüre edilmiş

---

**İletişim:** Sorularınız için [GitHub Issues](https://github.com) açın.

**Son Güncelleme:** February 16, 2026
