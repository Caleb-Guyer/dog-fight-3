#!/usr/bin/env bash
# Runs only inside a fresh GitHub-hosted network and mount namespace.
set -euo pipefail
[[ "$1" != root && $(ip -o link show | cut -d' ' -f2) = lo: ]]
[[ "$3" =~ ^(udp|tcp)$ && "$2" = /home/runner/work/_temp ]]
[[ $(readlink /proc/self/ns/net) != $(readlink /proc/1/ns/net) ]]
[[ "$5" =~ ^(30|80|150|250)$ ]]
ip link set lo up
ip link add arena type dummy
ip addr add 192.0.2.10/32 dev arena
ip link set arena up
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
  ip netns exec "$net" iptables -A OUTPUT -d 192.0.2.10 -p tcp -m multiport --dports 3478,8080,9001,9471 -j ACCEPT
  ip netns exec "$net" iptables -A OUTPUT -d 192.0.2.10 -j DROP
  if ip -n "$net" route get 198.51.100.$((4*(i%4+1)+2)) >/dev/null 2>&1; then exit 1; fi
  # Traffic shaping applies only to outbound packets headed for the isolated TURN listener.
  # Every round trip crosses two client-to-server legs, with independent delay and loss.
  latency=$(( $5 / 2 ))
  ip netns exec "$net" tc qdisc add dev home root handle 1: prio bands 3 priomap 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0
  ip netns exec "$net" tc qdisc add dev home parent 1:3 handle 30: netem delay "${latency}ms" 3ms loss 0.3%
  ip netns exec "$net" tc filter add dev home protocol ip parent 1: prio 1 u32 match ip dst 192.0.2.10/32 match ip dport 3478 0xffff flowid 1:3
  echo "Seat $i isolated"
done
# All application processes, dependencies and browsers run under the unprivileged runner account.
dir=$(runuser -u "$1" -- mktemp -d)
user_cmd=(runuser -u "$1" -- env GITHUB_ACTIONS=true RUNNER_OS=Linux RUNNER_TEMP="$2" PATH="$4" NODE_PATH="$2/df3/node_modules" RELAY_LAB="$dir" GAME_RTT="$5")
pids=()
trap 'for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done' EXIT
for i in 1 2 3 4; do
  ip netns exec "seat$i" "${user_cmd[@]}" node qa/relay/seat.cjs "$i" &
  pids+=("$!")
done
result=0
"${user_cmd[@]}" bash qa/relay/lab.sh "$3" || result=$?
for i in 1 2 3 4; do
  ip netns exec "seat$i" tc -s qdisc show dev home | grep 'qdisc netem' -A 1
done
exit "$result"
