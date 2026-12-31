# Changelog

## Unreleased

### Added

- **OAuth sign-in on the hosted server.** A rejected or missing credential on `POST /mcp` now answers 401 with `WWW-Authenticate: Bearer resource_metadata="https://mcp.1claw.co/.well-known/oauth-protected-resource"`, so clients that implement MCP authorization (claude.ai, ChatGPT, Claude Code, Cursor, VS Code) can start "Sign in with 1Claw" instead of needing an API key. A vault outage still answers without the header, so it does not send anyone to a sign-in page.
- An agent JWT limited to one vault (what OAuth issues) is admitted without `X-Vault-ID`.
- The protected-resource metadata is also served at `/.well-known/oauth-protected-resource/mcp` (RFC 9728 path form).

### Fixed

- The protected-resource metadata named the vault's internal Cloud Run address as its authorization server, which does not match the server's own issuer (`https://api.1claw.co`). It now reads `ONECLAW_OAUTH_ISSUER` (default `https://api.1claw.co`), and advertises the `mcp` scope instead of `openid profile email`.
- `rotate_and_store` without `type` stored the new version as `api_key`, whatever the secret was. It now keeps the current type, and writes nothing if it cannot find one.
- A failed agent profile fetch during a refresh dropped the cards, memory, directory, relay and treasury tools. The last full result is now kept.
- The 15-minute and post-403 entitlement refresh read the flags cached from the last key exchange, so a revoked toolset stayed offered until the token expired. It now exchanges the key again, at most once a minute.
- `search_agent_directory` could only show the first page. It now takes `page`, and sends `per_page`, the parameter the API reads, where it sent `page_size`.
- `approve_pending_approval` reported a rejection as "rejectd".
- `get_env_bundle` kept the quotes around values, read `export KEY=value` as a variable named `export KEY`, and cut quoted values after their first line. It now reads the syntax that `1claw env push` accepts.

## 0.64.3 (2026-11-29)

### Added

