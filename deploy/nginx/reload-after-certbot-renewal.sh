#!/bin/sh
set -eu

# Certbot invokes this only after a successful renewal. Scope the reload to
# certificates actually in use by enabled OneShowTools virtual hosts.
[ -n "${RENEWED_LINEAGE:-}" ] || exit 0
for site in /etc/nginx/sites-enabled/oneshowtools.conf /etc/nginx/sites-enabled/oneshowtools_admin.conf; do
  if [ -r "$site" ] && grep -Fq -- "ssl_certificate $RENEWED_LINEAGE/fullchain.pem;" "$site"; then
    /usr/sbin/nginx -t
    /usr/bin/systemctl reload nginx
    break
  fi
done
