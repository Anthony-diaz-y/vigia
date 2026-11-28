# Deployment on Oracle Cloud (Always Free)

Step-by-step guide to run Vigia for free on one Oracle Cloud Always Free
Ampere A1 VM, with Docker Compose and automatic HTTPS.

What you end up with:

- One VM (Ubuntu 24.04 aarch64, 2 OCPU, 12 GB RAM, up to 200 GB disk) that never sleeps.
- Five containers: PostgreSQL, API, web, Caddy (HTTPS reverse proxy) and a daily backup job.
- Only ports 80/443 (and SSH) reachable from the internet. PostgreSQL is never published.
- Secrets generated on the server; they are never committed.
- No 4.5 MB upload limit (uploads of up to 50 MB go straight to the API) and no 1 GB database cap.

```
Internet ──443──> Caddy ──/api/*──> api:3001 ──> db:5432
                    └─────others──> web:3000 ──(/api rewrite)──> api:3001
```

## 1. Create the Oracle Cloud account

1. Go to <https://www.oracle.com/cloud/free/> and choose **Start for free**.
2. Pick your **home region** carefully: it cannot be changed later and Always Free
   resources live only there. Choose a region close to your users that usually has
   Ampere A1 capacity (for example `sa-saopaulo-1` or `us-ashburn-1`).
3. A credit/debit card is required for identity verification. A small temporary
   hold may appear and is released. You are not charged while you stay within
   Always Free resources.
4. Stay on the **Always Free** tier. If you upgrade to Pay As You Go, still keep
   every resource labelled "Always Free eligible".

## 2. Create the Ampere A1 VM

1. Console menu → **Compute → Instances → Create instance**.
2. Name: `vigia`.
3. **Image**: Canonical Ubuntu 24.04 (aarch64 / "Minimal aarch64" also works).
4. **Shape**: Ampere → `VM.Standard.A1.Flex` with **2 OCPU and 12 GB** memory.
5. **Networking**: create a new VCN with a public subnet and keep
   **Assign a public IPv4 address** enabled.
6. **SSH keys**: generate a key pair on your machine
   (`ssh-keygen -t ed25519 -f ~/.ssh/vigia_oracle`) and upload the **public** key
   (`vigia_oracle.pub`), or let Oracle generate one and download the private key.
7. **Boot volume**: set a custom size of **100 GB** (Always Free allows 200 GB in total).
8. Create the instance and wait until it is **Running**.

If you get **Out of capacity for shape VM.Standard.A1.Flex**: try again later
(early morning works best), try another **availability domain** in the same
region, or temporarily create it with 1 OCPU / 6 GB and resize later.

## 3. Reserve a public IP

The auto-assigned IP can change if the instance is recreated. Make it permanent:

1. **Networking → IP management → Reserved public IPs → Reserve public IP address**.
2. Open the instance → **Attached VNICs** → the primary VNIC → **IPv4 addresses**
   → edit the address → **No public IP**, save, then edit again and choose
   **Reserved public IP** and pick the one you created.

Write the IP down (`<PUBLIC_IP>` below).

## 4. Open the network (VCN security list)

1. **Networking → Virtual cloud networks →** your VCN **→ Subnets →** public subnet
   **→ Security Lists →** Default Security List **→ Add Ingress Rules**.
2. Add these rules (Source CIDR, IP protocol TCP, destination port):
   - `0.0.0.0/0` → `80`
   - `0.0.0.0/0` → `443`
   - SSH (`22`) is usually there already; restrict its source to `<YOUR_IP>/32`
     if your home IP is stable.

## 5. Connect and open the Ubuntu firewall

Oracle's Ubuntu images ship iptables rules that reject everything but SSH, even
after the security list is open.

```bash
ssh -i ~/.ssh/vigia_oracle ubuntu@<PUBLIC_IP>

sudo iptables -I INPUT 5 -p tcp --dport 80 -m conntrack --ctstate NEW -j ACCEPT
sudo iptables -I INPUT 5 -p tcp --dport 443 -m conntrack --ctstate NEW -j ACCEPT
sudo apt-get update && sudo apt-get install -y iptables-persistent netfilter-persistent
sudo netfilter-persistent save
sudo iptables -L INPUT -n --line-numbers   # 80 and 443 must appear before any REJECT rule
```

If the listing shows a `REJECT` line above the new rules, repeat the two
`iptables -I` commands with position `1` instead of `5` and save again.

