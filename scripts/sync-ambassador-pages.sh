#!/usr/bin/env bash
# Usage: sync-ambassador-pages.sh [local-template]
# Without an argument the template is downloaded from the live website.
# Deletion is limited to /public_html/ambassadors, whose only contents are
# these generated pages.
set -euo pipefail
ftp() {
  lftp -c "set cmd:fail-exit yes; set ftp:ssl-allow no; set ftp:passive-mode yes; set net:timeout 60; set net:max-retries 8; set net:reconnect-interval-base 10; set net:reconnect-interval-max 60; open -u \"$FTP_USERNAME\",\"$FTP_PASSWORD\" \"$FTP_SERVER\"; $1"
}
template="${1:-}"
if [ -z "$template" ]; then
  template="$(mktemp -d)/spa-template.html"
  curl -fsS --retry 3 --max-time 60 -o "$template" https://medwebpk.com/spa-template.html
fi
node scripts/ambassador-pages.js "$template"
ftp "mirror -R --delete --verbose --parallel=2 ./ambassador-pages/ambassadors /public_html/ambassadors"
