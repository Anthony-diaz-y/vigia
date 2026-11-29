# Imagen de la API: compila en una etapa y deja solo dist y dependencias de producción
FROM node:24-bookworm-slim AS base
# Activa pnpm con la versión fijada en package.json
RUN corepack enable && corepack prepare pnpm@12.9.1 --activate
WORKDIR /app

# Manifiestos del monorepo, base común de las etapas de instalación
FROM base AS manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/epidemiology/package.json packages/epidemiology/

# Dependencias de producción de la API y sus paquetes internos
FROM manifests AS prod-deps
RUN pnpm install --frozen-lockfile --prod --filter @vigia/api...

# Compila contracts, epidemiology y la API
FROM manifests AS build
RUN pnpm install --frozen-lockfile --filter @vigia/api...
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/api apps/api
RUN pnpm --filter @vigia/api... build

# Imagen final sin herramientas de build
FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=3001 VIGIA_DATA_DIR=/data
WORKDIR /app/apps/api
COPY --from=prod-deps /app/node_modules /app/node_modules
COPY --from=prod-deps /app/apps/api/node_modules ./node_modules
COPY --from=prod-deps /app/packages/contracts/node_modules /app/packages/contracts/node_modules
COPY --from=build /app/packages/contracts/package.json /app/packages/contracts/
COPY --from=build /app/packages/contracts/dist /app/packages/contracts/dist
COPY --from=build /app/packages/epidemiology/package.json /app/packages/epidemiology/
COPY --from=build /app/packages/epidemiology/dist /app/packages/epidemiology/dist
COPY --from=build /app/apps/api/package.json ./
COPY --from=build /app/apps/api/dist ./dist
COPY apps/api/config ./config
COPY docker/api-entrypoint.sh /usr/local/bin/api-entrypoint.sh
# Directorio de datos propiedad del usuario no root para que el volumen herede permisos
RUN mkdir -p /data && chown node:node /data && chmod +x /usr/local/bin/api-entrypoint.sh
USER node
EXPOSE 3001
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["api-entrypoint.sh"]
