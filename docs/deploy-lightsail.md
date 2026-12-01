# Deploy (AWS Lightsail)

The `deploy/` folder runs everything on one small server with Docker Compose:

- **Caddy**: HTTPS with automatic certificates.
- **App**: the API server, which also serves the built web app.
- **PostgreSQL 17**.
- **Daily backups**: a `pg_dump` into `deploy/backups/`, keeping 14 days.

A Lightsail Linux instance with 1 GB RAM (about $7/month, including a static IPv4 address and 40 GB SSD) is enough. Check current prices on the [Lightsail pricing page](https://aws.amazon.com/lightsail/pricing/).

1. **Create the instance.** In Lightsail, create an instance with **Linux/Unix → OS Only → Ubuntu 24.04** and the 1 GB plan, then attach a **static IP**. Under **Networking → IPv4 firewall**, allow **HTTPS (443)** in addition to SSH (22) and HTTP (80).
2. **Domain (optional).** Point an A record at the static IP. Without a domain, the site uses `<ip-with-dashes>.sslip.io`, which also gets HTTPS.
3. **Install and start.** On the server (browser SSH works), run:
   ```sh
   git clone <your repository URL> pos-lite && cd pos-lite
   sudo DOMAIN=pos.example.com bash deploy/setup.sh    # omit DOMAIN=... to use sslip.io
   ```
   The script adds swap, installs Docker, creates `deploy/.env` with a random database password, and starts the stack. Migrations run automatically on every start. For a private repository, clone with a GitHub [deploy key](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys) or a fine-grained token with read access.
4. **Create the admin account.** Then log in and add other users in Settings → ผู้ใช้.
   ```sh
   sudo docker compose -f deploy/docker-compose.yml exec app node dist/scripts/create-user.js --admin <username> <display name>
   ```

**Update to the latest code:** `sudo bash deploy/update.sh`

**Backups:** the backup files live in `deploy/backups/` on the same server. For protection against losing the whole server, also enable **automatic snapshots** for the instance in Lightsail, or copy the files elsewhere now and then. To restore a dump, which **replaces all current data**:
```sh
C="sudo docker compose -f deploy/docker-compose.yml"
$C stop app
$C exec -T db psql -U pos_lite -d pos_lite -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
gunzip -c deploy/backups/pos_lite-YYYY-MM-DD.sql.gz | $C exec -T db psql -U pos_lite -d pos_lite
$C start app
```

**Logs:** `sudo docker compose -f deploy/docker-compose.yml logs -f app`

Keep `deploy/.env` private. It holds the database password and is ignored by Git.
