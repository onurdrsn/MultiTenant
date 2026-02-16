# Cloudflare Worker Build Configuration

Monorepo projesi için Cloudflare Pages ve Workers dağıtım yapılandırması.

## 🔧 Build Komutları

### Build command

```bash
npm ci && npm run build:all
```

### Deploy command

```bash
wrangler pages deploy web/dist --project-name=tenant-task-saas
```

### Version command

```bash
wrangler --version
```

### Root directory

```
.
```

---

## 🚀 Deployment Seçenekleri

### Option 1: Pages + Worker Birlikte (Recommended)

Hem frontend hem API tüm adımlarını tek Cloudflare Pages project'inde çalıştırılır.

**Kurulum:**
1. Yerel repoyu klonla
2. Dependencies yükle: `npm run install:all`
3. Environment setup: `cp .dev.vars.example .dev.vars`
4. Database migrations: `npm run db:migrate`
5. Build: `npm run build:all`
6. Cloudflare Dashboard'da git repo bağla
7. Build settings:
   - Command: `npm ci && npm run build:all`
   - Output: `web/dist`
   - Root: `.`
8. Environment variables ekle
9. Deploy

**Avantajlar:**
- Kolay kurulum
- Tek pipeline
- Düşük maliyet

---

### Option 2: Pages + Worker Ayrı (Advanced)

Frontend ve API'nın iki ayrı Cloudflare project'inde olması.

**Kurulum:**
1. Pages project: Frontend derle ve deploy et
2. Workers project: API'yi ayrı olarak deploy et
3. DNS: API'yi Workers'a işaret et
4. Environment: Frontend'i API'ye bağla

**Avantajlar:**
- Bağımsız skalasyon
- Ayrı deploy
- Daha iyi kontrol

---

## 📝 Önemli Notlar

- Build command: Root directory'de çalışarak tüm monorepo paketlerini derler
- Deploy command: `web/dist` output dizinini Cloudflare Pages'e yükler
- Root directory: Monorepo'nun kök dizini
- Version command: Wrangler sürümünü kontrol etmek için kullanılır

Bu yapılandırma `wrangler.toml` dosyasında da tanımlıdır ve GitHub Actions workflow'unda otomatik olarak çalıştırılır.

---

## 🔗 İlgili Dokümantasyon

- [README.md](./README.md) - Proje ana dokümantasyonu
- [CLOUDFLARE-DEPLOYMENT.md](./CLOUDFLARE-DEPLOYMENT.md) - Detaylı deployment kılavuzu

