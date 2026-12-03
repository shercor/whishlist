# ---------------------------------------------------------------------------
# Atajos para el entorno dockerizado. `make` o `make help` lista todo.
# ---------------------------------------------------------------------------
SHELL := /bin/bash
.DEFAULT_GOAL := help

# Los archivos creados dentro del contenedor deben pertenecerte a ti, no a root.
export UID := $(shell id -u)
export GID := $(shell id -g)

DC  := docker compose
EXE := $(DC) exec app
# Sin TTY: para usar dentro de scripts / CI, donde no hay terminal interactiva.
RUN := $(DC) exec -T app

# Argumentos libres para `make artisan` y `make composer`.
# Evita que make interprete "migrate:status" como un target.
ARGS = $(filter-out $@,$(MAKECMDGOALS))
%:
	@:

.PHONY: help setup env build up down restart rebuild destroy \
        hooks install key storage migrate fresh seed admin optimize test test-db \
        sh sh-root logs logs-app logs-web test-web ps db xdebug-on xdebug-off \
        queue-status queue-logs queue-restart queue-failed queue-retry \
        artisan composer api-docs api-docs-check

## --------------------------------------------------------------------------
## Puesta en marcha
## --------------------------------------------------------------------------

help: ## Muestra esta ayuda
	@echo ""
	@echo "  Uso: make <target>"
	@echo ""
	@grep -hE '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
	  | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'
	@echo ""

setup: ## Instalación completa desde cero (el único comando que necesitas)
	@$(MAKE) --no-print-directory hooks
	@$(MAKE) --no-print-directory env
	@$(MAKE) --no-print-directory up
	@$(MAKE) --no-print-directory install
	@$(MAKE) --no-print-directory key
	@$(MAKE) --no-print-directory storage
	@$(MAKE) --no-print-directory migrate
	@$(MAKE) --no-print-directory seed
	@set -a; . ./.env; set +a; \
	 echo ""; \
	 echo "  ✔ Listo -> http://localhost:$${WEB_PORT:-4202}"; \
	 echo "    API:    http://localhost:$$HTTP_PORT/api/v1"; \
	 echo "    Admin:  $$(grep -E '^ADMIN_EMAIL=' laravel/.env | cut -d= -f2-)" \
	      "/ $$(grep -E '^ADMIN_PASSWORD=' laravel/.env | cut -d= -f2-)"; \
	 echo "    BD:     localhost:$$DB_PORT  usuario=$$DB_USERNAME  base=$$DB_DATABASE"; \
	 echo ""

