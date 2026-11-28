# Imagen del web: Next en modo standalone con un runtime mínimo
FROM node:24-bookworm-slim AS base
# Activa pnpm con la versión fijada en package.json
RUN corepack enable && corepack prepare pnpm@12.9.1 --activate
WORKDIR /app

# Compila contracts y el web con la URL interna de la API
FROM base AS build
ARG VIGIA_API_URL=http://api:3001
ENV VIGIA_API_URL=$VIGIA_API_URL NEXT_TELEMETRY_DISABLED=1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/epidemiology/package.json packages/epidemiology/
RUN pnpm install --frozen-lockfile --filter @vigia/web...
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/web apps/web
RUN pnpm --filter @vigia/web... build

# Imagen final con solo el servidor standalone y los estáticos
FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /app/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/web/server.js"]
