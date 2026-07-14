# Onyxz — Developer commands
# Usage: make <target>

.PHONY: help install dev test test-watch test-coverage lint format typecheck ci clean docker-up docker-down

PYTHON ?= python3
NODE ?= node

help: ## Show this help
	@awk 'BEGIN {FS = ":.*##"; printf "\nUsage:\n  make \033[36m<target>\033[0m\n\nTargets:\n"} \
	     /^[a-zA-Z_-]+:.*?##/ { printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

install: ## Install all dependencies (Node + Python)
	npm install
	cd backend && pip install -r requirements.txt

dev: ## Start the dev agent (TS standalone runner)
	npm run dev

demo: ## Start the demo (MC server + agent)
	cd backend && docker compose up --build

typecheck: ## Run TypeScript typecheck
	npm run typecheck

lint: ## Lint TypeScript and Python
	npm run lint
	cd backend && python -m ruff check . || true

format: ## Format code with Prettier
	npm run format

test: ## Run all tests (TS + Python)
	npm run test
	cd backend && python -m pytest tests/ -v

test-watch: ## Run TypeScript tests in watch mode
	npm run test:watch

test-coverage: ## Run tests with coverage report
	npm run test:coverage
	cd backend && python -m pytest tests/ --cov=app --cov-report=term

ci: ## Run the full CI pipeline locally
	npm run typecheck
	npm run lint || true
	npm run test:coverage
	cd backend && python -m pytest tests/ -v --cov=app

docker-up: ## Start the full Docker stack
	cd backend && docker compose up --build

docker-down: ## Stop the Docker stack
	cd backend && docker compose down

docker-logs: ## Tail Docker logs
	cd backend && docker compose logs -f

clean: ## Remove build artifacts and caches
	rm -rf coverage dist node_modules/.cache
	find . -type d -name "__pycache__" -exec rm -rf {} + 2>/dev/null || true
	find . -type f -name "*.pyc" -delete 2>/dev/null || true
	find . -type d -name ".pytest_cache" -exec rm -rf {} + 2>/dev/null || true

skills-init: ## Initialize the skills registry
	@echo "Initializing skills registry at data/skills/skills.json..."
	@mkdir -p data/skills
	@node -e "import('./src/skills/registry.js').then(m => m.skillRegistry.load())" 2>/dev/null || \
		echo "Run 'npm run dev' once to seed the skills file"

backend-shell: ## Open a shell in the backend Python venv (if exists)
	cd backend && $$(test -d .venv && echo ".venv/bin/python" || echo "$(PYTHON)") -i

frontend-dev: ## Start the dashboard frontend (Next.js)
	cd dashboard && npm run dev

frontend-build: ## Build the dashboard for production
	cd dashboard && npm run build

frontend-install: ## Install dashboard dependencies
	cd dashboard && npm install
