#!/usr/bin/env bash
# One-time setup on the EC2 server, so GitHub Actions can deploy here.
#   bash bootstrap-ec2.sh [path/to/existing/.env]
# - checks Node.js (20+)
# - creates ~/casa-fornella/{releases,shared} and copies your existing server .env into shared/.env
# - if a systemd unit casa-fornella.service runs the app: moves today's app into releases/initial and points
#   the unit at ~/casa-fornella/current (deploys then restart the unit). Otherwise: installs pm2 and notes
#   the app serving the site today so the first pipeline deploy can take over its port.
# - creates a deploy-only SSH key for GitHub and prints the values for the repository secrets
set -Eeuo pipefail
APP_DIR="${APP_DIR:-$HOME/casa-fornella}"; SHARED="$APP_DIR/shared"
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"; [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh" >/dev/null
say() { printf '\n\033[1;33m==> %s\033[0m\n' "$*"; }
USER="${USER:-$(id -un)}"
SUDO=""; [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null && SUDO="sudo -n"

say "Node.js"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  echo "Installing Node.js 22 (NodeSource)…"
  curl -fsSL https://deb.nodesource.com/setup_22.x | $SUDO bash - && $SUDO apt-get install -y nodejs
fi
node -v

say "Folders and .env"
mkdir -p "$APP_DIR/releases" "$SHARED"
UNIT=casa-fornella.service
UNIT_WD="$(systemctl show -p WorkingDirectory --value "$UNIT" 2>/dev/null || true)"
ENV_SRC="${1:-}"
[ -z "$ENV_SRC" ] && [ -n "$UNIT_WD" ] && [ -f "$UNIT_WD/.env" ] && ENV_SRC="$UNIT_WD/.env"
if [ -z "$ENV_SRC" ] && [ ! -f "$SHARED/.env" ]; then
  ENV_SRC="$(find "$HOME" /var/www /opt /srv -maxdepth 4 -path '*/server/.env' -not -path "$APP_DIR/*" -not -path '*/node_modules/*' 2>/dev/null | xargs -r grep -l '^MONGO_URI=' 2>/dev/null | head -1 || true)"
fi
if [ -f "$SHARED/.env" ]; then echo "Keeping existing $SHARED/.env"
elif [ -n "$ENV_SRC" ] && [ -f "$ENV_SRC" ]; then cp "$ENV_SRC" "$SHARED/.env"; echo "Copied $ENV_SRC -> $SHARED/.env"
else echo "No .env found. Create $SHARED/.env (see server/.env.example) and run this again."; exit 1; fi
chmod 600 "$SHARED/.env"
set_env() { grep -q "^$1=" "$SHARED/.env" || echo "$1=$2" >> "$SHARED/.env"; }
set_env NODE_ENV production; set_env TRUST_PROXY true
PORT="$(grep -E '^PORT=' "$SHARED/.env" | tail -1 | cut -d= -f2- | tr -d '"'"'"' \r')"; PORT="${PORT:-5000}"
echo "App port: $PORT"

if [ -n "$UNIT_WD" ]; then
  say "systemd unit $UNIT"
  if [ "$UNIT_WD" = "$APP_DIR/current/server" ]; then echo "Already runs from $APP_DIR/current"
  else
    INIT="$APP_DIR/releases/initial"; OLD_ROOT="$(dirname "$UNIT_WD")"
    echo "Copying today's app ($OLD_ROOT) to $INIT"
    rm -rf "$INIT"; mkdir -p "$INIT/client"
    cp -a "$UNIT_WD" "$INIT/server"; rm -f "$INIT/server/.env"; ln -s "$SHARED/.env" "$INIT/server/.env"
    [ -d "$OLD_ROOT/client/dist" ] && cp -a "$OLD_ROOT/client/dist" "$INIT/client/dist"
    echo initial > "$INIT/REVISION"
    ln -sfn "$INIT" "$APP_DIR/current"
    UNIT_FILE="$(systemctl show -p FragmentPath --value "$UNIT")"
    $SUDO cp "$UNIT_FILE" "$UNIT_FILE.before-cicd"
    $SUDO sed -i "s#^WorkingDirectory=.*#WorkingDirectory=$APP_DIR/current/server#" "$UNIT_FILE"
    $SUDO systemctl daemon-reload && $SUDO systemctl restart "$UNIT"
    ok=""; for _ in $(seq 1 30); do curl -fs --max-time 3 "http://127.0.0.1:$PORT/api/health" | grep -q '"ok":true' && { ok=1; break; }; sleep 1; done
    if [ -n "$ok" ]; then echo "The unit now runs from $APP_DIR/current (old unit saved as $UNIT_FILE.before-cicd)"
    else echo "App did not come back; restoring the old unit"; $SUDO cp "$UNIT_FILE.before-cicd" "$UNIT_FILE"; $SUDO systemctl daemon-reload; $SUDO systemctl restart "$UNIT"; exit 1; fi
  fi
  rm -f "$SHARED/takeover"
  # let the deploy user restart the unit without a password (Amazon Linux/Ubuntu default users already can)
  [ -z "$SUDO" ] || $SUDO -l systemctl restart "$UNIT" >/dev/null 2>&1 || echo "Note: $USER needs passwordless sudo for: systemctl restart $UNIT"
else
  say "pm2"
  if ! command -v pm2 >/dev/null; then npm i -g pm2 >/dev/null 2>&1 || $SUDO npm i -g pm2; fi
  pm2 -v
  # start pm2 (and the app) again after a reboot
  STARTUP="$(pm2 startup systemd -u "$USER" --hp "$HOME" 2>/dev/null | grep -E '^sudo ' || true)"
  [ -n "$STARTUP" ] && { eval "${STARTUP/sudo /$SUDO }" >/dev/null 2>&1 && echo "pm2 will start on boot" || echo "Run this once to start pm2 on boot: $STARTUP"; }
  say "What serves the site today"
  PID="$(ss -ltnpH "sport = :$PORT" 2>/dev/null | grep -oP 'pid=\K[0-9]+' | head -1 || true)"
  [ -z "$PID" ] && command -v lsof >/dev/null && PID="$(lsof -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null | head -1 || true)"
  [ -z "$PID" ] && PID="$($SUDO ss -ltnpH "sport = :$PORT" 2>/dev/null | grep -oP 'pid=\K[0-9]+' | head -1 || true)"
  TAKEOVER=""
  if [ -n "$PID" ]; then
    PM2NAME="$(pm2 jlist 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const p=JSON.parse(s);const want=+process.argv[1];const f=x=>x.pid===want;const hit=p.find(f);console.log(hit?hit.name:"")}catch{console.log("")}})' "$PID")"
    PUNIT="$(ps -o unit= -p "$PID" 2>/dev/null | tr -d ' ' || true)"
    # pm2's child may be the listener; walk up to the pm2-managed parent
    [ -z "$PM2NAME" ] && PM2NAME="$(pm2 jlist 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const p=JSON.parse(s);console.log((p.find(x=>x.pm2_env&&x.pm2_env.status==="online"&&String(x.pm2_env.PORT||x.pm2_env.env?.PORT||"")===process.argv[1])||{}).name||"")}catch{console.log("")}})' "$PORT")"
    if [ "$PM2NAME" = casa-fornella-web ]; then TAKEOVER=""          # already the pipeline's own process
    elif [ -n "$PM2NAME" ]; then TAKEOVER="pm2:$PM2NAME"
    elif [ -n "$PUNIT" ] && [[ "$PUNIT" == *.service ]] && [[ "$PUNIT" != user@* ]] && [[ "$PUNIT" != session-* ]]; then TAKEOVER="systemd:$PUNIT"
    else TAKEOVER="pid:$PID"; fi
    echo "Port $PORT is used by pid $PID ($(ps -o args= -p "$PID" | cut -c1-90)) -> ${TAKEOVER:-pipeline app}"
  else echo "Nothing is listening on $PORT yet."; fi
  if [ -n "$TAKEOVER" ]; then echo "$TAKEOVER" > "$SHARED/takeover"; echo "The first pipeline deploy will stop it and take over port $PORT (and restart it if that deploy fails)."; else rm -f "$SHARED/takeover"; fi
fi

say "Deploy key for GitHub Actions"
KEY="$HOME/.ssh/casa_fornella_deploy"
mkdir -p ~/.ssh && chmod 700 ~/.ssh
[ -f "$KEY" ] || ssh-keygen -q -t ed25519 -N '' -C "github-actions@casa-fornella" -f "$KEY"
PUB="$(cat "$KEY.pub")"
touch ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys
grep -qF "$PUB" ~/.ssh/authorized_keys || echo "no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty $PUB" >> ~/.ssh/authorized_keys
HOSTIP="$(curl -fsS --max-time 3 -H "X-aws-ec2-metadata-token: $(curl -fsS --max-time 3 -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 60' 2>/dev/null)" http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || curl -fsS --max-time 5 https://checkip.amazonaws.com || true)"

say "Done. Add these GitHub repository secrets (Settings > Secrets and variables > Actions):"
echo "EC2_HOST         = your domain (e.g. casa-fornella-pizzeria.duckdns.org) or the Elastic IP ${HOSTIP}"
echo "EC2_USER         = $USER"
echo "EC2_KNOWN_HOSTS  = (the line below)"
ssh-keyscan -T 5 -t ed25519 localhost 2>/dev/null | grep -v '^#' | sed "s/^localhost/${HOSTIP:-HOST}/" | head -1
echo "EC2_SSH_KEY      = (everything between the lines below, including BEGIN/END)"
echo "-----8<-----"; cat "$KEY"; echo "-----8<-----"
echo
echo "The EC2 security group must allow SSH (port 22) from GitHub Actions."