- **Full lifecycle for a platform connection's runtime (plt_ auth).** `platform_update_connection_runtime` (PATCH: name, env_public, idle_timeout_secs, startup_command, expose_http, slug, inbound_auth, keep_warm, persistent_volume; image, source repo and shell settings stay the end user's to change), `platform_manage_connection_runtime` (start, stop, restart) and `platform_get_connection_runtime_logs` (sanitized entries, no password step-up, every read audited in the end user's org).
- `keep_warm` and `persistent_volume` on `platform_create_connection_runtime`, plus `inbound_auth`, `env_public`, `idle_timeout_secs` and `startup_command`, which the vault already accepted. `keep_warm` keeps one instance alive between requests so in-memory state and background work survive. `persistent_volume` mounts a folder at `/data` that survives restarts, redeploys and image updates; it is object storage mounted as files, not a block device. Both need a preset with at least 1 vCPU (medium or larger); the volume also needs a paid plan. Changes to either take effect at the next start.

### Changed

- `startup_command` is documented and checked at the vault's new limit of 8192 bytes (was 2048).
- 166 tools (165 hosted), up from 163; `tool-manifest.json` regenerated. The README and `plugin.json`, which still said 160 and 155, now say 165.
- `@1claw/mcp-vault` and `@1claw/mcp-guard` move to 0.64.3 in lockstep.

## 0.64.2 (2026-11-19)

Security release. No tool names, parameters or behaviour change for a client within the limits.

### Security

- **Rate limiting on `POST /mcp` (MCPRATE-P2).** The HTTP transport's limiter now runs in `authenticate`, so `/mcp` itself is limited and answers with `RateLimit-*` headers and 429. Before, it sat in Hono middleware that fastmcp only reaches for unhandled routes.
- **Client IP behind a proxy (MCPRATEIP-P2).** The proxy-supplied client IP is trusted only when the request carries the shared proxy secret, so one caller can no longer pick its own rate-limit bucket or share everyone else's.
- **Dependencies:** `hono ^4.13.16`, `@hono/node-server ^2.1.6`, `glob ^14.0.2`; overrides `follow-redirects >=1.16.2 <2` (CVE-2026-116689) and `qs >=6.16.1`. Dev only: `vite 8.3.8` and `vitest 4.1.12` (vite GHSA-9jrq-w75r-8gcw and related, @vitest/mocker GHSA-qxg6-89mg-rqv8). `npm audit` reports 0 vulnerabilities.
- `@1claw/mcp-vault` and `@1claw/mcp-guard` move to 0.64.2 in lockstep.

## 0.64.1 (2026-10-24)

Dependency security release. No tool names, parameters or behaviour change.

### Security

- **zod 3 to 4 (`^4.6.6`).** GHSA-mrhx-c7xc-m3w5: zod before 4.6.6 collects one issue per failing array element with no cap, so a large array sent to a tool can exhaust the server's memory. There is no 3.x fix. Tool schemas are unchanged; `z.record(value)` is now written `z.record(z.string(), value)`, which zod 4 requires and which produces the same JSON Schema object with `propertyNames: {type: "string"}`. All 161 tool schemas were converted to JSON Schema to check.
- **undici `^7.30.1`** (GHSA-xjj6-f33q-929c, content-encoding DoS; GHSA-4qv8-2p9j-2685, EventSource memory).
- **npm overrides:** `body-parser >=2.4.0` (GHSA-27r3-jxmh-p828, via `@modelcontextprotocol/sdk > express`), `follow-redirects 1.16.1`, `ip-address >=10.7.4`, `fast-uri >=3.1.9`. `npm audit --omit=dev` reports 0 vulnerabilities.
- `@1claw/mcp-vault` and `@1claw/mcp-guard` move to 0.64.1 in lockstep with the same undici and zod ranges.

## 0.64.0 (2026-10-19)

Checked every tool against the vault's routes and request/response shapes as of 2026-10-19.

### Added

- **Approvals are reported, not mistaken for results.** A 202 from the vault (`awaiting_approval` / `approval_required` with `approval_id`, or a consensus `pending_approval` with `pending_approval_id`) used to be rendered as a normal answer, so `submit_transaction` printed "ID: undefined" and the sign tools printed "From: undefined" with the approval id dropped. `submit_transaction`, `sign_transaction`, `sign_message`, `sign_typed_data`, `sign_digest` and `create_delegation` now return the approval id and the next step (`client/error.ts` `pendingApprovalOf` / `describePendingApproval`).
- `approval_id` on `submit_transaction`, `sign_message`, `sign_typed_data`, `sign_digest` and `create_delegation`, and `resume_tx_id` on `submit_transaction`, so an agent can finish what an approval unblocked. The vault already accepted both.
- `list_signing_keys` shows a key's `custody` (`server` or `client_tss`) and flags a self-custody key that is not backed up. `get_transaction` shows `from_address`, `block_number` and `confirmed_at` from the receipt reconciler.

### Changed

- When the vault refuses server signing for a self-custody key, the message no longer tells the agent to use a passkey; it says an agent co-signs such a key only from a runtime the owner provisioned with a share.
- Error bodies that are not problem details are read: guardrail denials (`reason_code`, `limit`, `current`, `attempted`, `retry_after_seconds`, `approval_available`) instead of "HTTP 403", the x402 `payment_required` message and `required_usd` on a 402, and `upgrade_required` plan gates.
- `test_binding` takes `timeout_ms` 1000-30000, the range the vault clamps to (was 100-60000).
- `create_binding` documents that Postgres/MySQL credentials accept only `sslmode` verify-full or disable (MySQL `ssl-mode` VERIFY_IDENTITY or DISABLED), and `allowed_request_headers` for custom/gRPC bindings. `sign_digest` documents `raw_signing_policy` and that platform-added agents start with raw signing off.

### Fixed

- `sign_transaction` no longer offers `raw_transaction` / `tron_transaction`, which `SignTransactionRequest` does not have (the vault dropped them silently).
- `runtime_status` picks the agent's own runtime. `GET /v1/runtimes` ignores `agent_id`, so with a human token it reported the first runtime in the org.
- README: 15 tools that were missing from the tool table, a note on self-custody keys and approvals, and the registry version. `server.json` and `plugin.json` were at 0.63.6 and 0.63.0; all versions are now 0.64.0 (with `@1claw/mcp-vault` and `@1claw/mcp-guard` in lockstep).

## 0.63.0 (2026-09-17)

### Added

- **`@1claw/mcp-vault` and `@1claw/mcp-guard`** (plan Phase 3). Two split packages built from this tree: `mcp-vault` installs only the `vault` and `approvals` toolset modules and ships a `VaultClient` (core + secrets + approvals) — no signing, execute, cards, memory, platform or admin code is in the package; `mcp-guard` is `inspect_content` alone with no vault client at all. `scripts/prune-dist.mjs` keeps only the runtime import closure after `tsc`, and `split_packages.test.ts` fails if a forbidden file becomes reachable from either entry. Lockstep versions.

### Changed

- **Bootstrap moved to `core/server.ts`.** `startServer({ name, version, modules, createClient, localOnly?, instructions? })` builds and starts the server; the entrypoint decides which toolset modules and which client class it gets. `toolsets.ts` no longer imports every module — the entrypoint calls `installToolsets()`, and `core/session.ts` takes its client from `installClientFactory()`. `index.ts` is 20 lines.
- Tool modules import the client as a type only (and `OneClawApiError` from `client/error.ts`), so a tool's runtime footprint is itself plus the security module.

## 0.62.1 (2026-09-17)

### Changed

- **Client split (plan Phase 2).** `client.ts` (2,155 lines, one class) is now `client/core.ts` (auth, exchange, request primitive) plus 14 per-domain mixin classes (`secrets`, `intents`, `execute`, `platform`, `admin`, …) assembled into the same `OneClawClient` facade, so no tool changed. `import_boundaries.test.ts` pins that domains only extend core and never import each other, and that every domain method resolves on the facade. `src/client.ts` is a re-export shim.
- **Module split (plan Phase 2).** Each toolset is now a module under `src/toolsets/` that owns its tool list and gate description; `toolsets.ts` derives the catalog from them; the five tools that lived inline in `index.ts` moved to `src/tools/{secret_versions,env}.ts`; session state moved to `src/core/`. `import_boundaries.test.ts` enforces that toolset modules import only tools + client (never each other), tools never reach up, and `@1claw/mcp/security` stays dependency-light. `index.ts` is 760 lines, down from ~1170. No tool renamed, no behaviour change (prod stdio probe: 52 tools before and after).

- **Entitlements from the token exchange.** Vault ≥ 0.61.17 returns `entitlements` on `POST /v1/auth/agent-token`; the server uses it and skips the `GET /v1/agents/{id}` round trip. It also carries `treasury_signer` and `has_delegations`, so the `treasury` and `delegation` toolsets now come on by default when the vault says the agent uses them (still opt-in-able otherwise). Older vaults fall back to the profile GET as before.

## 0.62.0 (2026-09-17)

### Changed

- **Entitlement-based toolsets.** Every tool now belongs to a toolset (`src/toolsets.ts`) and a session is only offered the toolsets its agent is entitled to: `inspect`, `vault` and `approvals` always; `intents`, `execute`, `cards`, `memory`, `channels`, `directory` from the agent's flags; `treasury`, `delegation`, `chat`, `automations`, `runtimes`, `notification` by explicit opt-in (`ONECLAW_MCP_TOOLSETS` / `X-1Claw-Toolsets`); `admin` and `platform` never on an agent session. A vault-only agent sees ~24 tools instead of 155. `all` means everything the agent could use — it still excludes `admin`/`platform` and cannot add a flag-gated set.
- **`execution_require_tee` hides secret reads** (`get_secret`, `get_env_bundle`, `resolve_env`) and keeps writes/metadata, matching what the vault will actually allow.
- **One client per session.** Hosted mode used to build a fresh `OneClawClient` — and re-run the API-key exchange, vault probe and now the profile read — on every tool call, because the HTTP layer calls `authenticate` per request. Admissions are memoised by credential (10 min) and the same session object is reused, so the exchange happens once.
- **Entitlements are re-resolved** every 15 minutes and immediately after a `403` from the vault; hosted sessions get `notifications/tools/list_changed` when the visible set changes. Over stdio the set is fixed at startup — restart to pick up flag changes.
- **Degraded lookups are visible.** Each admission logs `toolsets=… lookup=full|jwt_only|failed`; a degraded lookup only ever narrows.
- **`resolve_env` joins the secret-carrying tool list** (its values are registered for redaction and it is exempt from output redaction like `get_secret`), and the hide list / redaction list now derive from one place.
- **Secret redaction cache evicts per agent.** The 1000-entry cap is applied per scope so one agent filling its bucket cannot evict another's entries; the scope is the agent id, with vault id only as a logged fallback.
- `vault://secrets` is gated like `list_secrets`.
- Added the in-process two-session harness (`hosted_sessions.test.ts`) that boots the real server against a fake vault and diffs `tools/list` between two agents.

## 0.43.1 (2026-08-03)

### Fixed

- **`list_automations` formatting:** Output now uses API fields `is_active`, `trigger_type`, and `cron_expr` (was incorrectly reading non-existent `status` / `schedule` / `description`).

### Changed

- Version bump aligned with platform `0.43.1` clients (OpenAPI / SDK / CLI). Automations create remains human/SDK/CLI (`workflow_spec`); MCP exposes list + trigger only.

## 0.40.3 (2026-07-12)

### Fixed

- **Agent id resolution in static-token mode:** When authenticating with a legacy static agent JWT (`ONECLAW_AGENT_TOKEN`), the client now decodes the agent id from the token's `sub: "agent:<uuid>"` claim. Previously `client.agentId` was left unset in this mode, so every agent-scoped tool (transactions, signing, `execute_http`, bindings, bankr leasing) failed with "Agent ID not resolved". Key-exchange mode (`ONECLAW_AGENT_API_KEY`) is unaffected.

## 0.40.2 (2026-07-12)

### Added

- **Execution Intents tools:** `execute_intent` (generic/non-HTTP intents, e.g. GraphQL), `create_binding` (human-only), `test_binding` (connectivity check), and `list_executions` (recent execution events). These join the existing `execute_http` and `list_bindings` tools.
- Client methods `createBinding`, `testBinding`, and `listExecutions` on the lightweight MCP client.

## 0.12.0 (2026-03-11)

### Security

- **Token validation (httpStream):** The `authenticate` callback now validates the Bearer token against the vault API (`GET /v1/vaults/{vaultId}`). Invalid or expired tokens are rejected at session establishment instead of being passed through.
- **Vault ID cross-check:** When using a JWT with a non-empty `vault_ids` claim, the provided `X-Vault-ID` header is validated against the API. If the vault is not in the token's allowed list, the session is rejected with a clear error.
- **Security inspection for all tools:** `rotate_and_store` and `get_env_bundle` now run through the same input/output security inspection pipeline as the other tools (injections, PII, etc.), instead of bypassing it.

## 0.11.0

- Initial public release with list/get/put/delete secrets, vaults, policies, sharing, and transaction simulation/submit.