## 6. Install Docker Engine and the Compose plugin

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git openssl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker "$USER"
```

Log out and back in (so the `docker` group applies), then check:

```bash
docker run --rm hello-world
docker compose version
```

## 7. Get a free domain name

Caddy needs a domain name to issue an HTTPS certificate.

**Recommended: DuckDNS** (free subdomain).

1. Sign in at <https://www.duckdns.org> and create a subdomain, e.g. `vigia-demo`
   (you get `vigia-demo.duckdns.org`).
2. Set its **current ip** to `<PUBLIC_IP>` and click **update ip**.

**Alternative: sslip.io** (no account). Use `<PUBLIC_IP with dashes>.sslip.io`,
for example `129-151-10-20.sslip.io` for `129.151.10.20`. It resolves
automatically; Let's Encrypt rate limits are shared, so DuckDNS is more reliable.

If you own a domain, create an **A record** pointing to `<PUBLIC_IP>` instead.

Check that DNS is ready before continuing:

```bash
dig +short vigia-demo.duckdns.org   # must print <PUBLIC_IP>
```

## 8. Clone the repository and generate the secrets

```bash
git clone <REPOSITORY_URL> vigia
cd vigia
bash deploy/setup.sh
```

The script asks for the domain, your email (certificate notices and first admin
login) and an optional DeepSeek API key, then writes `.env` in the repository
root (mode 600, ignored by git) with random values for `POSTGRES_PASSWORD`,
`VIGIA_AUTH_SECRET` and `VIGIA_ADMIN_PASSWORD`. It never overwrites an existing
file unless you pass `--force`. You can also pass `--domain` and `--email`.

Read the generated admin password on the server only:

```bash
grep VIGIA_ADMIN_PASSWORD .env
```

## 9. Start Vigia

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

The first build compiles everything on the VM and takes several minutes on ARM.
The API runs the database migrations before it starts.

```bash
docker compose -f docker-compose.prod.yml ps        # all services Up / healthy
docker compose -f docker-compose.prod.yml logs -f caddy
curl -s https://<YOUR_DOMAIN>/api/health
```

## 10. First login

Open `https://<YOUR_DOMAIN>/login` and sign in with the email you gave to
`setup.sh` and the password from `grep VIGIA_ADMIN_PASSWORD .env`. Then upload a
CSV from `apps/api/test/fixtures/` to check the whole flow. Create your own
administrator user from the app and use that one from now on.

## 11. Updates

```bash
cd ~/vigia
bash deploy/update.sh
```

It runs `git pull`, rebuilds the images, restarts the services (migrations run
automatically) and prunes old images. Data lives in Docker named volumes and
survives updates.

## 12. Backups

The `backup` service writes a custom-format `pg_dump` every 24 hours (the first
one right after start-up) to `/var/backups/vigia` on the VM and deletes dumps
older than 7 days (`BACKUP_KEEP_DAYS` in `.env` changes this).

```bash
sudo ls -lh /var/backups/vigia
```

Copy backups **off the VM** regularly. The directory belongs to root, so make a
readable copy on the VM and download it with `scp` from your own machine:

```bash
sudo cp /var/backups/vigia/vigia-YYYYMMDD-HHMMSS.dump ~/ && sudo chown ubuntu: ~/vigia-*.dump
scp -i ~/.ssh/vigia_oracle ubuntu@<PUBLIC_IP>:~/vigia-YYYYMMDD-HHMMSS.dump .
```

### Restore

```bash
cd ~/vigia
docker compose -f docker-compose.prod.yml stop api web
sudo cat /var/backups/vigia/vigia-YYYYMMDD-HHMMSS.dump | \
  docker compose -f docker-compose.prod.yml exec -T db \
  pg_restore -U vigia -d vigia --clean --if-exists --no-owner
docker compose -f docker-compose.prod.yml start api web
```

To restore on a fresh VM, run steps 8 and 9 first, then the commands above
(copy the dump to the VM with `scp` and use its path instead).

## 13. Troubleshooting

