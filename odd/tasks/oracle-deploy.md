# Oracle Cloud deployment

Deploy Vigia (Next.js web, NestJS API, PostgreSQL) for free on one Oracle Cloud
Always Free Ampere A1 VM with Docker Compose and automatic HTTPS, and guide the
user step by step.

## Specs

- S1. The user's choice, verbatim: "yo ya manejo vercel, neon y render me gustaír probar nuevas opciones mejores entonces si me recomiendas la opción gratuita B podemos utilizar esa opción pero neceisot que me guies paso a paso"
- S2. Option B as recommended: one Oracle Cloud Always Free VM (Ampere A1, 2 OCPU, 12 GB RAM, 200 GB disk) running PostgreSQL, API and web together with Docker Compose, plus Caddy for HTTPS; never sleeps, persistent disk, no 1 GB database or 4.5 MB upload limits.
- S3. Production images build on the ARM64 VM itself from the monorepo root; the API runs migrations before starting; PostgreSQL is never exposed publicly; only ports 80/443 (and SSH) are open.
- S4. Secrets are generated on the server, never committed; the first administrator password is random and readable only on the server.
- S5. Daily PostgreSQL backups with retention on the VM, with instructions to copy them off the box.
- S6. A step-by-step guide (DEPLOYMENT.md) from creating the Oracle account to a working HTTPS URL, updating, backups and troubleshooting; the parent walks the user through it in chat.
- S7. Verified locally before the user touches Oracle: production images build, the stack starts, login, upload and dashboard work through the reverse proxy.

## Tasks

- T1. S2-S4, S7 — production Dockerfiles, docker-compose.prod.yml, Caddyfile, env generator script, Next standalone output; local smoke test — worker — commit: f7b2163
- T2. S5 — backup service/script with retention — worker (with T1) — commit: f7b2163
- T3. S6 — rewrite DEPLOYMENT.md (Oracle step by step) and README deployment section — worker (with T1) — commit: f7b2163
- T4. S1, S6 — guide the user through Oracle account, VM, network, DNS, deploy and verification — parent, interactive — commit: n/a

## Log

- L1. User request: "yo ya manejo vercel, neon y render me gustaír probar nuevas opciones mejores entonces si me recomiendas la opción gratuita B podemos utilizar esa opción pero neceisot que me guies paso a paso"
- L2. Context: previous message said Railway will not be used ("no vamos a desplegar en railway"); research (Nov 2026): Oracle Always Free A1 is now 2 OCPU / 12 GB; Vercel functions cap bodies at 4.5 MB; Render free Postgres expires at 30 days.
- L4. Verification: independent verify PASS for S2-S6; S7 local smoke test by the worker (health, login, uploads, preview, upload, web, 413 over 60 MB, HTTP→HTTPS, idempotent migrations, backup restore). Parent fixed backup first-run loop, setup.sh domain/email validation. Slice: f7b2163 holds T1-T3 in one commit (783 authored lines, past ~400) because images, compose, scripts and guide only work together; split by file kind if a reviewer asks.
- L3. Evidence: at runtime the API only writes to VIGIA_DATA_DIR (reads only in the backfill-generic CLI), so disk persistence is nice-to-have, not required.
