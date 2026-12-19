#!/usr/bin/env bash
set -euo pipefail
[[ "$GITHUB_ACTIONS" = true && "$RUNNER_OS" = Linux && $(id -u) != 0 ]]
[[ "$1" =~ ^(udp|tcp)$ ]]
bind=127.0.0.1
if [[ -n ${RELAY_LAB:-} ]]; then
  [[ $(ip -o link show | grep -c 'link[1-4]@') = 4 && -z $(ip route show default) ]]
  bind=192.0.2.10
else
  [[ $(ip -o link show | cut -d' ' -f2 | sort | xargs) = "arena: lo:" ]]
fi
echo "Isolated network ready"
umask 077
dir=${RELAY_LAB:-$(mktemp -d)}
export NODE_PATH="$RUNNER_TEMP/df3/node_modules"
turn="$RUNNER_TEMP/turn"
openssl rand -hex 32 > "$dir/secret"
openssl req -x509 -newkey rsa:2048 -noenc -days 1 -subj /CN=127.0.0.1 -addext subjectAltName=IP:127.0.0.1 -keyout "$dir/key" -out "$dir/cert" 2>/dev/null
cat > "$dir/turn.conf" <<EOF
listening-ip=192.0.2.10
relay-ip=192.0.2.10
listening-port=3478
min-port=50100
max-port=50200
realm=lab.invalid
no-cli
no-tls
no-dtls
no-tcp-relay
no-multicast-peers
use-auth-secret
static-auth-secret=$(cat "$dir/secret")
user-quota=16
total-quota=64
pidfile=$dir/turn.pid
userdb=$dir/turn.sqlite
log-file=stdout
EOF
LD_LIBRARY_PATH="$turn/usr/lib/x86_64-linux-gnu:$turn/lib/x86_64-linux-gnu:$turn/usr/lib" "$turn/usr/bin/turnserver" -v -c "$dir/turn.conf" > "$dir/turn.log" 2>&1 &
relay=$!
python3 -m http.server 8080 --bind "$bind" --directory docs > "$dir/http.log" 2>&1 &
web=$!
node -e "require('peer').PeerServer({host:'$bind',port:9001,path:'/df3'})" > "$dir/peer.log" 2>&1 &
signal=$!
trap 'kill "$relay" "$web" "$signal" 2>/dev/null || true; rm -f -- "$dir/secret" "$dir/turn.conf" "$dir/key" "$dir/turn.log" "$dir/peer.log"' EXIT
sleep 1
kill -0 "$relay" "$web" "$signal" || { echo "Lab startup failed"; ldd "$turn/usr/bin/turnserver" | grep 'not found' || true; exit 1; }
ss -lntu | grep -q '192.0.2.10:3478' || { echo "TURN listener missing"; exit 1; }
node qa/relay/issuer.test.cjs
if [[ -n ${RELAY_LAB:-} ]]; then
  touch "$dir/ready"
  for seat in 1 2 3 4; do
    for attempt in {1..300}; do
      if [[ -s "$dir/seat$seat" ]]; then break; fi
      sleep .1
    done
    [[ -s "$dir/seat$seat" ]] || { echo "Seat $seat never started"; exit 1; }
  done
fi
node qa/browser/relay-readiness.js "$dir" "$1" || {
  echo "Lab allocations $(grep -ci 'allocate processed, success' "$dir/turn.log" || true) errors $(grep -ci 'error' "$dir/turn.log" || true) denied $(grep -ci 'forbidden' "$dir/turn.log" || true)"
  exit 1
}