| Symptom | What to check |
| --- | --- |
| `Out of capacity` creating the VM | Retry later, try another availability domain, or start smaller (see step 2). |
| Site does not load at all | VCN ingress rules for 80/443 (step 4), `iptables` rules and `netfilter-persistent save` (step 5), `docker compose ps` shows `caddy` with ports `0.0.0.0:80->80`, `0.0.0.0:443->443`. |
| Browser shows a certificate error | `docker compose -f docker-compose.prod.yml logs caddy`. Usual causes: DNS does not point to the VM yet, port 80 is blocked (needed for the challenge), or too many attempts (Let's Encrypt rate limit; wait an hour). |
| `api` keeps restarting | `docker compose -f docker-compose.prod.yml logs api`. A message beginning `invalid configuration:` names the bad variable in `.env`. |
| Upload fails with 413 | The limit is 50 MB in the API and 60 MB in Caddy. |
| Login fails after re-running `setup.sh --force` | The admin is created only while the `users` table is empty; the old password stays. Use the old one or restore from a backup. `--force` also changes `POSTGRES_PASSWORD`, which the existing database does not know: do not use it on a running install. |
| Out of disk | `docker system df` and `docker image prune -f`; enlarge the boot volume in the console if needed. |

Useful commands:

```bash
docker compose -f docker-compose.prod.yml logs -f api web
docker compose -f docker-compose.prod.yml restart api
docker compose -f docker-compose.prod.yml down      # stops; volumes are kept
```

Never run `down -v` on the real install: it deletes the database volume.

## 14. Security notes

- Use SSH keys only. In `/etc/ssh/sshd_config` keep `PasswordAuthentication no`.
- Keep the OS patched automatically:
  `sudo apt-get install -y unattended-upgrades && sudo dpkg-reconfigure -plow unattended-upgrades`.
- Restrict port 22 in the security list to your IP if possible.
- `.env` holds every secret (mode 600). Do not commit or share it.
- Only Caddy publishes ports; PostgreSQL, API and web are reachable only inside the Docker network.
- Changing `VIGIA_AUTH_SECRET` signs everyone out.

## Environment reference

`deploy/setup.sh` creates these in `.env`; `docker-compose.prod.yml` forwards
the right ones to each container.

| Variable | Notes |
| --- | --- |
| `DOMAIN` | Public host name served by Caddy; also the only allowed CORS origin. |
| `ACME_EMAIL` | Email for Let's Encrypt. Also the first administrator login. |
| `POSTGRES_PASSWORD` | Random; used by the database, the API and the backup job. |
| `VIGIA_AUTH_SECRET` | Random, 64 characters; signs sessions. |
| `VIGIA_ADMIN_EMAIL` / `VIGIA_ADMIN_PASSWORD` | First administrator, created only while the `users` table is empty. |
| `DEEPSEEK_API_KEY` | Optional. Without it the explain endpoint uses the deterministic template. |
| `BACKUP_DIR` | Host directory for backups (`/var/backups/vigia`). |
| `BACKUP_KEEP_DAYS` | Optional retention in days (7). |
| `HTTP_PORT` / `HTTPS_PORT` | Optional host ports for Caddy (80 / 443); useful for local tests. |

The API in production rejects the default session secret, short secrets, the
legacy administrator password and placeholder database URLs.

## Local test of the production stack

```bash
ENV_FILE=/tmp/vigia-test.env BACKUP_DIR=/tmp/vigia-backups DOMAIN=localhost \
  ACME_EMAIL=admin@vigia.test bash deploy/setup.sh
HTTPS_PORT=8443 HTTP_PORT=8080 docker compose -p vigia-test \
  --env-file /tmp/vigia-test.env -f docker-compose.prod.yml up -d --build
curl -k https://localhost:8443/api/health
HTTPS_PORT=8443 HTTP_PORT=8080 docker compose -p vigia-test \
  --env-file /tmp/vigia-test.env -f docker-compose.prod.yml down -v
```

Caddy issues a local, untrusted certificate for `localhost` (hence `-k`).

## Legacy data (optional)

Only needed if a legacy deployment still holds the original data. The backfill
reads its `uploads` rows, normalized Parquet files and `quality.json`, then
writes metadata, canonical rows and quality issues into the target. It keeps
upload ids and is idempotent by file hash.

```bash
# Run from the repository on a machine that can reach both databases.
VIGIA_DATABASE_URL=postgresql://legacy... \
VIGIA_TS_DATABASE_URL=postgresql://target... \
pnpm --filter @vigia/api backfill -- --dry-run
```

Drop `--dry-run` for the real run. Uploads created before flexible datasets need
their column roles once: `pnpm --filter @vigia/api backfill:generic`.
