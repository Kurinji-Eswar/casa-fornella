#!/usr/bin/env bash
# Runs ON the EC2 server for each release (the CI/CD workflow pipes it over SSH).
#   deploy.sh <git-sha> <path-to-release.tgz>
# Layout:  $APP_DIR/releases/<sha>/   one folder per release
#          $APP_DIR/current           symlink to the live release
#          $APP_DIR/shared/.env       secrets, kept only on the server
# Restarts the app (systemd unit casa-fornella.service if it runs from $APP_DIR/current, otherwise pm2),
# checks /api/health locally and rolls back if it fails.
set -Eeuo pipefail

SHA="${1:?usage: deploy.sh <sha> <release.tgz>}"
TGZ="${2:?usage: deploy.sh <sha> <release.tgz>}"
APP_DIR="${APP_DIR:-$HOME/casa-fornella}"; export APP_DIR
KEEP="${KEEP_RELEASES:-5}"
NAME=casa-fornella-web
REL="$APP_DIR/releases/$SHA"
SHARED="$APP_DIR/shared"

# non-interactive SSH shells don't read ~/.bashrc, so load nvm if Node was installed with it
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh" >/dev/null
export PATH="$PATH:/usr/local/bin:$HOME/.local/bin:$(npm prefix -g 2>/dev/null)/bin"

log() { printf '\n==> %s\n' "$*"; }
command -v node >/dev/null || { echo "Node.js is not installed on this server"; exit 1; }
UNIT=casa-fornella.service
if systemctl cat "$UNIT" 2>/dev/null | grep -q "^WorkingDirectory=$APP_DIR/current/server"; then MODE=systemd
else MODE=pm2; command -v pm2 >/dev/null || { echo "Neither $UNIT (pointing at $APP_DIR/current) nor pm2 is set up. Run deploy/bootstrap-ec2.sh once first."; exit 1; }; fi
[ -f "$SHARED/.env" ] || { echo "Missing $SHARED/.env. Run deploy/bootstrap-ec2.sh once first."; exit 1; }

PORT="$(grep -E '^PORT=' "$SHARED/.env" | tail -1 | cut -d= -f2- | tr -d '"'"'"' \r')"; PORT="${PORT:-5000}"

log "Unpacking $SHA"
rm -rf "$REL"; mkdir -p "$REL"
tar -xzf "$TGZ" -C "$REL"; rm -f "$TGZ"
ln -sfn "$SHARED/.env" "$REL/server/.env"

log "Installing server packages"
(cd "$REL/server" && npm ci --omit=dev --no-audit --no-fund --loglevel=error)

PREV=""; [ -L "$APP_DIR/current" ] && PREV="$(readlink -e "$APP_DIR/current" || true)"
switch_to() { ln -sfn "$1" "$APP_DIR/current.next" && mv -Tf "$APP_DIR/current.next" "$APP_DIR/current"; }
restart() {
  if [ "$MODE" = systemd ]; then sudo -n systemctl restart "$UNIT"; return; fi
  if pm2 describe "$NAME" >/dev/null 2>&1; then pm2 restart "$NAME" --update-env >/dev/null
  else (cd "$APP_DIR/current" && pm2 start deploy/ecosystem.config.cjs --env production >/dev/null); fi
  pm2 save >/dev/null
}
# First pipeline deploy: stop whatever served the site before (recorded by bootstrap-ec2.sh)
TAKE="$(cat "$SHARED/takeover" 2>/dev/null || true)"
old() {
  case "$1:$TAKE" in
    stop:pm2:*)      pm2 stop "${TAKE#pm2:}" >/dev/null ;;
    start:pm2:*)     pm2 start "${TAKE#pm2:}" >/dev/null ;;
    done:pm2:*)      pm2 delete "${TAKE#pm2:}" >/dev/null; pm2 save >/dev/null ;;
    stop:systemd:*)  sudo -n systemctl stop "${TAKE#systemd:}" ;;
    start:systemd:*) sudo -n systemctl start "${TAKE#systemd:}" ;;
    done:systemd:*)  sudo -n systemctl disable "${TAKE#systemd:}" >/dev/null 2>&1 || true ;;
    stop:pid:*)      kill "${TAKE#pid:}" 2>/dev/null || true ;;
    start:pid:*)     echo "The old app (pid ${TAKE#pid:}) was started by hand; start it again yourself if needed." ;;
  esac
}
healthy() {
  for _ in $(seq 1 30); do
    if curl -fs --max-time 3 "http://127.0.0.1:$PORT/api/health" | grep -q "\"rev\":\"$SHA\""; then return 0; fi
    sleep 1
  done
  return 1
}

log "Switching to $SHA ($MODE)"
switch_to "$REL"
if [ -n "$TAKE" ]; then log "Stopping the previous app ($TAKE)"; old stop; sleep 2; fi
restart

if healthy; then
  log "Healthy on port $PORT"
  if [ -n "$TAKE" ]; then old done; rm -f "$SHARED/takeover"; log "Took over from $TAKE"; fi
else
  log "Health check failed — recent logs:"
  if [ "$MODE" = systemd ]; then sudo -n journalctl -u "$UNIT" -n 40 --no-pager || true; else pm2 logs "$NAME" --lines 40 --nostream || true; fi
  if [ -n "$PREV" ] && [ -d "$PREV" ] && [ "$PREV" != "$REL" ]; then
    log "Rolling back to $(basename "$PREV")"; switch_to "$PREV"; restart
  else
    rm -f "$APP_DIR/current"; [ "$MODE" = pm2 ] && { pm2 delete "$NAME" >/dev/null 2>&1 || true; pm2 save >/dev/null; }
    [ -n "$TAKE" ] && { log "Restarting the previous app"; old start; }
  fi
  rm -rf "$REL"
  exit 1
fi

log "Pruning old releases (keeping $KEEP)"
cd "$APP_DIR/releases" && ls -1t | tail -n +$((KEEP + 1)) | while read -r old; do
  [ "$APP_DIR/releases/$old" = "$(readlink -f "$APP_DIR/current")" ] || rm -rf -- "$old"
done
log "Deployed $SHA"
