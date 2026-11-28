#!/bin/sh
set -eu

# Una clave de DeepSeek vacía haría fallar la validación de configuración
if [ -z "${DEEPSEEK_API_KEY:-}" ]; then
  unset DEEPSEEK_API_KEY
fi

# Aplica las migraciones pendientes y luego arranca la API
node dist/cli/migrate.js
exec node dist/main.js
