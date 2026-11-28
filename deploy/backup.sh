#!/bin/sh
# Backup diario de PostgreSQL dentro del contenedor backup; retención en días vía BACKUP_KEEP_DAYS
set -eu

DIR=/backups
KEEP_DAYS="${BACKUP_KEEP_DAYS:-7}"
export PGPASSWORD="${POSTGRES_PASSWORD:?POSTGRES_PASSWORD is required}"

# Genera un dump comprimido y, solo si salió bien, borra los que superan la retención
run_backup() {
  stamp="$(date -u +%Y%m%d-%H%M%S)"
  tmp="$DIR/.vigia-$stamp.dump.part"
  if ! pg_dump -h db -U vigia -d vigia -Fc -f "$tmp"; then
    rm -f "$tmp"
    return 1
  fi
  mv "$tmp" "$DIR/vigia-$stamp.dump" || return 1
  echo "backup written: vigia-$stamp.dump"
  find "$DIR" -name 'vigia-*.dump' -mtime +"$KEEP_DAYS" -print -delete
}

# Espera a que la base acepte conexiones
until pg_isready -h db -U vigia -d vigia >/dev/null 2>&1; do
  sleep 3
done

# Hace un backup al arrancar solo si no hay uno de las últimas 24 horas
if [ -z "$(find "$DIR" -name 'vigia-*.dump' -mmin -1440 2>/dev/null)" ]; then
  run_backup || echo "backup failed" >&2
fi

while true; do
  sleep 86400
  run_backup || echo "backup failed" >&2
done
