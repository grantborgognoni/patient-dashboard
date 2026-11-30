.DEFAULT_GOAL := help
DEV_COMPOSE := docker compose -f docker-compose.yml -f docker-compose.dev.yml
TEST_DATABASE_URL ?= postgresql+psycopg://postgres:postgres@localhost:5433/patients_test

.PHONY: help up dev down reset logs install test test-backend test-frontend check check-backend check-frontend format api-types hooks

help: ## List the available commands
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  %-16s %s\n", $$1, $$2}'

.env:
	cp .env.example .env

up: .env ## Build and start the stack at http://localhost:3000
	docker compose up --build

dev: .env ## Start the stack with hot reload for backend and frontend
	$(DEV_COMPOSE) up --build

down: ## Stop the stack
	$(DEV_COMPOSE) down

reset: ## Stop the stack and delete the database volume
	$(DEV_COMPOSE) down --volumes

logs: ## Follow the backend's structured request logs
	docker compose logs -f backend

install: ## Install backend and frontend dependencies on the host
	cd backend && uv sync
	cd frontend && npm ci

test: test-backend test-frontend ## Run every test

test-backend: .env ## Run the API tests against Postgres
	docker compose up -d --wait db
	cd backend && TEST_DATABASE_URL=$(TEST_DATABASE_URL) uv run pytest

test-frontend: ## Run the component tests
	cd frontend && npm test

check: check-backend check-frontend ## Run every check that CI runs

check-backend: ## Format check, lint, type check and tests for the backend
	cd backend && uv run ruff format --check . && uv run ruff check . && uv run mypy app tests
	$(MAKE) test-backend

check-frontend: ## Format check, lint, type check, tests and build for the frontend
	cd frontend && npm run check && npm run build

format: ## Format all code
	cd backend && uv run ruff format . && uv run ruff check --fix .
	cd frontend && npm run format

api-types: ## Regenerate openapi.json and the frontend's API types from the backend
	cd backend && uv run python -m app.export_openapi ../openapi.json
	cd frontend && npm run api:types

hooks: ## Install the git pre-commit hook
	git config core.hooksPath .githooks
