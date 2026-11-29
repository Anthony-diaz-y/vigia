# Deployment

Deploy Vigia for free: Next.js web on Vercel, NestJS API on Render, PostgreSQL
on Neon. Oracle Cloud was dropped (account sign-up failed); its artifacts are
removed.

## Specs

- S1. The user's request, verbatim: "no me deja sabes uqe mejor hagamoslo como lo conocemis con vercel, render y neon por ende borra todo lo innecesairo y separa las vaierables de frontend y backend"
- S2. Remove everything that only served the Oracle single-VM setup: docker-compose.prod.yml, deploy/ (Caddyfile, setup.sh, update.sh, backup.sh), docker/web.Dockerfile, Next standalone output; keep only what Render needs for the API.
- S3. Frontend and backend variables are separated: the API reads its own variables (apps/api), the web reads its own (apps/web), and the root keeps only what the local docker-compose PostgreSQL needs. Templates document each set.
- S4. The browser calls the API on Render directly (NEXT_PUBLIC_API_URL) so uploads up to 50 MB never pass through Vercel's 4.5 MB function limit; local development keeps working through the Next rewrite when the variable is unset.
- S5. Render builds and runs the API from the monorepo (Docker or native build), runs migrations before starting, and connects to Neon with SSL; CORS allows the Vercel domain.
- S6. Vercel builds the web from the monorepo with the shared packages built first.
- S7. A step-by-step guide (DEPLOYMENT.md) for Neon, Render and Vercel, with the variables of each service, the first login, updates and troubleshooting (Render cold start, CORS, SSL).
- S8. Verified locally: web build, API build, typecheck, lint, tests; the web uses NEXT_PUBLIC_API_URL when set and the relative /api otherwise.

## Tasks

- T1. S2 — remove Oracle-only artifacts — worker — commit: 961943f
- T2. S3, S4 — split env loading/templates and direct API base URL in the web client — worker — commit: 961943f
- T3. S5, S6 — Render (render.yaml or settings) and Vercel (vercel.json) configuration — worker — commit: 961943f
- T4. S7 — rewrite DEPLOYMENT.md and README deployment section — worker — commit: 961943f
- T5. S1, S7 — guide the user through Neon, Render and Vercel — parent, interactive — commit: n/a

## Log

- L1. Original request: "yo ya manejo vercel, neon y render me gustaír probar nuevas opciones mejores entonces si me recomiendas la opción gratuita B podemos utilizar esa opción pero neceisot que me guies paso a paso"
- L2. Context: Railway excluded by the user; research (Nov 2026): Vercel functions cap bodies at 4.5 MB; Render free web sleeps after 15 min (about 1 min to wake), free Render Postgres expires at 30 days; Neon free 1 GB per project.
- L3. Evidence: at runtime the API only writes to VIGIA_DATA_DIR (reads only in the backfill-generic CLI), so Render's ephemeral disk is acceptable.
- L4. Oracle setup delivered and reviewed (f7b2163, c1d3af7, bab36de) but the user could not complete the Oracle card verification.
- L5. Requirement change, user verbatim: "no me deja sabes uqe mejor hagamoslo como lo conocemis con vercel, render y neon por ende borra todo lo innecesairo y separa las vaierables de frontend y backend". Specs rewritten for Vercel + Render + Neon; file renamed from oracle-deploy.md to deploy.md.
- L6. Verification: independent verify PASS for S1-S8 (build, typecheck, lint, tests, next build with NEXT_PUBLIC_API_URL inlined). Slice: 961943f holds T1-T4 (1013 changed lines, 660 of them deletions of Oracle artifacts) because removal, env split, platform configs and guide only work together.
