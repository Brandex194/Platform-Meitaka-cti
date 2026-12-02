.PHONY: demo demo-up demo-seed demo-down lint test build

## demo — start all services and load idempotent seed data
demo: demo-up demo-seed
	@echo ""
	@echo "=== Meitaka CTI is running ==="
	@echo "  Frontend : http://localhost:5173"
	@echo "  API docs : http://localhost:8000/api/docs"
	@echo "  Keycloak : http://localhost:8080"
	@echo "  Mail     : http://localhost:8025"
	@echo ""
	@echo "Demo users (password = DEMO_*_PASSWORD values from your .env):"
	@echo "  super_admin    — super@meitaka.demo"
	@echo "  tenant_admin   — admin@acme.demo"
	@echo "  analyst        — analyst@acme.demo"
	@echo "  viewer         — viewer@acme.demo"
	@echo "  api_user       — api@acme.demo"

demo-up:
	docker compose up -d --build --wait

demo-seed:
	@echo "Loading demo seed (idempotent)..."
	docker compose exec backend python -I scripts/seed_demo.py

demo-down:
	docker compose down -v

## Development
lint:
	cd backend && ruff check . && ruff format --check .
	cd frontend && npm run lint && npm run typecheck

test:
	cd backend && pytest -p no:socket -m "not live" --tb=short -q
	cd frontend && npm test -- --run

build:
	docker compose build

## Useful shortcuts
logs:
	docker compose logs -f backend worker

psql:
	docker compose exec postgres psql -U owner -d meitaka