env: ## Crea los .env (raíz y laravel) y sincroniza las credenciales entre ambos
	@[ -f .env ] || { cp .env.example .env; echo "  → creado .env (raíz)"; }
	@[ -f laravel/.env ] || { cp laravel/.env.example laravel/.env; echo "  → creado laravel/.env"; }
	@set -a; . ./.env; set +a; \
	 for pair in "APP_NAME=$$APP_NAME" \
	             "APP_URL=http://localhost:$$HTTP_PORT" \
	             "DB_DATABASE=$$DB_DATABASE" \
	             "DB_USERNAME=$$DB_USERNAME" \
	             "DB_PASSWORD=$$DB_PASSWORD"; do \
	   key=$${pair%%=*}; val=$${pair#*=}; \
	   if grep -qE "^$$key=" laravel/.env; then \
	     sed -i "s|^$$key=.*|$$key=$$val|" laravel/.env; \
	   else \
	     echo "$$key=$$val" >> laravel/.env; \
	   fi; \
	 done; \
	 echo "  → credenciales sincronizadas: .env → laravel/.env"

hooks: ## Activa los hooks de git del repo (composer install tras cada git pull)
	@git config core.hooksPath .githooks
	@echo "  → hooks de git activos (.githooks)"

install: ## composer install dentro del contenedor php
	@$(RUN) composer install

key: ## Genera APP_KEY si aún no existe (no rota una llave ya generada)
	@grep -qE '^APP_KEY=.+' laravel/.env \
	  && echo "  → APP_KEY ya existe, se conserva" \
	  || $(RUN) php artisan key:generate

storage: ## Enlaza public/storage (imágenes que suben los usuarios)
	@$(RUN) php artisan storage:link

## --------------------------------------------------------------------------
## Contenedores
## --------------------------------------------------------------------------

up: ## Construye (si hace falta) y levanta los contenedores
	@$(DC) up -d --build

down: ## Detiene los contenedores (conserva la base de datos)
	@$(DC) down

restart: ## Reinicia los contenedores
	@$(DC) restart

build: ## Reconstruye la imagen de php
	@$(DC) build app

rebuild: ## Reconstruye la imagen de php desde cero, sin caché
	@$(DC) build --no-cache app
	@$(DC) up -d

destroy: ## Borra contenedores Y la base de datos. Sin vuelta atrás.
	@read -p "  Esto borra la base de datos. ¿Seguro? [s/N] " ok; \
	 [[ "$$ok" == "s" || "$$ok" == "S" ]] && $(DC) down -v || echo "  cancelado"

ps: ## Estado de los contenedores
	@$(DC) ps

logs: ## Logs de todos los contenedores (Ctrl-C para salir)
	@$(DC) logs -f

logs-app: ## Logs de Laravel en vivo
	@$(EXE) php artisan pail --timeout=0

logs-web: ## Salida de ng serve: errores de compilación de la app (Ctrl-C para salir)
	@$(DC) logs -f web

## --------------------------------------------------------------------------
## Cola de trabajos
## --------------------------------------------------------------------------

queue-status: ## Estado de la cola: worker, pendientes y fallidos
	@$(DC) ps queue
	@echo ""
	@$(RUN) php artisan queue:monitor redis:default
	@$(RUN) php artisan queue:failed

queue-logs: ## Qué está procesando el worker, en vivo
	@$(DC) logs -f queue

# El worker carga el código una vez y se lo queda. Sin esto, después de tocar
# un job sigue corriendo el anterior y parece que el cambio no hizo nada.
queue-restart: ## Reinicia el worker (obligatorio tras cambiar un job)
	@$(DC) restart queue
	@echo "  → worker reiniciado, ya corre el código actual"

queue-failed: ## Los jobs que fallaron sus tres intentos
	@$(RUN) php artisan queue:failed

queue-retry: ## Reintenta todos los jobs fallidos
	@$(RUN) php artisan queue:retry all

## --------------------------------------------------------------------------
## Base de datos
## --------------------------------------------------------------------------

migrate: ## Corre las migraciones pendientes
	@$(RUN) php artisan migrate --force

fresh: ## Borra las tablas, migra de nuevo y corre los seeders
	@$(RUN) php artisan migrate:fresh --seed --force

seed: ## Corre los seeders (incluye el usuario administrador)
	@$(RUN) php artisan db:seed --force

admin: ## Crea o restablece solo el usuario administrador
	@$(RUN) php artisan db:seed --class=AdminUserSeeder --force

db: ## Abre un cliente mariadb contra la base de datos
	@set -a; . ./.env; set +a; \
	 $(EXE) mariadb -h db -u "$$DB_USERNAME" -p"$$DB_PASSWORD" "$$DB_DATABASE"

## --------------------------------------------------------------------------
## Día a día
## --------------------------------------------------------------------------

sh: ## Abre una shell dentro del contenedor php
	@$(EXE) bash

sh-root: ## Shell como root dentro del contenedor php (para instalar cosas)
	@$(DC) exec -u root app bash

artisan: ## Ejecuta artisan. Con flags, entrecomilla: make artisan "make:model Wish -m"
	@$(EXE) php artisan $(ARGS)

composer: ## Ejecuta composer. Ej: make composer require laravel/sanctum
	@$(EXE) composer $(ARGS)

test-db: ## Crea la base de datos de tests (si el volumen de db ya existía)
	@set -a; . ./.env; set +a; \
	 $(DC) exec -T db mariadb -u root -p"$$DB_ROOT_PASSWORD" -e \
	   "CREATE DATABASE IF NOT EXISTS $${DB_DATABASE}_test \
	      CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; \
	    GRANT ALL PRIVILEGES ON $${DB_DATABASE}_test.* TO '$$DB_USERNAME'@'%'; \
	    FLUSH PRIVILEGES;" \
	 && echo "  → base de tests lista: $${DB_DATABASE}_test"

test: ## Corre la suite de tests (contra MariaDB, no SQLite)
	@$(MAKE) --no-print-directory test-db
	@$(RUN) php artisan config:clear
	@$(RUN) php artisan test

# Un solo proceso: Vitest abre uno por núcleo, y con ng serve encendido al lado se lleva varios GB.
# Para estas pruebas, además, tarda menos.
test-web: ## Corre los tests de la app Angular (Vitest) dentro del contenedor web
	@$(DC) exec -T -e VITEST_MAX_WORKERS=1 web npx ng test --watch=false

optimize: ## Limpia todas las cachés de Laravel
	@$(RUN) php artisan optimize:clear

xdebug-on: ## Activa Xdebug (puerto 9003) y reinicia php
	@$(DC) exec -u root app sed -i 's/^xdebug.mode=.*/xdebug.mode=develop,debug/' \
	  /usr/local/etc/php/conf.d/90-xdebug.ini
	@$(DC) restart app
	@echo "  → Xdebug activo. Recuerda que se apaga al reconstruir la imagen."

xdebug-off: ## Desactiva Xdebug y reinicia php
	@$(DC) exec -u root app sed -i 's/^xdebug.mode=.*/xdebug.mode=off/' \
	  /usr/local/etc/php/conf.d/90-xdebug.ini
	@$(DC) restart app
	@echo "  → Xdebug apagado."

## --------------------------------------------------------------------------
## Documentación de la API
## --------------------------------------------------------------------------

api-docs: ## Abre la documentación de la API (Swagger UI) en http://localhost:8081
	@echo "  → Swagger UI en http://localhost:8081 (Ctrl+C para parar)"
	@docker run --rm -p 8081:8080 \
	  -e SWAGGER_JSON=/spec/openapi.yaml \
	  -v "$(PWD)/docs:/spec:ro" \
	  swaggerapi/swagger-ui

api-docs-check: ## Comprueba que el spec cubre todas las rutas y ninguna de más
	@$(RUN) php artisan route:list --json | python3 docs/check-openapi.py
