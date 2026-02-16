.PHONY: help install clean build build-shared build-web build-pages build-worker build-pages-worker dev dev-pages dev-worker dev-pages-worker dev-watch web test lint verify preview deploy deploy-pages deploy-web deploy-worker deploy-pages-worker deploy-prod migrate migrate-reset format status install-global env-setup

# Color output
CYAN := \033[0;36m
GREEN := \033[0;32m
YELLOW := \033[0;33m
RED := \033[0;31m
NC := \033[0m # No Color

# Project paths and wrangler configs
WEB_DIR := web
SHARED_DIR := shared
FUNCTIONS_DIR := functions
WORKER_CONFIG := wrangler.toml
PAGES_CONFIG := $(WEB_DIR)/wrangler.toml
WORKER_DEV_PORT := 8788

help: ## Display this help screen
	@echo "$(CYAN)Monorepo Build Management$(NC)"
	@echo "$(CYAN)=========================$(NC)\n"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  $(GREEN)%-20s$(NC) %s\n", $$1, $$2}'
	@echo "\n$(CYAN)Examples:$(NC)"
	@echo "  make install     # Install all dependencies"
	@echo "  make build       # Build entire monorepo"
	@echo "  make dev         # Start development servers"
	@echo "  make deploy      # Deploy to Cloudflare Pages"

install: ## Install all dependencies
	@echo "$(CYAN)Installing dependencies...$(NC)"
	@npm ci
	@cd $(SHARED_DIR) && npm ci
	@cd $(WEB_DIR) && npm ci
	@echo "$(GREEN)✓ Dependencies installed$(NC)"

clean: ## Clean all build artifacts
	@echo "$(CYAN)Cleaning build artifacts...$(NC)"
	@rm -rf $(SHARED_DIR)/dist $(WEB_DIR)/dist .wrangler $(FUNCTIONS_DIR)/.wrangler node_modules $(SHARED_DIR)/node_modules $(WEB_DIR)/node_modules
	@npm cache clean --force || true
	@echo "$(GREEN)✓ Clean complete$(NC)"

build: ## Build entire monorepo
	@echo "$(CYAN)Building monorepo...$(NC)"
	@npm run build:all
	@echo "$(GREEN)✓ Build complete$(NC)"

build-pages: ## Build frontend (Pages) only
	@echo "$(CYAN)Building frontend (Pages)...$(NC)"
	@npm run build:web
	@echo "$(GREEN)✓ Frontend built$(NC)"

build-worker: ## Build Worker (API functions) only
	@echo "$(CYAN)Building Worker (API functions)...$(NC)"
	@npm run build:shared

	@echo "$(GREEN)✓ Worker built$(NC)"

build-pages-worker: ## Build both Pages and Worker
	@echo "$(CYAN)Building Pages and Worker...$(NC)"
	@npm run build:shared
	@npm run build:web

	@echo "$(GREEN)✓ Pages and Worker built$(NC)"

build-shared: ## Build shared package only
	@echo "$(CYAN)Building shared package...$(NC)"
	@npm run build:shared
	@echo "$(GREEN)✓ Shared package built$(NC)"

build-web: ## Build web frontend only
	@echo "$(CYAN)Building web frontend...$(NC)"
	@npm run build:web
	@echo "$(GREEN)✓ Web frontend built$(NC)"

dev: ## Start all development servers (Pages + Worker)
	@echo "$(CYAN)Starting all development servers...$(NC)"
	@npm run dev:all

dev-pages: ## Start only Pages (frontend) development
	@echo "$(CYAN)Starting Pages (frontend) development...$(NC)"
	@cd $(WEB_DIR) && npm run dev

dev-worker: ## Start only Worker (backend) development
	@echo "$(CYAN)Starting Worker (backend) development...$(NC)"
	@npx wrangler pages dev $(FUNCTIONS_DIR) --config $(WORKER_CONFIG) --port $(WORKER_DEV_PORT) --live-reload

dev-pages-worker: ## Start both Pages and Worker development
	@echo "$(CYAN)Starting Pages and Worker development...$(NC)"
	@npm run dev:all

dev-watch: ## Start development with shared package watch
	@echo "$(CYAN)Starting with shared watch mode...$(NC)"
	@npm run dev:watch

web: ## Start only web frontend
	@echo "$(CYAN)Starting web frontend...$(NC)"
	@cd $(WEB_DIR) && npm run dev

test: ## Run type checking
	@echo "$(CYAN)Running type checks...$(NC)"
	@npm run test:types
	@echo "$(GREEN)✓ Type checking complete$(NC)"

lint: ## Run linting
	@echo "$(CYAN)Running linting...$(NC)"
	@npm run lint
	@echo "$(GREEN)✓ Linting complete$(NC)"

verify: ## Verify build integrity
	@echo "$(CYAN)Verifying build...$(NC)"
	@npm run verify-build

preview: ## Preview production build
	@echo "$(CYAN)Building and previewing...$(NC)"
	@npm run preview

deploy: ## Deploy entire monorepo to Cloudflare Pages
	@echo "$(YELLOW)⚠️  Deploying entire monorepo...$(NC)"
	@npm run deploy
	@echo "$(GREEN)✓ Deployment complete$(NC)"

deploy-web: ## Deploy ONLY frontend (Pages)
	@echo "$(YELLOW)⚠️  Deploying frontend to 'tenant-web'...$(NC)"
	@npm run build:web
	@npx wrangler pages deploy $(WEB_DIR)/dist --config $(PAGES_CONFIG)
	@echo "$(GREEN)✓ Frontend deployment complete$(NC)"

deploy-pages: deploy-web ## Alias for frontend-only Pages deployment

deploy-worker: ## Deploy ONLY backend (API)
	@echo "$(YELLOW)⚠️  Deploying backend to 'tenant-api'...$(NC)"
	@npm run build:shared
	@npm run build:functions || echo "$(YELLOW)Functions check skipped$(NC)"
	@npx wrangler deploy --name tenant-api
	@echo "$(GREEN)✓ Backend deployment complete$(NC)"

deploy-pages-worker: deploy-worker deploy-web ## Deploy BOTH separately (Backend first, then Frontend)
	@echo "$(GREEN)✓ Full stack deployment complete$(NC)"

deploy-prod: ## Deploy to production (with verification)
	@echo "$(YELLOW)⚠️  Deploying to PRODUCTION...$(NC)"
	@npm run deploy:prod
	@echo "$(GREEN)✓ Production deployment complete$(NC)"

migrate: ## Run database migrations
	@echo "$(CYAN)Running database migrations...$(NC)"
	@npm run db:migrate
	@echo "$(GREEN)✓ Migrations complete$(NC)"

migrate-reset: ## Reset database
	@echo "$(YELLOW)⚠️  Resetting database...$(NC)"
	@npm run db:reset
	@echo "$(GREEN)✓ Database reset complete$(NC)"

format: ## Format code (if configured)
	@echo "$(CYAN)Formatting code...$(NC)"
	@npm run format || echo "$(YELLOW)Format not configured$(NC)"

status: ## Show build status
	@echo "$(CYAN)Build Status$(NC)"
	@echo "$(CYAN)============$(NC)"
	@echo "Node: $$(node --version)"
	@echo "npm: $$(npm --version)"
	@echo "Shared dist: $$(test -d shared/dist && echo '$(GREEN)✓$(NC)' || echo '$(RED)✗$(NC)')"
	@echo "Web dist: $$(test -d web/dist && echo '$(GREEN)✓$(NC)' || echo '$(RED)✗$(NC)')"
	@echo "node_modules: $$(test -d node_modules && echo '$(GREEN)✓$(NC)' || echo '$(RED)✗$(NC)')"

install-global: ## Install wrangler globally
	@echo "$(CYAN)Installing wrangler globally...$(NC)"
	@npm install -g wrangler
	@echo "$(GREEN)✓ Wrangler installed$(NC)"

env-setup: ## Create .dev.vars from template
	@echo "$(CYAN)Setting up environment variables...$(NC)"
	@cp .dev.vars.example .dev.vars || echo "$(YELLOW)⚠️  .dev.vars.example not found$(NC)"
	@echo "$(GREEN)✓ .dev.vars created (edit as needed)$(NC)"

.DEFAULT_GOAL := help
