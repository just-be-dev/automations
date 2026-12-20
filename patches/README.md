# Dependency patches

Bun applies these patches on install through `patchedDependencies` in `package.json`. Each patch is tied to an exact version. When you upgrade a patched package, check whether upstream fixed the problem. Then either drop the patch or recreate it with `bun patch <pkg>` and `bun patch --commit node_modules/<pkg>`, and update this file.

Every patch needs an entry here. Inside the patched code, mark the change with a `PATCH(automations)` comment.

## Alchemy's Vite dev proxy hangs requests the Studio forwards

Patches `@alchemy.run/cloudflare-runtime@2.0.0-beta.88` (`src/vite/worker-request.ts` and its build in `dist/vite/node/worker-request-*.mjs`; until beta.85 the build was inlined in `dist/vite/node/plugin.mjs`). beta.88 still sends `Expect: 100-continue`.

**Symptom.** Under `alchemy dev`, every request with a body sent to the Studio's `/api/*`, such as `POST /api/mcp` or `POST /api/changes`, hung until the client gave up. The same request sent straight to the Api's port, or with no body, was answered. Under beta.83 it worked.

**Cause.** Since beta.85, `forwardWorkerRequest` sends a request with a body to workerd with `Expect: 100-continue`, and pipes the body only after workerd answers `100 Continue`. workerd answers that only when the Worker reads the body itself. The Studio's edge (`edge.ts`) doesn't read it: it hands the request to the `API` service binding (`env.API.fetch(request)`), so the 100 never comes and the body is never sent. Removing the `expect` header in the edge doesn't help.

**Patch.** `hasBody` is always `false`, so no request asks for `100 Continue` and every body is piped at once, as before beta.85. Upstream added the wait to avoid racing a Worker that answers without reading an upload (a 413). This app has no such route.

**Remove when** Alchemy's Vite proxy forwards a body that a Worker hands to a service binding. Check under `mise run dev`: `curl -X POST -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"ping"}' $STUDIO_URL/api/mcp` must answer at once.

## humanlayer channels on Alchemy beta.85 and Effect 4.1

Patches `@humanlayer/channels-delivery@0.1.0`, `@humanlayer/channels-slack@0.1.0` and `@humanlayer/channels-alchemy-cloudflare@0.1.0`, the latest releases.

**Symptom.** After the move to `alchemy@2.0.0-beta.85` and `effect@4.1`, every module that reached the Slack channels failed to load: `Export named 'Crypto' not found in module 'effect'`, and `Cannot find module 'alchemy/Cloudflare'`. The Slack tests and the `Channels` Worker broke with them.

**Cause.** The packages were built against `effect@4.0` and `alchemy@2.0.0-beta.83`:

1. Effect 4.1 removed the `Crypto` module and its `Crypto.Crypto` service. Its replacements are per-family services under `effect/crypto`, such as `SecureRandom` and `Digest`, and `BrowserCrypto.layer` provides them all.
2. Alchemy beta.84 moved the Cloudflare provider out of `alchemy` into `@alchemy.run/cloudflare`, so `alchemy/Cloudflare` no longer exists.

**Patches.**

- In each `dist` file that used `Crypto` from `effect`, the import is dropped. A file that used `Crypto.Crypto` gets a local `Crypto` shim instead. In `.js` it is an Effect that reads `SecureRandom` and `Digest` and offers the three methods the packages call: `randomBytes`, `randomUUIDv4` and `digest('SHA-256', …)`. In `.d.ts` it is a type alias for `SecureRandom | Digest`. `MailboxProcessing.js` captures and provides `SecureRandom` and `Digest` where it used to capture and provide `Crypto.Crypto`. These operations can no longer fail, so the packages' `catchTag('PlatformError')` around them never fires.
- `channels-alchemy-cloudflare` imports `@alchemy.run/cloudflare` instead of `alchemy/Cloudflare` (`MailboxStorage` and the `ChannelsCloudflare` types).

**Remove when** humanlayer/effect-channels publishes releases built on `effect@4.1` and `@alchemy.run/cloudflare`. Check that `bun run test` passes, `src/channels/slack.test.ts` included, and that a Slack message still reaches a run under `alchemy dev`.

## pi-ai gives up on Unified Billing's rate limit

Patches `@earendil-works/pi-ai@1.10.0`. 1.10.0 still lists `billing` among the quota phrases.

**Symptom.** With Claude through AI Gateway, paid by Cloudflare Unified Billing, a turn failed at once with `Agent did not answer: model_error (Unified billing rate limited)` whenever a few calls ran together, such as eval trials in parallel. pi never retried it.

**Cause.** pi-durable retries a failed model call only when pi-ai's `isRetryableAssistantError` (`dist/utils/retry.js`) says so. That function checks a list of quota and billing phrases first, so that an exhausted balance isn't retried, and one of them is `billing`. Unified Billing's throttle message contains "billing", so it matched as exhausted quota before the `rate.?limit` pattern that would have retried it.

**Patch.** `isRetryableAssistantError` treats a message matching `unified billing rate limited` as retryable before it checks the quota phrases. Every other message is classified as before, so real quota and billing errors still aren't retried.

Claude calls now authenticate with the Anthropic key stored on the `default` gateway (BYOK), so they reach Unified Billing only if that key is missing or not under the `default` alias. The patch stays as a guard for that fallback.

**Remove when** pi-ai classifies Unified Billing's rate limit as retryable, or Cloudflare words it without "billing". Check by running `mise run eval assistant --trials 3 --concurrency 8` with the planner model on Claude: no trial should fail with `Unified billing rate limited`.
