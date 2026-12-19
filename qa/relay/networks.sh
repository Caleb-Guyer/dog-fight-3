#!/usr/bin/env bash
# Runs only inside a fresh GitHub-hosted network and mount namespace.
set -euo pipefail
[[ "$1" != root && $(ip -o link show | cut -d' ' -f2) = lo: ]]
[[ "$3" =~ ^(udp|tcp|tls)$ && "$2" = /home/runner/work/_temp ]]
[[ $(readlink /proc/self/ns/net) != $(readlink /proc/1/ns/net) ]]
ip link set lo up
ip link add arena type dummy
ip addr add 192.0.2.10/32 dev arena
ip link set arena up
ports=3478,8080,9001,9471
if [[ "$3" = tls ]]; then
  # This mount and the port mapping exist only inside the private lab.
  # External seat traffic goes to 443. The relay runs unprivileged on 5349.
  ports=443,8080,9001,9471
  mount --make-rprivate /
  mount -t tmpfs -o mode=0755 tmpfs /mnt
  printf '127.0.0.1 localhost\n192.0.2.10 relay.df3.test\n' > /mnt/df3-lab-hosts
  mount --bind /mnt/df3-lab-hosts /etc/hosts
  iptables -t nat -A PREROUTING -d 192.0.2.10 -p tcp --dport 443 -j DNAT --to-destination 192.0.2.10:5349
fi
mkdir -p /run/netns
mount -t tmpfs -o mode=0755 tmpfs /run/netns
# Each seat can reach the server only. No default route or player-to-player link.
for i in 1 2 3 4; do
  net=seat$i
  server=198.51.100.$((4*i+1))
  client=198.51.100.$((4*i+2))
  ip netns add "$net"
  ip link add "link$i" type veth peer name home netns "$net"
  ip addr add "$server/30" dev "link$i"
  ip link set "link$i" up
  ip -n "$net" link set lo up
  ip -n "$net" link set home up
  ip -n "$net" addr add "$client/30" dev home
  ip -n "$net" route add 192.0.2.10/32 via "$server"
  # The parent controls the hosted browser via the directly attached subnet.
  # Only the service address is filtered. Broadcast, public and other seats have no route.
  if [[ "$3" = udp ]]; then
    ip netns exec "$net" iptables -A OUTPUT -d 192.0.2.10 -p udp --dport 3478 -j ACCEPT
  fi
  ip netns exec "$net" iptables -A OUTPUT -d 192.0.2.10 -p tcp -m multiport --dports "$ports" -j ACCEPT
  ip netns exec "$net" iptables -A OUTPUT -d 192.0.2.10 -j DROP
  if ip -n "$net" route get 198.51.100.$((4*(i%4+1)+2)) >/dev/null 2>&1; then exit 1; fi
  echo "Seat $i isolated"
done
# All application processes, dependencies and browsers run under the unprivileged runner account.
dir=$(runuser -u "$1" -- mktemp -d)
user_cmd=(runuser -u "$1" -- env GITHUB_ACTIONS=true RUNNER_OS=Linux RUNNER_TEMP="$2" PATH="$4" NODE_PATH="$2/df3/node_modules" RELAY_LAB="$dir")
pids=()
trap 'for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done' EXIT
if [[ "$3" = tls ]]; then
  # Count IP bytes on the relay leg only. No packet captures. The incoming
  # port has already been translated, and the outbound source is still 5349.
  iptables -t mangle -A INPUT -i link+ -p tcp --dport 5349
  iptables -t mangle -A OUTPUT -o link+ -p tcp --sport 5349
  (
    while true; do
      inbound=$(iptables -t mangle -nvxL INPUT | awk '/dpt:5349/{print $2}')
      outbound=$(iptables -t mangle -nvxL OUTPUT | awk '/spt:5349/{print $2}')
      [[ "$inbound" =~ ^[0-9]+$ && "$outbound" =~ ^[0-9]+$ ]] || exit 1
      printf 'Relay totals %s %s %s\n' "$(date +%s%3N)" "$inbound" "$outbound"
      sleep 1
    done
  ) &
  pids+=("$!")
fi
for i in 1 2 3 4; do
  ip netns exec "seat$i" "${user_cmd[@]}" node qa/relay/seat.cjs "$i" &
  pids+=("$!")
done
"${user_cmd[@]}" bash qa/relay/lab.sh "$3"
