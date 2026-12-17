# OneShowTools deployment

The production release flow preserves the current architecture: Node 22,
systemd, Nginx, SQLite, and OSS. It does not copy application secrets or user
data from Git.

## Existing server: one command

1. Copy `deploy/deploy.env.example` to `.deploy.env` and set the SSH key path.
2. Commit the release so the working tree is clean.
3. Run `npm run deploy:prod`.

The command verifies the build and test suite, uploads an isolated staging
release, builds it on the server, checks migrations, checkpoints and backs up
SQLite, deploys the code, checks `/api/health`, and rolls back automatically if
the health check fails. It retains three code snapshots and three SQLite
backups. The `.env`, `data/`, and OSS objects are never replaced.

## Rollback

List snapshots on the server under `/var/www/oneshowtools/releases`, then run:

```bash
npm run deploy:rollback -- <release-id>
```

Rollback preserves the current database and creates another database backup
before restoring code.

## Fresh Ubuntu server: one command

Create a production environment file outside the repository. In `.deploy.env`,
set `DEPLOY_BOOTSTRAP=true`, `DEPLOY_DOMAIN`, `DEPLOY_LETSENCRYPT_EMAIL`, and
`DEPLOY_ENV_FILE`. Make sure DNS for the root domain and `www` already points at
the new server, then run `npm run deploy:prod`.

That command installs the pinned Node runtime, Nginx, systemd service, TLS
certificate, protected environment file, application release, and health
checks. After the first deployment, switch `DEPLOY_BOOTSTRAP` back to `false`.

Nginx serves `/.well-known/acme-challenge/` on port 80 from `/var/www/html`
without redirecting those requests; ordinary traffic still redirects to HTTPS.
Certbot's timer renews the certificate, and the deploy hook checks and reloads
Nginx after a successful renewal. On the server, test this path and hook with:

```bash
sudo certbot renew --cert-name oneshowtools.com --dry-run --run-deploy-hooks
```

The bootstrap script is intentionally non-destructive: it does not overwrite an
existing environment file, database, Nginx configuration, or another service.

## Dedicated admin host

Deploy the application build containing `dist/client/admin.html` first. Keep
`APP_URL=https://oneshowtools.com` and leave `ADMIN_URL` unset. This preserves
the current `/admin` path through preparation. The production Node server (not
Vite or Sites preview) routes both hosts on port 8787. Expose only Nginx;
bind Node to `API_HOST=127.0.0.1` on this single-server setup.

1. Point the DNS A record for `admin` at the public Nginx server, not a URL or
   a path. Verify DNS, including any AAAA records, before requesting a certificate.
   Do not change the apex, www, or their existing certificate.
2. From `/var/www/oneshowtools/app`, install the optional challenge host and
   issue a separate certificate using the existing Certbot account. Run each
   command only if the previous step succeeds; check for conflicting vhosts first.

```bash
sudo install -d -m 0755 /var/www/html/.well-known/acme-challenge
sudo install -m 0644 deploy/nginx/oneshowtools_admin_http.conf /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
sudo certbot certonly --webroot -w /var/www/html --cert-name admin.oneshowtools.com -d admin.oneshowtools.com
sudo install -m 0644 deploy/nginx/oneshowtools_admin.conf /etc/nginx/sites-enabled/
sudo install -D -m 0755 deploy/nginx/reload-after-certbot-renewal.sh /etc/letsencrypt/renewal-hooks/deploy/50-reload-oneshowtools-nginx
sudo nginx -t
sudo systemctl reload nginx
sudo systemctl enable --now certbot.timer
curl -sSI https://admin.oneshowtools.com/
curl -sSI https://oneshowtools.com/admin
```

3. Expect valid TLS and a **503** from the reserved admin host before activation,
   and **200** from the old login page. Production sets the URL in a separate
   systemd drop-in, `/etc/systemd/system/oneshowtools.service.d/60-admin-host.conf`,
   so the protected application environment is unchanged. Keep `ADMIN_URL` out
   of `/etc/oneshowtools/oneshowtools.env`: even a blank value there overrides
   the drop-in. No change to payment or email URLs is required.

```ini
[Service]
Environment=ADMIN_URL=https://admin.oneshowtools.com
```

```bash
sudo systemctl daemon-reload
sudo systemctl restart oneshowtools
curl -fsS https://oneshowtools.com/api/health
curl -sSI https://oneshowtools.com/admin
curl -sSI https://admin.oneshowtools.com/
curl -s -o /dev/null -w '%{http_code}\n' https://admin.oneshowtools.com/api/admin/v1/session
curl -s -o /dev/null -w '%{http_code}\n' https://oneshowtools.com/api/admin/v1/session
sudo certbot renew --cert-name admin.oneshowtools.com --dry-run --run-deploy-hooks
```

Expect a healthy public API, **302** to the dedicated admin root, **200** with
`noindex`, **401** when signed out on the admin host, and **404** on the public
host. Sign in again and verify permissions and logout in a browser.

For a routing rollback, move only `60-admin-host.conf` outside the systemd
drop-in directory, run `systemctl daemon-reload`, restart `oneshowtools` and verify
the original `/admin` login is available. The reserved host returns 503 again.
Before rolling back to code without host support, also replace the admin
HTTPS proxy location with `return 503;` and validate and reload Nginx.
Application releases do not overwrite Nginx or the protected environment file.
