dev-up:
	npm run local-publish
	sudo docker compose -f docker-compose.yaml --env-file dev.env up
dev-build:
	sudo docker compose -f docker-compose.yaml --env-file dev.env build $(service)
dev-build-no-cache:
	npm run local-publish
	sudo docker compose -f docker-compose.yaml --env-file dev.env build --no-cache

PROD = docker compose -f docker-compose.production.yaml

# Used by github actions. Build and push run on a GitHub runner, the rest on the server
prod-build:
	pnpm run build
	rm -rf apps/api/.deploy apps/auth/.deploy
	pnpm --filter api deploy --prod apps/api/.deploy
	pnpm --filter auth deploy --prod apps/auth/.deploy
	$(PROD) build
# one at a time and with a second try, the registry can refuse new packages that are created at the same moment
prod-push:
	for service in api auth web gateway maintainer; do \
		$(PROD) push $$service || { sleep 15; $(PROD) push $$service; } || exit 1; \
	done
prod-pull:
	$(PROD) pull
prod-up:
	$(PROD) up -d --no-build --remove-orphans
prod-restart:
	$(PROD) up -d --no-build --force-recreate
prod-clean:
	docker image prune -af --filter "label=org.opencontainers.image.source=https://github.com/reKOmo/quickpaste"
