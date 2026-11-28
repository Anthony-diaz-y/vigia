#!/usr/bin/env bash
# Actualiza el despliegue: trae el código, reconstruye y reinicia (ejecutar desde la raíz del repo)
set -euo pipefail

cd "$(dirname "$0")/.."
COMPOSE=(docker compose -f docker-compose.prod.yml)

git pull --ff-only
"${COMPOSE[@]}" build
"${COMPOSE[@]}" up -d --remove-orphans
# Libera imágenes que ya no se usan
docker image prune -f
"${COMPOSE[@]}" ps
