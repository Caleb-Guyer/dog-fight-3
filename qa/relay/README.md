# Dog Fight 3 · Optional room relay

For the person running the relay. This package issues temporary credentials to the game. It does not include a hosted relay or change the public game. Keep the entire folder outside the website.

## What the operator supplies

- A maintained [coturn installation](https://github.com/coturn/coturn) with working DNS, a valid certificate, synchronized clocks and a budget for bandwidth. Verify UDP and TLS over TCP separately from outside the host network.
- A maintained Node.js runtime with no third-party npm packages needed for the issuer.
- A public HTTPS reverse proxy for the credential endpoint. Only this proxy should reach the issuer. Keep the local server and secret inaccessible to other tenants.
- One game origin, a traffic limit, an on-call contact, a privacy notice and a shutdown plan. Agree on the expected number of simultaneous rooms before accepting a launch load.

## Operator procedure

1. Run `node --test issuer.test.cjs` from the extracted directory. It uses no network.
2. Put a new 32-byte random value encoded as 64 lowercase hexadecimal characters in a protected file readable only by the operator and service account. The text in that file is the shared secret. Keep it out of shell arguments, deployments, diagnostics, version control and browser code. Give the TURN server the same text via its protected server configuration. Use [coturn REST authentication](https://github.com/coturn/coturn/blob/master/README.turnserver) with `use-auth-secret` and a dedicated realm. Disable anonymous access. Plan rotation and test that unauthenticated allocations are rejected.
3. Use the [coturn configuration reference](https://github.com/coturn/coturn/blob/master/examples/etc/turnserver.conf) for allocation quotas, bandwidth caps, port ranges and peer restrictions. Block destinations on internal, link-local, metadata, multicast, loopback and reserved ranges for both IP families. Enforce egress policy at the network layer too. Keep management ports private. Do not use the CI lab configuration on a server.
4. Copy `config.example.json` outside the web root. Replace the example names with actual tested service names. The origin is the exact game origin without a trailing slash or path. Pages projects belonging to the same account can share an origin. The sample limit of eight grants per rolling minute is for a small pilot. Size the real limit for initial joins, retries, and automatic renewal. Use a lifetime of 120 to 3,600 seconds. The sample uses 30 minutes.
5. Under a restricted service account, run `node issuer.cjs /private/config.json /private/secret` with the actual file paths. The listener binds only to `127.0.0.1:9471`. Proxy only HTTPS GET requests for `/rooms` without query strings. Preserve the Origin header. Disable caching, redirects and logging of credentials, request bodies and responses. Keep cookies and authorization headers away from this path.
6. Set per-client request limits, a shared ceiling across replicas, strict cost and bandwidth caps, and alerts. This is an anonymous game. An Origin check protects browser access only. Any client able to imitate that header can request temporary credentials. Each grant can authorize multiple allocations. If the operator cannot accept that exposure, keep the service private and the setting off.
7. In a staging copy of the game, set `relayIssuer` in `docs/online.js` to the fixed public HTTPS endpoint. Run `npm run build --prefix tools` and `npm run check --prefix tools` from the game package root. Publish the full rebuilt site. Both room types must use the new connection script after a page reload. Check again after removing the endpoint to make sure new rooms stop requesting credentials. Confirm the game uses the intended server in the browser and that access to Help and offline play needs no connection to the issuer. No room code or user-supplied server name should set the endpoint.
8. Publish details of what network information the proxy and relay see, how long it is retained and how to report trouble. Get operator sign-off on cost, capacity and availability before changing the live endpoint.

## Acceptance

Use the accompanying room readiness checklist. From different homes and cellular, compare direct and forced-relay joins in Duel and Group. Confirm selected candidate types, visible progress, cancellation, a completed match, matching results and a rematch. Include a late fourth seat after the first credentials expire and a data-channel interruption in play. Turn the issuer off in staging. Confirm direct rooms still work, failures give recovery instructions and no stale request opens a second room.

Watch server ingress and egress separately, concurrent allocations, dropped packets, credential failures, rate limits, p95 join time and disconnects. Test a busy room and a burst of new rooms. A single hosted match cannot establish production capacity. Use aggregate counters only. Never collect invite codes, player names, raw diagnostics, credentials or IP addresses in the player feedback sheet.

## Recovery

For an outage, disable the endpoint, return the game setting to the empty string, rebuild, smoke-test and restore the last working preview. Existing allocations may persist. For suspected misuse, stop issuing grants, revoke or rotate secrets, terminate abusive allocations on the server and verify usage has fallen before restoring service. Tell players to reload both games, try another host or network and use local play while service is down.
