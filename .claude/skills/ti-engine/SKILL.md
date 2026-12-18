---
name: ti-engine
description: "Use whenever working in the ti-engine monorepo (core / web-framework / web-content / tester / cloudflare) or the web-content publishing engine — architecture, package layout, conventions (CommonJS, #alias imports, Alpine CSP, deepFreeze, frozen singletons), authentication and session handling (OpenID Connect with Entra/Google, the admin allowlist, CSP and the request scheme), web-content's content model and visibility rules, deployment, node --test testing, versioning/changelog, npm publishing, and the YouTrack (CA) delivery process. Orient before answering about or editing ti-engine code. Sign-in and configuration questions usually cross into Belleal/competence, which has its own skill — load both."
---

# ti-engine Developer Skill

You are working on the **ti-engine** monorepo — an open-source Node.js microservices framework by Boris Kostadinov. Whenever this skill is invoked, orient yourself fully before answering or making changes.

> **The `competence` HR application used to live here and no longer does.** It was extracted to its own repository, `Belleal/competence`, in CA-120, and carries its own skill. It is still the framework's largest consumer, so it is referenced throughout this document to explain *why* a piece of framework behaviour exists — treat every such mention as a cross-repository reference, not a directory you can open.

**Every package here is Apache-2.0** — see `LICENSE.md`. The repository used to be mixed, with competence under
AGPL-3.0-or-later; that package left, and with it the per-package distinction. When adding a new `.js` file, copy
the header block verbatim from an existing file in the same package.

> **`CLAUDE.md` in the repository root is the other half of this.** It carries the *process* — session start-up,
> commit identity and signing, the code convention, what "done" means, how a PR is driven — and is deliberately
> short and slow-changing. This skill carries everything *volatile*: architecture, package layout, versions,
> counts, invariants. Where the two appear to disagree, **the skill wins on volatile detail and `CLAUDE.md` wins
> on process.** A change that makes anything asserted here wrong ships its skill edit in the same PR; that rule is
> in `CLAUDE.md` under *Definition of done*, and it is the only thing keeping this file honest.

---

## Monorepo Layout

```
ti-engine/                         npm workspace root (v1.3.1; workspaces = packages/*)
├── packages/
│   ├── core/          v1.23.0     Framework foundation (pluggable cache backend — Redis or HTTP, optional messaging, lifecycle, utils) + the D1 state service + the deployment's time zone + a roster of running provider instances, so a call to a stopped service fails at once + shipped TypeScript declarations + a label catalogue in layers (core, each framework package, the application) + a message trace that keeps no token or parameter, one expiring list per chain
│   ├── web-framework/ v1.66.1     Express server + auth (incl. real local auth, per-provider allowed domains, sign-in with a link sent by e-mail) + admin config-management + config drift + Profile/About + ti-charts + role gate + TI_WEB_* env overrides + /health + route seams + content-addressed immutable fragments + opt-in Server-Timing + start-up gate + busy indicator + CSP source additions + no overscroll bounce + the sidebar as a drawer on a narrow screen + the interface language chosen on the sign-in screen + a config change's author by name + only the newest screen lands in `#ti-content` + e-mail notices raised by configurable rules over events, with editable texts, a branded HTML layout, attached files and a per-deployment interval for what waits + scheduled jobs + What's new and Feedback screens an application turns on, Feedback with a picture of the screen, personal information blanked + a page left open across a release reloads at a safe moment + sessions that can be held in the process + its own label catalogue laid under the application's + the shell at a home other than `/` + session hooks that may read a store + Entra's object ID on the session + the screen parts every screen and module builds from + a slot grid, a week of times + its own three screens on the screen standard
│   ├── web-content/   v0.5.5      Content-publishing engine — path-index routing, deny-by-default visibility, SEO documents, feeds, email capture with an optional Turnstile check (WIP)
│   ├── cloudflare/    v0.6.1      The Cloudflare edge — the Worker in front of an application's container, assembled: scanner probes answered there, forwarding headers made true, the container's environment and egress, the order every request is decided in, the mail relay and the jobs cron, and the template a new application copies (WIP)
│   └── tester/        v1.3.5      Reference/example service implementation + the docker-build target
├── .github/workflows/             ci.yml (lint/test/build) · codeql-analysis.yml · npm-publish.yml · cla.yml
├── CLAUDE.md                      The working agreement — process, read at session start (see below)
├── CLA.md · CONTRIBUTING.md       Contributor License Agreement (enforced by cla.yml) + contribution guide
├── LICENSE.md                     The license table — Apache-2.0 for every package
├── docs/superpowers/              specs/ (design records, 2026-07 onward) + plans/ (implementation plans)
├── package.json                   Workspace root; devDeps: ESLint 10 (@eslint/js, @eslint/json, globals), Prettier 3
└── eslint.config.mjs              Flat ESLint config (commonjs, browser+node globals; the @eslint/eslintrc shim was dropped)
```

Dependency direction: `core` is standalone → `web-framework` depends on `core` → **`web-content` depends on both**, and `tester` on `core` alone. **`cloudflare` depends on nothing**: it runs in the Worker in front of an application's container, not in the container. `@cloudflare/containers` and core's state service stay the application's, which passes in what the Worker needs from them (`getContainer`, the state service, the sweep). Keep framework concerns in `core`/`web-framework` and application concerns in the consumer. Each package has its own independent semver version and `CHANGELOG.md`.

Internal dependencies are declared `*` — **except `web-framework` → `@ti-engine/core`, which is `>=1.22.0`** (1.62.0, for `localization.addCatalogue`; `>=1.20.0` from 1.59.0; `>=1.19.0` from 1.42.2, `>=1.18.0` from 1.42.0). It calls `localization.getSystemLanguage()` on every sign-in, and against an older core that throws and refuses everyone; its config store runs on `tools.KeyedLock` (1.19.0); `/app/config`, its jobs and its notice intervals read `@ti-engine/core/time-zone` (1.20.0); `*` also let a consumer's lockfile keep the old core when it installed the new web-framework. Raise that floor whenever web-framework starts relying on a newer core API. **A dependency-update tool loosens both
pins** — it turned `>=1.19.0` into `*` and `@alpinejs/csp` `3.17.4` into `^3.17.4` in 06a86a9, and the second failed
`test/bundled-libraries.test.js` on `master`; restore them after any bulk update (1.51.0, CA-480). The root `package-lock.json` is gitignored and CI runs `npm install`, so a range change needs no lockfile commit — but `npm install` also runs web-framework's `postinstall`, which rewrites `bin/static/scripts/lib/alpinejs-csp.min.js` and `htmx.min.js` from the installed packages; restore them unless refreshing them is the point.

The out-of-repository consumer, `competence`, depends on `core` + `web-framework` by semver range from npm. A breaking change here therefore reaches it only when that range is bumped — which is *after* `npm-publish.yml` has published. That is the regression net this repository lost in CA-120: competence's 1060-test suite used to run in this workspace on every change.

Node: **develop on Node 24, the current LTS.** `.nvmrc` names it, and `ci.yml` and `npm-publish.yml` read it from
there through `node-version-file`, so the version is written once (CA-403). The `engines` floors are a different
thing — what a *consumer* may run, not what this repository is developed on: the workspace root requires
**`>=20.19.0`**; `core` and `cloudflare` require `>=20.12` (core because of native `process.loadEnvFile`, adopted in
core 1.7.0); `web-framework` (1.66.1) and `web-content` (0.5.5) require **`>=22`**, because Helmet 9 does.

**A green run on another major proves less than it looks.** Node 22's runner exits 0 when a `describe` callback
throws — it prints `✖` against the suite and still reports `fail 0` — where 24's fails the run, so a suite that
breaks while building its fixtures passes on 22 and fails in CI (measured on 22.22.2 and 24.21.0). If `node
--version` in a cloud session says anything but the `.nvmrc` major, the environment's setup script has not installed
it: say so, and run the checks on the right major rather than quoting a 22 run as evidence.

`.nvmrc` has two companions that cannot read it, and a move to the next LTS changes all three together: the images'
`FROM` lines (`packages/tester/Dockerfile`, `packages/cloudflare/template/Dockerfile`) and the cloud environment's
setup script, which installs the major into `/opt/node<major>` and puts it first on `PATH`. Node 26 enters Active LTS
on 2026-10-28; the move is a deliberate change, not a floating `lts/*`, because CI floating while the images stay
pinned is the drift this arrangement exists to prevent.

Branches: `master` is the release branch and the PR target. Work lands on a topic branch (`feat/...`, `fix/...`)
opened against it. A long-lived `current` integration branch was used historically and appears throughout the git
history and older PR bodies; it is no longer the working branch.

---

## Conventions & Constraints (read before editing)

- **CommonJS everywhere** — `"type": "commonjs"`; use `require()` / `module.exports`.
- **Internal imports use `#alias`** from each package.json `imports` map (e.g. `#web-config-env`, `#config-drift`, `#auth-manager`, `#definitions`), not relative paths. Cross-package imports use the `exports` map (e.g. `@ti-engine/core/tools`, `@ti-engine/web-framework/config-management`).
- **Alpine.js runs in CSP mode** — in the `web-framework` shell, and therefore in any application built on it (**not** `web-content`, which is server-rendered HTML plus one vanilla script). In HTML Alpine expressions: **no inline `style="..."` attributes** (CSP forbids them — use CSS classes) and **no optional chaining (`?.`)** (the CSP expression evaluator rejects it). `Array`, `Object`, etc. are also unavailable inside template expressions — use the `tiApplication.hasRole(...)`-style JS helpers instead of `Array.isArray(...)` inline.
- **Design-first cadence.** Non-trivial features start from a design record (meta header + running implementation log) and land as small, checkpointed Conventional-Commit steps. **Look in two places:** the owning package's `design/` directory (the older convention, still where competence's shipped feature records and all content source-of-truth docs live) and the repo-root `docs/superpowers/specs/` + `plans/` (the convention from 2026-07 onward).
- **Some committed files are generated — regenerate, don't hand-edit.** In this repository that means the TypeScript declarations under `packages/*/types/`: `npm run build:types` regenerates them and `npm run check:types` fails on stale output.
- **Never promise `immutable` for a URL that isn't content-addressed** — a lesson learned the hard way in both `web-framework` 1.19.0 and `web-content` (browsers honour `immutable` through a manual reload, so a shipped fix never reaches a returning visitor).
- **`.run/*.run.xml` are git-tracked but carry live local credentials** in the working tree — never commit changes to them.
- **deepFreeze on config** — once settings/config are loaded they are immutable; never mutate them in place.
- **Commit as the maintainer, disclose the assist in trailers** — `cla.yml` fails a PR whose commit authors have
  not signed `CLA.md`, and the allowlist holds `Belleal` alone. The identity to set and why it is the correct
  resolution rather than widening the allowlist are in **`CLAUDE.md` → *Start of session***. The repo-specific
  remedy when it has already gone wrong: a commit authored as `Claude <noreply@anthropic.com>` fails `CLAssistant`
  and needs re-authoring with
  `git rebase <base> --exec 'git commit --amend --no-edit --reset-author'` before the PR can go green.
- **`process.loadEnvFile` does not override a variable already in the OS environment.** A stale `export` in the
  shell silently beats a correct `.env`, and the file looks right the whole time — suspect this first whenever
  configuration "is not being read". It cost one full investigation in this repository: the reported cause of the
  Entra lock-out (1.35.0) was "`TI_WEB_AUTH_ADMINS` is not being read", the variable was measured and found to be
  read correctly, the real defect was elsewhere in `auth-manager` — *and* a stale shell export was independently
  masking the fix on the reporter's machine. core 1.12.0 logs which `.env` file was loaded, which narrows this but
  does not answer it: the line reports the **file**, not which value ended up in effect.
- **Config shipped in a release does not reach a seeded deployment on its own.** The store writes a file default
  only when a document has never been written, so a competency or setting added in a release is invisible on any
  environment started before it. That is what the **Configuration drift** panel (web-framework 1.24.0 /
  competence 3.20.0) exists to reconcile — never assume a shipped config change is live, and never tell an operator
  to wipe the Redis volume as the remedy.

---

## Package: core (v1.23.0)

**Role**: Foundational framework. All other packages depend on it. Standalone (no intra-repo deps).

**Layers**:
1. `MessageExchange` (Redis-backed async broker) — envelope/payload split
2. `ServiceInstance` → `ServiceConsumer` → `ServiceProvider` (lifecycle hierarchy)
3. Utils: logger, config, cache, exceptions, localization, tools

**Key files**:
| File | Purpose |
|------|---------|
| `bin/start-instance.js` | Process bootstrap; loads `.env` (native `process.loadEnvFile`), instantiates service |
| `bin/settings.json` | Default config values |
| `components/service-instance.js` | **Abstract** base; lifecycle hooks (start/stop/healthCheck) |
| `components/service-consumer.js` | Extends ServiceInstance; outbound calls via ServiceCaller |
| `components/service-provider.js` | Extends ServiceConsumer; hosts business services via ServiceExecutor |
| `components/service-caller.js` | Sends service calls, awaits responses, implements retry. Accepts an alias only while the catalog lists it **and** the domain's roster has a running instance (1.21.0) |
| `components/service-roster.js` | The roster of a domain's running provider instances (1.21.0, `#service-roster`, not exported): `join`, `confirm`, `leave`, `isLive`. One hash per domain, `ti:services:registry:instances:<domain>` |
| `components/service-executor.js` | Receives calls, dispatches to handler functions, sends results |
| `components/auditing.js` | Structured audit logging |
| `components/connection-observer.js` | Tracks broker connection health |
| `components/definitions.types.js` | Shared JSDoc typedefs (object definitions live here, not inline) |
| `components/exchange/message-exchange.js` | **Abstract** broker interface |
| `components/exchange/message-handler.js` | **Abstract** base for senders/receivers; `createMessageHash()` — keyed **HMAC-SHA256** integrity hash + constant-time verify |
| `components/exchange/default/default-message-exchange.js` | Redis (ioredis) implementation |
| `components/exchange/message-dispatcher.js` / `message-sender.js` / `message-receiver.js` | Queue plumbing |
| `components/exchange/message-tracer.js` | chainID / chainLevel tracking across hops. Since 1.23.0 (CA-589) each chain's entries are a list of their own, `ti:messages:trace:<chainID>`, whose expiry (`traceExpirationTime`) is set with every push; a snapshot keeps the fields it names (`SNAPSHOT_FIELDS`, and named fields of `source`, `destination`, `serviceAddress`), never the token, the parameters (not even their names), the payload or an exception's description and data. `traceRepositoryEnabled` turns the store off |
| `utils/tools.js` | `getUUID()`, `deepFreeze()`, `constantTimeEquals()`, `enum()` factory (enum value = **first element of its seed array**, not the key — see gotcha under competence enums), `RetryPolicy`, `KeyedLock` (1.19.0): `exclusively( keys, task )` runs tasks that touch the same keys one at a time, in arrival order, for a read-check-write spanning several store round trips. A task must not settle before its writes have — `whenAllSettled( promises )` (1.19.0), never `Promise.all` — and must never ask for a key it already holds: it would wait for itself. In-process only |
| `utils/exceptions.js` | `TiException` + standardized error codes (see below) |
| `utils/logger.js` | Severity: DEBUG/INFO/NOTICE/WARNING/ERROR/CRITICAL/ALERT |
| `utils/config.js` | Config enum + ENV overrides; frozen after init |
| `utils/cache.js` | `CommonMemoryCache` singleton — owns operational state, connection observation and one shared guard; delegates storage to a `CacheProvider`. `createCacheStore()` (1.17.0) opens an independent, frozen instance beside it |
| `components/cache/cache-provider.js` | **Abstract** backend contract (23 data methods + lifecycle) and `hasCapability()`. `hashGetAll` (1.21.0) is the newest; `HttpCacheProvider` leaves it and `hashSetFields` abstract though it declares `HASH_FIELDS`. `listPushValue` takes an optional `expiration` (1.23.0), set with the push in one Lua script on Redis (so it needs scripting: `EVAL`); Redis refuses one that is not a whole number above 0, a push Redis refuses (`WRONGTYPE`) rejects and sets no expiry, and a custom backend declaring `key-expiry` must apply it |
| `components/cache/cache-capability.js` | `TiCacheCapability` enum — the optional behaviors a backend may declare |
| `components/cache/redis-cache-provider.js` | Redis/RedisJSON implementation — every Redis-specific detail in the cache path lives here |
| `components/cache/http-cache-provider.js` | State over HTTP (1.15.0) — the ten methods the state store uses; lists/sets stay abstract |
| `components/cache/d1-state-service.js` | The protocol's other end, over D1 (1.17.0, exported as `./state-service`): `createD1StateService( database, { partitions, now } )` → a Fetch handler, `sweepExpired()`. **Self-contained** — no core imports, only Workers/Node globals — so a Worker bundling it pulls in nothing else |
| `components/cache/d1-state-schema.sql` | Its schema, for `wrangler d1 execute --file`; every statement `IF NOT EXISTS`. Not in the exports map (a `.sql` subpath breaks `check:types`, which imports every subpath): locate it beside `require.resolve( "@ti-engine/core/state-service" )` |
| `design/state-protocol.md` | The contract `HttpCacheProvider` speaks, plus the D1 mapping and the shipped implementation (§6) |
| `integrations/redis-integration.js` | ioredis client with connection pooling (RedisJSON: `JSON.MERGE`, `JSON.MGET`) |

**Public exports** (`package.json` `exports`): `.` (start-instance), `./tools`, `./cache`, `./exceptions`, `./logger`, `./localization`, `./service-instance`, `./service-consumer`, `./service-provider`, `./state-service` (1.17.0), `./time-zone` (1.20.0), `./definitions` (the shared typedefs).

**Since the skill's last sync (1.9.0 → 1.23.0):**
- **1.23.0 — the message trace keeps no token or parameter, and each chain's trace expires** (CA-589, found by
  Abominations' public-deployment checkpoint, ABO-235). The snapshot was the whole message less its payload and the
  values of keys that looked like a PIN, a password or a one-time code, so every bearer token and parameter value went
  into one key, `ti:messages:trace`, whose expiry every write pushed back (RedisJSON) or which had none (a set, without
  it). Now:
  - **the snapshot is an allow-list**, `SNAPSHOT_FIELDS` and its siblings in `message-tracer.js`: routing, timing and
    outcome, down to the fields of `source`, `destination` and `serviceAddress` (the caller's own object).
    `authToken` and `serviceParams` become `OBSCURED_BY_SYSTEM`, not even the parameters' names (a gateway passing a
    request body on lets the client choose them); an exception keeps `code`, `httpCode`, `label`, and `id` only when it
    is a framework UUID. A field added to the message later stays out until it is named there. `TiTraceSnapshot` is the
    typedef;
  - **one list per chain**, `ti:messages:trace:<chainID>` (the message ID without a chain), newest first, pushed with
    `cache.listPushValue( key, [ entry ], traceExpirationTime )` so the push and the expiry are one Lua script on
    Redis (a refused push, `WRONGTYPE`, ends it before the EXPIRE and rejects: a MULTI is not rolled back), then
    `expireValue` once more for a custom backend that ignores the new argument. No JSON, no set, nothing written at
    `initialize`. A backend without `lists` or `key-expiry` gets no trace and one warning. Cost: one key per chain of
    the last hour, which every `matchKeys` (Redis `KEYS`) reads;
  - **settings from the environment**: `TI_MESSAGE_EXCHANGE_TRACE_REPOSITORY_ENABLED` (`traceRepositoryEnabled`,
    default `true`) and `TI_MESSAGE_EXCHANGE_TRACE_EXPIRATION_TIME`. An expiration that is not a whole number of
    seconds ≥ 0 — an empty value included, since `Number( "" )` is 0 — makes `initialize` reject with
    `E_GEN_INVALID_ARGUMENT_TYPE`, so the instance does not start (only with the store and the exchange on); `0`
    still means "keep for good";
  - **breaking for a reader of the trace**; nothing in this repository reads it. The old key is neither written nor
    removed: an operator deletes it. Rejected: a sorted set trimmed on write (a new contract method, a trim per write)
    and a capped list (bounds the count, not the age).
- **1.22.0 — a framework package lays its label catalogue under the application's** (CA-555):
  `localization.addCatalogue( catalogue )`. The catalogue is three layers, a later one winning for the same key: core's
  `#labels`, each package's catalogue in the order added, the application's `TI_LOCALIZATION_LABELS_PATH` files. Each
  call composes a new frozen tree into a fresh object (never into `require`'s shared JSON) and drops the per-language
  trees `getAllLabels` holds. **A package calls it once, when its module loads**: a client bundle built before a later
  call would not have the new layer. web-framework is the one caller (its `#framework-labels`). Rejected: a package
  specifier in `TI_LOCALIZATION_LABELS_PATH` (every application must remember it) and core reading known packages
  itself (core would name its consumers).
- **1.21.0 — a call to a service with no running instance is refused at once** (CA-560, Boris's option A on
  Abominations' ABO-73; design record `docs/superpowers/specs/2026-10-25-live-service-instances-design.md`). The
  catalog set `ti:services:registry:catalog:<domain>` only ever grows, so a call to a domain whose instances had all
  gone was accepted and waited out `executionTimeout` (180 s). Now:
  - each `ServiceProvider` (exchange on) **joins** its domain's roster once `onStart` has finished: one beat first, then
    its record `{ heartbeat, startedOn }` under its instance ID, then the marker field `~roster`. It **leaves** in
    `#preStop`, before the exchange shuts down: marker first, then its record;
  - a record is **watched** (`heartbeat: true`) only if the built-in heartbeat key was written before the join, and
    every later beat rewrites it (`confirm`). Heartbeat off or a `reportHealthy` override that writes no key →
    `heartbeat: false`, which counts as running while recorded, as every instance did before;
  - the caller reads catalog and roster in parallel: **no roster at all → called as before** (providers older than
    1.21.0), any unwatched record → called, otherwise only if some watched record's heartbeat key is still there.
    Else `E_COM_SERVICE_NOT_REGISTERED` (3003) at once, with `details`;
  - the next instance to join **prunes** watched records whose heartbeat has expired; unwatched ones are never pruned;
  - **the marker is load-bearing**: without it an emptied roster reads as "providers predate rosters" and the hang
    returns. `leave` writes it before deleting, because the roster may have been lost while the instance ran;
  - `#preStop` waits for the join and any beat under way before leaving, and a join that sees the stop records nothing.
    A start that fails after the join (scheduling the beat throws) runs `#preStop` before `start()` rejects, because
    `bin/start-instance.js` exits on that rejection without a stop.

  - a cache backend without `hashGetAll` (an application's own, or `HttpCacheProvider`) makes `isLive` answer true for
    every domain, with one WARNING per process: refusing every call would break such a backend in a minor release.

  Limits: a crash is seen only after the heartbeat expires (3 s); a gap with no instance running (a single-instance
  restart) now refuses calls that used to wait in the queue; instances of one domain must not mix versions across
  1.21.0 once a roster exists (an older one is invisible), so a rollback deletes the roster key.
- **1.20.1 — a state call that times out fails that call alone** (CA-556). `HttpCacheProvider` used to treat a call
  past `memoryCache.stateTimeout` as a transport failure and take the cache out of operation, so one D1 call that
  stalled for 5–18 s (its SQL done in milliseconds) answered every user 503 until the probe did. Now:
  - a timeout rejects that call alone (`E_GEN_SYSTEM_CACHE_UNAVAILABLE`, "did not answer … within N ms");
  - the timeout starts **one health probe**: an OK answer keeps the cache in operation, while a failure, a timeout or
    an error status takes it down. One probe at a time, shared by every call that asks while it runs. A count of
    timeouts in a row, the first version, read three users stalling at once as an outage;
  - a timeout is the request's own deadline having fired, whatever the rejection is called;
  - a **read** that times out (`documents/get`, `values/get`, `hashes/get`, `keys/match`) is asked once more, after the
    probe has answered and only if it did;
  - a **write** is never sent twice, because one that timed out may still be applied;
  - a refused connection or a dead socket takes the cache down at once, as before.

  `design/state-protocol.md` states the rule. The stub state server's `stallNext( path, ms, count )` and
  `stallBodyNext( path, ms )` answer late after doing the work.
- **1.20.0 — the deployment's time zone** (CA-550; design record
  `docs/superpowers/specs/2026-10-22-application-time-zone-design.md`). `localization.timeZone`,
  `TI_LOCALIZATION_TIME_ZONE`, names the zone every calendar day of an application is a date in. **Instants stay UTC**.
  `utils/time-zone.js` (`./time-zone`, `#time-zone`) has:
  - `getTimeZone()` (UTC when unset), `isTimeZoneSet()`, `verifyTimeZone()` and `resolveTimeZone( name )`;
  - `today( now?, zone? )`, `dateIn( instant, zone? )`, `wallClockIn( instant, zone? )`, `instantOf( date, time, zone? )`
    and `hourStartIn( instant, zone? )`, the instant the zone's current hour began. web-framework's hourly job and
    hourly notice interval both begin there.

  Three rules to keep:
  - **A calendar day is never a timestamp's first ten characters**, and never `new Date().toISOString().slice( 0, 10 )`:
    that is the UTC date, which turns over at 02:00 or 03:00 in Sofia.
  - **A name the runtime does not know stops `start-instance`** before the service is built, and web-framework's
    `TiWebServer` when built. So does a fixed offset (`+02:00`), which Node accepts but which is no place's zone. Unset,
    nothing changes.
  - **On a daylight-saving night**, a wall-clock time shown twice is its first showing, and one skipped is read in the
    offset before the change. `test/time-zone.test.js` pins both on Sofia's 2026 dates.

  The name is the runtime's own, which can be a legacy alias: Node 24.22 writes `Asia/Kolkata` as `Asia/Calcutta`.
  The setting is frozen at load, so a test sets `TI_LOCALIZATION_TIME_ZONE` at the top of its file, as the
  `TI_LOCALIZATION_LANGUAGE` tests do, and passes `zone` to ask about any other.
- **1.19.0 — `tools.KeyedLock` and `tools.whenAllSettled`**, the per-key lock and the write-settling helper that
  web-framework's config store kept privately from 1.42.0 (CA-192). They moved here for competence's evaluations,
  cycles and interview slots (CA-188 to CA-191). The config store runs on both from web-framework 1.42.2.
- **1.18.0 — go-live fixes for competence** (design record `docs/superpowers/specs/2026-09-28-framework-go-live-fixes-design.md`):
  - `localization.getSystemLanguage()` returns the language a lookup with none uses (`TI_LOCALIZATION_LANGUAGE`, else
    `localization.language`, else `en`). It exists for a caller that must **hold** the language — web-framework puts
    it on every session — since the setting lives in `config`, which core does not export (CA-198).
  - The system labels ship in **Bulgarian** as well as English: every exception code has a `bg` message, and 5006
    (`E_APP_RESOURCE_ALREADY_EXISTS`) got the English one it never had. `test/exception-labels.test.js` keeps the code
    table and the catalogue in step — **a new exception code needs a message in both languages or the suite fails**.
  - `E_GEN_SERVICE_STARTING` (1011) — the instance is still starting; web-framework's start-up gate answers `503` with it.
  - `TiException#toJSON()` returns `asJSON()`: the fields are private, so `JSON.stringify` wrote `{}` (CA-215).
  - `start-instance` logs an unhandled rejection's / multiple resolve's reason through `asJSON()`. It used to convert
    only a plain `Error`, so the one line written as a container went down carried `"reason":{}` (CA-215).
- **TypeScript declarations ship with the package** (1.9.0, fixed in 1.9.1), generated from the JSDoc by
  `.github/scripts/build-types.js` into `types/`. They are **committed**, and `npm run check:types` fails on stale
  output — so regenerate rather than hand-edit. The gate type-checks a generated consumer with `skipLibCheck: false`
  and **nothing pinned**, because the first two attempts passed only by configuring the check into passing; a
  declaration naming a Node global needs an emitted `/// <reference types="node" />`, which the build script adds.
- `localization.getLabel( label, language, fallback )` takes an **optional third argument** returned when the key is
  absent, instead of the `!!! label not found !!!` placeholder (1.10.0).
- `tools.decycle` silently dropped a key named `__proto__` and corrupted the surrounding document — it built its
  replica with `{}` and bracket assignment, so that one name hit the inherited setter. Now `Object.create(null)`
  (1.11.0).
- Relicensed **GPL-3.0-or-later → Apache-2.0** (1.11.1).
- **`start-instance` reports which `.env` file it loaded, or that none was found at the resolved path** (1.12.0,
  at `DEBUG`; the log line moved after the instance has an ID in 1.12.1/1.12.2). The path comes from
  `process.cwd()` and a missing file is deliberately not fatal — a container supplies its whole environment
  directly — but the two cases were indistinguishable, so an instance started from a different working directory
  (an IDE run configuration, a wrapper script) read no env file at all and every setting it carried was simply
  absent. That surfaces much later as behaviour nobody configured. **It reports the file, not the outcome**: see
  the `process.loadEnvFile` trap under *Conventions* — a stale OS variable still beats a correct `.env`, and this
  line will say the file loaded while the value in effect came from the shell.

- **The cache backend is pluggable** (1.13.0). `CommonMemoryCache` used to build a Redis client in its own constructor,
  so the backend could not be changed without editing the class. Storage now sits behind the abstract `CacheProvider`;
  `RedisCacheProvider` is the only implementation and the default, so nothing changes for an existing deployment. The
  measurement that shaped it: of the ~25 methods the cache exposes, the union actually called by core-without-exchange,
  `web-framework` and `web-content` is ten — everything else, and every genuinely Redis-exclusive primitive
  (`blockingCommand`, `publishCommand`/`subscribeCommand`), belongs to the message exchange. A backend declares its
  capabilities and the application declares what it requires; the two are reconciled once, at startup.
  **`ATOMIC_JSON_EDIT` is separate from `JSON_DOCUMENTS` on purpose** — `web-content`'s capture store depends on
  `editJSON` being applied server-side, and a backend that emulates it as read-modify-write loses one of two concurrent
  writes with nothing thrown.
- **And selectable, with the exchange and heartbeat switchable off** (1.14.0). 1.13.0 gave the cache a contract but
  `CommonMemoryCache` still constructed `RedisCacheProvider` itself, so nothing else could be selected;
  `memoryCache.provider` now names the backend. Two other pieces of core assumed Redis and a mesh: the message
  exchange, constructed unconditionally at startup, and `reportHealthy()`, writing once per second forever. Both are
  now switchable, both default to on. **With the exchange and heartbeat both off, core makes no cache calls of its
  own at all** — which is what makes a non-Redis backend viable, since the exchange owns every primitive
  (`blockingCommand`, pub/sub) such a backend cannot reasonably provide.
  The selection seam is also the test seam: `test/fixtures/StubCacheProvider` reproduces the Redis client's
  notify-observers-then-resolve ordering, which is what made the 1.13.0 rollback testable at last.

- **And there is now a second backend: `HttpCacheProvider`** (1.15.0, built-in name `http`). It keeps state in an HTTP
  service instead of a database client, for a deployment where the durable store is reachable only through a platform
  binding — the Cloudflare container the Boris Khan site targets reaches D1 through its Worker, so no SDK and no
  credential is in the image. Named for the transport, not for D1: what answers the protocol is the deployment's
  business, which is also what lets core test the whole contract against `node:http`.
  The protocol is specified in `packages/core/design/state-protocol.md` — twelve paths, one per logical operation.
  Two details there are load-bearing. **Values go on the wire as strings**, because `tools.stringifyJSON` passes
  scalars through untouched and a stored `42` would otherwise return as a number, fail the `isString` check that
  decides whether a key exists, and read back as absent. **Paths go as arrays of literal key segments**, never as a
  JSONPath expression, because RedisJSON wants `$["a"]` and SQLite wants `$."a"` — and SQLite's path grammar has no
  escape for a double quote inside a quoted label at all, so the D1 merge nests the patch inside the path and binds it
  to a bare `json_patch( value, ?1 )` rather than building a path string. One statement, therefore atomic, therefore
  `ATOMIC_JSON_EDIT` is a claim with evidence.
  Only the methods the state store actually uses are implemented (the ten in use, plus `deleteValue`); lists, sets and
  multi-key batching stay abstract, because they belong to the message exchange, which this deployment disables.
  **The recovery probe is load-bearing and easy to delete by accident.** Once the singleton is told a connection is
  disrupted it stops passing calls through, so this provider would never see another request to discover the service
  on — the Redis client is spared this only because ioredis reconnects independently of commands. `#markDisrupted`
  starts a timer that is the entire recovery path; `http-cache-integration.test.js` pins it, and that test was
  verified to fail with the probe disabled.

- **And the service that answers it ships too: `@ti-engine/core/state-service`** (1.17.0, CA-177), with
  **partitioned documents**. The Boris Khan site's Worker answered the protocol from D1 in the site's own repository;
  competence needs the same plus a thing the site never did — an application **collection** in D1. One row per
  document is fatal for that: D1 caps a row at 2 MB, and competence's evaluations (17–21 KB each) reach it at about a
  hundred. A service created with a **partition spec** (`{ key: [ pattern, … ] }`, each pattern segments of `"*"` or
  a literal, no two overlapping) stores each **entity** of a named key as its own `state_partitions` row, while the
  client still sees one document through the same `getJSON` / `setJSON` / `editJSON`. In core, not a new package,
  because npm trusted publishing cannot create a package and `npm-publish-plan.js` refuses every release while any
  workspace package is unpublished. The invariants, each pinned by a test and most measured:
  - **A merge is one `batch()`** — one `json_patch` upsert per entity, nothing read first. D1 runs a batch as a
    transaction, so a multi-entity merge lands whole or not at all.
  - **A subtree read is a primary-key range** (`path >= prefix, < prefix-with-its-comma-raised`), exact under BINARY
    collation. A `substr` comparison visited all 3,000 rows of a key to answer 10, and D1 bills rows read.
  - **`*.<id>` reads the `leaf` index — only without `ORDER BY`** in the statement; with it, SQLite preferred the
    primary key and scanned the key. Matches are sorted afterwards by UTF-8 bytes (`compareBinary`), SQLite's order.
    `keys/match` finds partitioned keys through `state_partitions_markers`, a partial index of the marker rows —
    without it, every entity row of every key was read — and compares with **`GLOB`, never `LIKE`**: `LIKE` folds
    ASCII case (`a_b` matched `A_b`) and so can use no key index, reading every live row; `GLOB` reads the range a
    literal prefix names. `toSQLiteGlob` sends a `[` as `[[]`, since the protocol has only `*` and `?`. Each of these
    has an `EXPLAIN QUERY PLAN` assertion.
  - **A conditional set decides its condition in the write, never in a read ahead of it.** A branch set is one
    statement per mode, with `json_type` in its WHERE clause (for set-if-absent, an upsert's `DO UPDATE … WHERE`,
    which reports no change when it holds the write back). A subtree set is a batch, so the batch's first statement
    inserts a row in **`state_guards`** only if the condition holds, every write after it requires that row, and the
    last statement deletes it. The table is empty between batches. Checked ahead instead, two instances seeding one
    collection lost the first one's evaluation. Races are reproduced with the fixture's `interleave( predicate,
    write )`, which lands another request's write just before a picked statement or batch, the only points D1 allows.
  - **An empty object has no row** (design record §3.4): `{}` written above the entity level reads back `null`, and
    set-if-absent there tests for rows. The one divergence from a single document, with key order the other: an
    assembled subtree is in path order, not insertion order. `*` is a wildcard on the entity path, so a key spelled
    `*` is refused there; a wildcard anywhere the spec has no `*` is a 400, never a quiet `null`.
  - **Branch reads use `->`, not `json_extract`**, in the single-document path too: `json_extract` answers a string
    unquoted, and the provider parses what it gets — a stored `"42"` came back as the number 42, `"null"` as absent.
    Existence tests use `json_type`, which is NULL only for an absent path. **A path segment holding `"`, `\` or a
    control character is refused** wherever a path expression is needed: SQLite 3.51.2 reads a backslash in a quoted
    label as an escape, and `json_set` wrote a *different* key with nothing raised. A merge needs no path and reaches
    any key.
  The same release adds **`createCacheStore( identifier, { provider, settings, requiredCapabilities } )`** — an
  application's records need not live wherever the sessions do (competence's `COMPETENCE_DATA_STORE`, CA-176) — and
  **`getJSONValue()`**, one answer shape from both backends (CA-178): `getJSON` still answers RedisJSON's match list
  from Redis and the bare value over HTTP, and the `result[ 0 ]` unwrap every caller wrote truncates a stored array
  over HTTP. A wildcard is not portable: Redis resolves it anywhere, while over HTTP a segment is a literal key except
  at an entity position of a D1 partitioned document. **A store that names its own `stateUrl` carries only the
  `stateAuthToken` and `stateAllowInsecureAuth` given beside it**; inheriting them sent the configured service's
  bearer token to the store's address. The suites run the service against real SQLite through `node:sqlite` shaped as a D1 binding
  (`test/fixtures/d1-sqlite.js`, whose `batch()` is a transaction); on Node < 22.5 they skip. The differential suite
  replays competence's DataManager sequence and 7,500 seeded random operations against a one-document-per-key
  reference; eight hand-made service defects each failed 4–6 of its 6 tests, and it drives 405 guarded subtree sets.

**Exception families** (`utils/exceptions.js`) — the class is `TiException` (renamed from `Exception` in 1.4.0); `raise()` accepts an optional `httpCode`:
- `E_GEN_*` 1000–1011 (general; incl. `E_GEN_NOT_IMPLEMENTED` 1010, `E_GEN_SERVICE_STARTING` 1011 → HTTP `503`)
- `E_SEC_*` 2000–2004 (security)
- `E_COM_*` 3000–3010 (communication/messaging)
- `E_WEB_*` 4000–4009 (web request validation)
- `E_APP_*` 5004–5006 (application; incl. `E_APP_RESOURCE_NOT_FOUND` 5004, `E_APP_SERVICE_ERROR` 5005, `E_APP_RESOURCE_ALREADY_EXISTS` 5006 → raise with HTTP `409`)

**ENV variables (core)**:
- `TI_INSTANCE_NAME` — service domain name (required)
- `TI_INSTANCE_CLASS` — path to ServiceInstance subclass (required)
- `TI_INSTANCE_CONFIG` — path to service config JSON
- `TI_AUDITING_LOG_MIN_LEVEL` — log filter (0–800)
- `TI_AUDITING_LOG_USES_JSON` — one JSON line per log entry instead of the text format (default `false`); WARNING and above go to stderr. The line carries the numeric `severity`, which GCloud reads, **and** since 1.16.0 a `level` of `debug`/`info`/`warn`/`error` (below INFO is `debug`, ERROR and up is `error`). The `level` is for platforms that read neither the number nor the stream: Cloudflare's container logs showed every line as `info` without it, stderr included. It is added to the console line only, never to the log entry. Keep the output to one line per entry: a platform that records each printed line as an event (Cloudflare again) turns the text format's data lines into separate `info` events
- `TI_MEMORY_CACHE_REDIS_HOST` / `TI_MEMORY_CACHE_REDIS_PORT` / `TI_MEMORY_CACHE_AUTH_KEY` / `TI_MEMORY_CACHE_REDIS_DB` — Redis connection
- `TI_MEMORY_CACHE_REQUIRED_CAPABILITIES` — comma-separated `TiCacheCapability` values the application requires of the cache backend. **Empty by default**, which is what keeps every deployment predating capabilities behaving as it did; when set, a backend missing any of them fails startup rather than raising from inside a request
- `TI_MEMORY_CACHE_PROVIDER` — which cache backend to construct (1.14.0). `redis` (the default) and `http` (1.15.0) select built-ins; anything else is a module path resolved against the working directory and must export a `CacheProvider` subclass. A bad value fails at require time, on purpose
- `TI_MEMORY_CACHE_STATE_URL` / `_STATE_AUTH_TOKEN` / `_STATE_TIMEOUT` / `_STATE_ALLOW_INSECURE_AUTH` — where the `http` backend finds its state service, the bearer token to send (omitted when unset), the per-request timeout in ms, and the opt-in that lets a token travel as plain HTTP to a remote host (1.15.0, default `false`; loopback and HTTPS never need it, and the Cloudflare deployment sets no token at all). A bad timeout or an unparseable URL fails in the constructor, because `AbortSignal.timeout` throws synchronously and would otherwise break the promise contract. Ignored by the Redis backend
- `TI_MESSAGE_EXCHANGE_ENABLED` — whether to run the message exchange at all (1.14.0, default `true`). Off means the dispatcher is never initialized or shut down; see the note on the cache backend below for why that is what lets a non-Redis backend work. **Broken for every web server until 1.15.2**: `ServiceConsumer.onStart` registered with the uninitialized dispatcher unconditionally, so `TiWebServer` crashed at boot with it off. Anything that reaches the dispatcher must check `ServiceInstance.isMessageExchangeEnabled` first — the dispatcher now throws `E_GEN_NOT_INITIALIZED` rather than a `TypeError` if it doesn't. A `ServiceProvider` with it off registers none of its configured services and logs a warning saying how many it skipped: it could receive no requests for them
- `TI_MESSAGE_EXCHANGE_SECURITY_HASH_ENABLED` — toggle the message integrity hash (default `true`)
- `TI_MESSAGE_EXCHANGE_TRACE_REPOSITORY_ENABLED` / `TI_MESSAGE_EXCHANGE_TRACE_EXPIRATION_TIME` — whether the message trace is stored in the cache (default `true`) and for how many seconds after a chain's last entry (default `3600`; `0` keeps it for good; with the store on, anything else that is not a whole number of seconds stops the instance from starting). Both 1.23.0, CA-589. `TI_MESSAGE_EXCHANGE_TRACE_LOG_ENABLED` is the separate switch for writing the entries to the log
- `TI_SERVICE_HEALTH_CHECK_ENABLED` — whether to write the health heartbeat (1.16.0, default `true`). The setting arrived in 1.14.0 as `serviceConfig.healthCheckEnabled`, but core reads it only from its own `bin/settings.json`, so until this variable no application could actually turn it off. Off schedules no job at all — for a single instance with nothing watching the key.
- `TI_MESSAGE_EXCHANGE_SECURITY_HASH_KEY` — message-exchange HMAC-SHA256 key. **Empty by default**: if unset (or equal to the old published default UUID) a one-time startup WARNING logs and tamper protection is ineffective — set a private value in production.

> Note: `executionTimeout` (default 180000ms) is a `serviceConfig` **setting** (service config JSON / `bin/settings.json`), not an ENV var — there is no env override. Since 1.21.0 a call to a domain with no running instance does not wait for it (refused at once, see the roster under 1.21.0 above); a call to an instance that crashed less than `healthCheckTimeout` (3 s) ago still does. `serviceInstancesAddress` (1.21.0, `ti:services:registry:instances:`) is the roster's key prefix, a setting like `serviceRegistryAddress`. `healthCheckEnabled` (1.14.0, default `true`) has had one since 1.16.0, `TI_SERVICE_HEALTH_CHECK_ENABLED` above. `healthCheckEnabled: false` schedules no job at all; the default `healthCheckInterval` is a **six-field** cron (`*/1 * * * * *`), so leaving it on costs one cache write per second for the life of the instance.

**Message flow**:
```
ServiceCaller → MessageDispatcher → MessageSender → Redis (list: requests + hash: payload)
  → MessageReceiver → ServiceExecutor → handler() → Redis (list: responses)
    → MessageDispatcher → ServiceCaller → resolved Promise
```

**Service handler contract**:
```js
module.exports.service = function (serviceDefinition, serviceParams, serviceCallContext) {
    return new Promise((resolve, reject) => {
        resolve(payload); // or reject(error)
    });
};
```

**Test commands**:
```bash
npm test    # node --test — 323 tests / 72 suites: 32 test files, plus the eleven test/fixtures/
            # modules, which node's default pattern runs as files too (each counts as one test)
            # (auditing-json-console, cache-capabilities, cache-get-values, cache-provider-selection,
            #  cache-store, d1-state-service, d1-state-service.partitions, d1-state-service.differential,
            #  http-cache-provider, http-cache-integration, http-cache-config,
            #  localization, message-hash, security-hash-key-warning,
            #  service-consumer-without-exchange, service-instance-health-check,
            #  service-provider-without-exchange, tools-proto-keys,
            #  exception-labels, exception-serialization, localization.system-language,
            #  start-instance.rejection-reason — it spawns bin/start-instance.js — tools.keyed-lock,
            #  tools.when-all-settled, and service-caller.live-instances, 1.21.0: a REAL Redis and
            #  providers spawned through bin/start-instance.js, killed or stopped; it skips without
            #  Redis unless TI_TEST_REDIS_REQUIRED is set, which CI sets beside a redis:8-alpine service;
            #  plus service-instance.post-start-failure and service-roster.without-hash-get-all;
            #  and, 1.23.0, message-tracer (a backend that records every write), message-tracer.settings
            #  (one process per environment, through fixtures/trace-one-entry.js) and message-tracer.redis
            #  (a real bus call to a spawned EchoProvider; skips without Redis like the live-instance suite,
            #  which turns the trace store off: its cleanup finds keys by domain, a trace list's name has none))
            # test/fixtures/ holds StubCacheProvider (how the cache singleton is
            # driven without a live Redis), startStubStateServer (an in-memory
            # implementation of the state protocol, on node:http) and d1-sqlite
            # (node:sqlite shaped as a D1 binding with an interleave hook for
            # races, plus competence's partition spec) and RejectingService (a
            # start that leaves a TiException rejection unhandled), and EchoProvider, echo-service,
            # CustomHealthProvider and FailingScheduleProvider for the live-instance suite, and
            # RecordingCacheProvider and trace-one-entry for the message-tracer suites - none is a test file
```

---

## Package: web-framework (v1.66.1)

**Role**: Express.js web server + authentication layer + a reusable **admin config-management subsystem** for web-facing UIs + a CSP-safe **charting primitive library** (`ti-charts.js`) + the container-deployment surface (`TI_WEB_*` env overrides, `GET /health`) and the **route-registration seams** (1.17.0) a subclass uses to mount its own routes — what `web-content` is built on.

**Key files**:
| File | Purpose |
|------|---------|
| `bin/web-server.js` | `TiWebServer` (extends ServiceConsumer); Express app, middleware stack — **compression first, then the release header (1.60.0), then the security headers, then `/.well-known` and `/static`, and only then cookies and the session** (1.39.0), with the opt-in `Server-Timing` handler ahead of all of it and the session wrapped in `timedHandler( "session", … )` when `serverTiming` is on (1.41.0); `describeInstance()` (virtual, default `undefined`) supplies the `app` metric's description (1.41.0); applies the `TI_WEB_*` overrides, mounts `GET /health` and `GET /app/labels/:hash`, hosts the `registerRoute` / `addUnprotectedRoute` seams (1.17.0) and the `/static` cache decision (`resolveStaticCachePolicy` / `staticCacheControlFor`, 1.19.0; `staticResponseCacheControl` for a fingerprinted request, 1.39.0); `start()` (1.42.0) marks the instance `starting` until its **whole** start resolves — an application's `super.onStart().then( … )` chain included — the `startup` getter reports `{ state, settled }`, and `startupGateHandler`, mounted after static content and before the session, holds every request but `/health` until then (CA-187). An instance started through `onStart()` directly has no state and is never held |
| `bin/web-app-manager.js` | `TiWebAppManager` **abstract**; HTML fragment rendering, nonces, CSRF, the `registerConfigDocument` / `registerConfigEditor` API, the default `verifyAccess` that enforces a fragment's declared `roles` (1.13.0), login-page gating to the effective auth methods (1.14.0/1.15.0), the login screen's two application slots (`component-login-extra` below the card, 1.36.0; `component-login-brand` above it, 1.40.0), the shell's `component-busy-indicator` (1.44.0 — declared on `application-main` *after* `component-topbar`, because placeholders are filled in list order and the topbar carries this one's), the client label catalogue (`getClientLabels` — virtual, narrow it — and `getLabelsBundle` / `findLabelsBundle`, 1.39.0) and the fingerprinting of every `/static` reference in a served fragment (1.39.0), and **immutable fragments** (1.41.0): `addFragment( id, { …, immutable: true } )` — refused with `E_GEN_FEATURE_UNSUPPORTED` alongside `roles` — puts one set-wide `?v=<version>` on every `hx-get` naming a member (a `true` push/replace URL on the same tag becomes the plain path), computed lazily by rendering each member as a partial with no nonce and no token; `assembleHtmlView` takes `version` + `onAddressed` and calls the latter only when `v` is current **and** the markup rendered for this request hashes to the recorded one; nothing is addressed while `TI_WEB_APP_STATIC_CACHE_DISABLED=true` |
| `bin/web-server.json` | Server config (host, port, TLS, auth methods, `auth.admins`, `trustedOrigins`, `serverTiming`) — most fields overridable via `TI_WEB_*`. **`staticCache` defaults deliberately live on the class, not here**: the constructor's `_.merge` merges arrays by index, so a consumer's empty `immutablePaths` could otherwise never clear a default entry |
| `bin/build/post-install.js` | `postinstall` step: copies htmx, Alpine's CSP build and (1.58.0) modern-screenshot from `node_modules` into `bin/static/scripts/lib/`, which is **committed** and is what the publish job packs. All three are **pinned exactly**; CI and the publish workflow fail when an install changes the committed copies (1.46.1, CA-402). modern-screenshot's build states no version, so `test/bundled-libraries.test.js` reads the installed manifest for it |
| `components/auth-manager.js` | OpenID Connect (Azure/Google) + local auth + `email-link` (1.57.0: `authenticate` asks for a link and resolves `{ redirectTo, outcome }`, `peekEmailLink( token )` answers the address without spending it, `authorize` spends `oidc.token` and refuses with `E_SEC_INVALID_AUTH_TOKEN`; `initialize` drops the method with a WARNING when `EmailLink#readiness` names a problem); session token generation; `getOAuth2CallbackPath()` + the pure `toCallbackPath( callbackUrl )` (1.18.1) reduce a configured callback to its Express route path; the pure statics `resolveOpenIDIdentity( userInfo, claims )` (1.35.0 — the identity an OpenID sign-in puts on the session, read from **both** responses) and `isEmailReportedUnverified( userInfo, claims )` (1.30.0, second source added 1.35.0); `isIdentityDomainAllowed( identity, allowedDomains )` + `toDomainList( value )` (1.42.0) — `auth.oauth2.<provider>.allowedDomains`, enforced in `#authorizeOpenID`: every e-mail-shaped identifier (the e-mail, and the username when it holds an `@`) must be in a listed domain, exact match, and a malformed entry is kept so it narrows rather than empties the list |
| `components/email-link.js` | `#email-link` (1.57.0, CA-537): `EmailLink`, the `email-link` method's own rules, constructed by `AuthManager` when the method is enabled. `request( { email, client, language } )` resolves an outcome and never rejects (`sent`, `limited`, `invalid-address`, `unavailable`): the address trimmed, lower-cased and checked by a linear pattern (`\p{Cc}` with the `u` flag, because ESLint's recommended `no-control-regex` refuses `\x00-\x1f`); a per-client and a per-address hourly window (`ti:auth:email-link:limit:*`, `{ count, resetAt }`, under a `KeyedLock`); an address outside `allowedDomains` answered `sent` and sent nothing; the token's SHA-256 stored (`ti:auth:email-link:token:*`, a value expiring with the link) and the `sign-in-link` notice sent through `sendNow`, the token deleted if the send fails. `redeem( token )` is read, then delete: only a truthy delete (Redis `DEL` count, D1 `deleted`) spends it, and `expiresAt` is checked after. `peek( token )` answers the address without spending it. Both check expiry and the domain list again (`#usableAddress`). `readiness()` names a missing or `log` transport, `publicUrl` or notice text. `userIDOf` is `email:` + 32 hex of the address's SHA-256 (stable, so pseudonymous), `subjectOf` the 16 hex the log uses, an HMAC-SHA-256 under a per-process key, because an unkeyed hash of an IPv4 address is reversed by hashing all 2^32 |
| `components/authorization.js` | Role checks/guards — `requireRole`, `hasRole`, and the pure `isAccessAllowed(requiredRoles, userRoles)` (1.13.0) backing the fragment gate; backs admin gating. `applyAdminRole( session, admins, withheld )` is the only place the `admin` role is granted or removed; `withheld` (1.50.0) can only take it away |
| `components/session-store.js` | Express session storage; **held** when `sessions.held` is on (1.61.0, CA-557: reads answered from the process, see below); `touch` writes a session's expiry at most once a minute per instance, and every expiry carries that minute as slack over the cookie's `maxAge` so the store never expires a session first (1.39.0) |
| `components/fragment-fingerprint.js` | `#fragment-fingerprint` (1.41.0) — `digestOf`, `versionOf` (one hash over every member's identifier + digest: chapters link to each other, so per-fragment hashes would form a cycle or leave a cached chapter linking to a stale copy of the next) and `addressFragmentReferences( html, identifiers, version )`, which tokenizes start tags with quoted values read whole and skips comments and `<script>`/`<style>` text |
| `components/static-fingerprint.js` | `#static-fingerprint` (1.39.0) — content hashes of `/static` files (revalidated against size + mtime, so an edited file gets a new URL at once), the reverse-order resolution express.static uses (an application's override is the file hashed), and `fingerprintStaticReferences( html, staticContentPaths )` |
| `components/web-handlers.js` | Middleware: CSP headers (plus the hosts an application adds through `contentSecurityPolicy.additionalSources`, validated once by `resolveCspAdditions` — 1.45.0, CA-352), CSRF validation, CSRF tokens minted on demand (`request.csrfToken()` on every request, `csrfTokenHandler` behind `GET /csrf-token`, eager only for a session that already exists — 1.38.0), auth verification, `healthHandler` (`GET /health`, 1.15.0), `originRefererValidationHandler` (reconstructed origin **or** a configured trusted origin, 1.16.0), the module-private `isSecureRequest( request )` (1.35.1 — the **one** scheme decision, shared by `getBaseUrl`, `cspHeaderHandler` and `httpRedirectHandler`), error formatting (`resolveHttpCode` derives 4xx from the exception family when no explicit `httpCode`: `E_WEB_*`/`E_APP_*`→422, `E_SEC_*`→403, not-found→404, already-exists→409, method/content→405/415; only internal/comm/unknown stay 500; since 1.42.0 `defaultErrorHandler` logs a 5xx at ERROR under the exception's ID — the client gets code, message and that ID but never `data`, which held the stack, except a `details` naming a label the session's language has text for (1.42.1, CA-287: it is written for the user, and `formatException` shows it under the message; raw text stays withheld; the HTMX notification's `HX-Trigger` is ASCII-only JSON through the module-private `toHeaderJSON`, 1.42.3, CA-295) — a 503 at WARNING and answered to a navigation as text, and an `Error` carrying a 4xx `status` (the body parsers) is raised as the client's error instead of a 500), `startupGateHandler` (1.42.0, see `web-server.js`), the module-private `resolveSessionLanguage` (1.42.0 — the user's language, else the service config's, else `localization.getSystemLanguage()`; `web-server.json` no longer ships `language`), `labelsBundleHandler` (1.39.0), `jobsRunHandler( runTick )` (1.52.0: `POST /_ti/jobs/run`, `204` once the tick finished), `releaseHeaderHandler` (1.60.0, CA-553: `X-Ti-Release` on every response), `serverTimingHandler` / `timedHandler` (1.41.0 — `app` and `session` metrics, appended to any existing header, the description folded to printable ASCII; added through `on-headers`, so a `Server-Timing` a handler passes to `writeHead( status, headers )` is kept rather than replacing them), and the HTML cache policy in `webAppHandler` — an HTMX fragment `private, no-cache` + `Vary: HX-Request`, a full page or a token-bearing view `no-store` (1.39.0), an addressed immutable fragment `private, max-age=31536000, immutable` (1.41.0), a screen change from a page of another release `HX-Redirect` + `no-store` with no body (1.60.0) |
| `components/web-config-env.js` | `applyWebConfigEnvOverrides( config, env = process.env )` (`#web-config-env`, 1.14.0+) — the pure `TI_WEB_*` override layer over the merged server config; `TI_WEB_PUBLIC_URL`, `TI_WEB_NOTIFY_*` and `TI_WEB_JOBS_*` since 1.52.0 |
| `components/notification-service.js` | `NotificationService.instance`, exported as `./notifications` (1.52.0, CA-486): `registerNotice` / `registerEvent`, `configDocument( defaults, metadata )` (the `notifications` document's schema, validator and default), `emit` (rules → notices), `notify` (one notice, once per key, under a `KeyedLock`), `drain` (the dispatcher, one pass at a time), `forget( id )`, `render( kind, recipient, data, texts )`. Since 1.53.0 (CA-490): the document's optional `texts` (edits by label key and language, only what was edited) win over the shipped labels, `editableTexts()` lists what may be edited, `registerNotice` takes `placeholders` and `labels`, `format` gets a `label( key )`; `options` in the application's schema (`configDocument( defaults, metadata, { options } )`, read by `getOptions()`); `setLayout( { name, colors, font, action, footer } )` for a table-based HTML e-mail that fetches nothing; `sendTest()` past the outbox and ledger, and since 1.57.0 `sendNow( kind, recipient, data )` the same way with one attempt and the shipped texts when the document cannot be read (both through the private `#sendAtOnce`), plus the `publicUrl` and `transportName` getters. Since 1.54.0 (CA-496): the document's optional `sendEveryHours` (1, 2, 3, 4, 6, 8, 12 or 24, counted from midnight UTC; every hour when absent, read by `getSendEveryHours()`) sets how often a job tick sends what waits, through `sendDue( now )`, which records each pass at `ti:notify:last-pass` and drains anyway when that record cannot be read. A write's own notices still go straight after it. Outbox and ledger are **values**, never JSON documents: D1 cannot delete a document. Keys are `ti:notify:{pending,done}:<16 hex of the recipient ID's SHA-256>:<SHA-256 of the key>`. No log line or ledger entry holds an address or a text, and a recipient ID with `@` is refused |
| `components/notification-transports.js` | `#notification-transports` (1.52.0): `createLogTransport()`, `createRelayTransport( url )` (POSTs to the Worker's relay; anything but its own answer is a transient `E_RELAY_UNAVAILABLE`), `transportError`, `TRANSIENT_CODES`, `DAILY_LIMIT_CODE` |
| `components/job-scheduler.js` | `JobScheduler.instance`, exported as `./jobs` (1.52.0): `registerJob( name, { every: "hour"\|"day", at, run } )` and `runDueJobs( now )`, which runs each job whose period began since its last recorded run; **a daily job's `at` and an hourly job's hour are on the deployment's clock** (1.59.0, CA-550: core's `time-zone`, UTC when unset; `periodStart( job, now, zone? )`) (`ti:jobs:last:<name>`, a value), one tick at a time. `TiWebServer` provides the tick: `TI_WEB_JOBS_TRIGGER` `internal` (default; a 15-minute timer, unref'd), `route` (`POST /_ti/jobs/run` after the start-up gate and before the session, **refused at construction without `TI_WEB_JOBS_BEHIND_WORKER=true`**), or `off`; `runJobTick()` is jobs then `sendDue( now )`, whose report is `null` on a tick inside an interval already passed (1.54.0) |
| `components/whats-new.js` | `WhatsNew.instance`, exported as `./whats-new` (1.56.0, CA-528): an application's release notes and which a person is shown. `configure( { notes, baseline, audiences } )` (through `TiWebAppManager#enableWhatsNew`) validates the notes against `notesSchema( audiences )` plus order and duplicate IDs (`validateNotes`, which an application's own test can call) and **throws**, so a malformed file stops the start. A note's audience is `everyone`, `admin` or a name the application maps to its role codes, compared strictly (`2` is not `"2"`). The release record `ti:whats-new:release` (`{ version, previous, since }`, the rules CA-526 settled: restart keeps it, upgrade shifts it, rollback keeps only an older previous, no record reads as `baseline`) is read once per process and kept in memory only when the store fails. The marker is `ti:whats-new:seen:<16 hex of the subject ID's SHA-256>`; `markerOf` / `forget` serve export and erasure |
| `components/feedback.js` | `Feedback.instance`, exported as `./feedback` (1.56.0, CA-528): `enable( { dateLocales } )` registers the `feedback.received` event and the `feedback-received` notice (link `/app/feedback-inbox`); the server calls `configure( { admins } )` with `auth.admins` after the `TI_WEB_*` overrides and keeps only address-shaped entries. Items are values `ti:feedback:item:<uuid>`; `fetchAll` is `matchKeys` plus reads **eight at a time** (the D1 provider has no batch read); `fetch` answers only an ID matching `^[A-Za-z0-9-]{1,64}$`, so a glob character cannot read another key; the address check's domain labels exclude the dot, so it runs in linear time (`[^@\s]+\.[^@\s]+` was quadratic on a crafted entry, CodeQL `js/polynomial-redos`); `setStatus` holds the item's key; `sentBy` / `eraseSentBy` never find an anonymous item. `received` writes to every recipient but the sender (anonymous excludes nobody), recipient ID `administrator-` + 12 hex, and never rejects. Since 1.58.0 (CA-544) a submission may carry `picture`, a `data:` URL that `readPicture` checks (WebP or JPEG, strict base64, the file's own signature and stated dimensions, 1–1600 px a side, ≤ 1,000,000 bytes; else 422 `error.feedback.picture`). It is the value `ti:feedback:picture:<id>`, `{ type, data }`, written **after** the item, which a failed picture write takes back: a picture is found and erased only through its item, so one written first could outlive erasure. The item keeps only `picture: { type, bytes, width, height }`. `fetchPicture` reads it; `eraseSentBy` deletes it with its item |
| `components/user.js` | User object model |
| `components/config-store.js` | Versioned, audited config store (Redis JSON) — current value, history, validated restore. A document's version check and writes are serialized in-process (1.42.0; through core's `tools.KeyedLock` and `tools.whenAllSettled` since 1.42.2), so a concurrent save at a stale version is refused as `version-conflict` instead of silently overwriting the other and its history entry (CA-192). Since 1.49.0 a change records its author's display name beside `adminID` (`adminName` on the history entry and change-set, `updatedByName` on the envelope), from the session's `name`, else `username`, only when there is one; `adminID` for an OpenID sign-in is `oauth2:<subject>`, which says nothing to a reader (CA-420); `seedIfEmpty` takes the same lock. A task holds its documents until **every** one of its writes has settled (`tools.whenAllSettled`; `#allWritten` before 1.42.2), never just until the first failure: released at the first refused write, a write still in flight lands on top of the next save. Nothing orders writes **between** instances |
| `components/config-registry.js` | In-process registry of config documents, schemas, validators, editors |
| `components/config-service.js` | Facade orchestrating registry + store + validation (exported as `config-management`); the `applyEdits` validator context exposes `getConfig` (the *pending* value, for cross-document checks) **and** `getStoredConfig( key )` (the *committed* value — 1.17.1, needed by a validator comparing its own document against its prior state) |
| `components/config-change-notifier.js` | In-process `config:changed` pub/sub so live config reloads. A subscriber that throws **or returns a rejected promise** is logged at WARNING and never ends the process (the async half since 1.42.0, CA-187) |
| `components/admin-config-handlers.js` | `/admin/config/*` HTTP API (get/list/save/restore/export, ajv + semantic validation) |
| `components/definitions.types.js` | Shared JSDoc typedefs |
| `bin/static/` | Frontend assets: HTMX, Alpine.js (CSP build), `safe-nonce`, framework CSS + themes, HTML fragments |
| `bin/static/scripts/ti-charts.js` | CSP-safe SVG charting library (added 1.10.0); see *Charting primitives* below |
| `design/admin-config-management.md` | Design doc + implementation log for the config-management feature |
| `test/*.test.js` | `node --test` — **1471 tests / 291 suites across 105 files**: the config subsystem + authorization + `ti-charts` (layout math + render structure) + the serving/deployment surface (`web-server-env-overrides`, `web-server.static-cache`, `web-server.route-seams`, `web-server.unprotected-routes`, `web-handlers.health`, `web-handlers.origin`, `web-app-manager.auth-visibility`) + the auth surface (`auth-manager`, `auth-manager.callback-path`, `auth-manager.email-verified`, **`auth-manager.openid-identity`**, `web-handlers.oauth-callback`, `web-handlers.session-*`) + **`web-handlers.csp-upgrade-insecure`** (which also pins that `cspHeaderHandler` and `httpRedirectHandler` agree about the scheme) + **`web-handlers.csp-sources`** (1.45.0: naming an `https://` host is all an application's addition can do, and `onStart` hands the handler the server's own section — without that wiring the setting does nothing and every other case still passes) + **`ti-framework.sidebar-overflow`** and **`ti-framework.overscroll`** (both through `helpers/stylesheet-cascade.js`, which resolves the stylesheet's cascade rather than reading one block, because `.ti-sidebar` is declared twice and the later rule wins; the overscroll suite also sweeps every scroller the stylesheet declares, 1.45.1) + **`login-extra-slot`** (which asserts against the shipped files, because the defect it pins was what the package *contained*, and then drives `assembleHtmlView` to prove the slot actually resolves an application's component over the framework's empty default) + **`login-brand-slot`** (the same for the brand slot, plus the order brand → card → extension and a forked `frame-login.html` left untouched) + **`fragment-fingerprint`** / **`web-app-manager.immutable-fragments`** (the rewrite alone, then the real manager and handler over temporary fragments: a current `v` is kept, a stale one revalidates, a nonce-bearing fragment declared immutable never qualifies, the version moves only with a member) + **`web-handlers.server-timing`** (a store with a known delay holds the `session` metric to it) + **`frame-login.labels`** (a sweep, not a list: every text run and user-visible attribute in the login fragment and both slot defaults must go through `x-text-label`, keep its English as the fallback, and name a key present here in en and bg — it walks the markup with a linear tag scanner, not an HTML regex, because the obvious pattern is polynomial) + the 1.42.0 go-live suites, each its own reproduction: **`auth-manager.allowed-domains`** (through the real `openid-client` against `helpers/fake-openid-provider.js` — an in-process provider behind `globalThis.fetch`, since `openid-client` 6 is ES modules and cannot be stubbed under `require()` — with a real RS256-signed ID token), `web-handlers.session-language`, **`ti-framework.busy-indicator`** (a hand-moved clock and a `fetch` that answers on cue drive the real script; an HTMX request is a Node `EventTarget` standing in for its XHR), **`ti-framework.navigation-drawer`** (1.47.0: the store and the toggle with a stubbed `matchMedia`, the markup assembled into the topbar, and the stylesheet read from inside its own `@media` block, so the `:has()` guard on every rule and the breakpoint the script shares are both pinned), **`ti-framework.sidebar-flyout`** (1.47.0: Alpine's order modelled — the refs arrive after `init` — and a stubbed `ResizeObserver` reveals the panel a frame late, as `x-show` does), **`web-server.startup-gate`** (a real `TiWebServer` with no broker and an in-memory cache) + `web-handlers.startup-gate`, **`web-handlers.default-error`** (a real Express app behind `express.json()`), `config-store.concurrent-saves`, and the 1.56.0 What's new and Feedback suites: `whats-new`, `feedback` (which renders the notice from this package's own catalogue and holds the text escaped in the HTML), `web-app-manager.whats-new-feedback` (the opt-in, every request's 401/403, the shell fragments never a screen, and a sweep of the three fragments' keys and English against the catalogue) and **`ti-framework.whats-new-feedback`** (the real script; `helpers/ti-framework-sandbox.js` runs `Alpine.effect` and returns `effects` to re-run), and the 1.57.0 e-mail link suites: **`email-link`** (the rules, `sendNow` and the `AuthManager` wiring against the in-memory store, a capturing transport and a hand-moved clock), `web-handlers.email-link` and **`frame-login.email-link`** (the shipped block, and the real `tiLoginEmailLink` / `tiLoginError` against a stubbed address bar), and **`picture-keep.fragments`** (1.59.1: every text a framework fragment binds or writes is kept or listed as blanked with a reason, by exact expression; no container is marked; the real topbar keeps its title only while it is the label), and the 1.58.0 picture suites: the picture cases in `feedback` (against WebP and JPEG files Chromium wrote, `helpers/feedback-pictures.js`, and headers built by hand), **`ti-framework.feedback-picture`** (the redaction over a small fake DOM that answers only the attribute selectors the script uses, the hold on `htmx:confirm`, the encoding steps and the drawer, with the library, canvas and `FileReader` stood in for) and **`web-server.feedback-body-limit`** (a real server with an application that turns Feedback on, `helpers/feedback-app.js`, and a local user signed in through the real form: a signed-in Send Feedback body of 1.33 MB reaches the handler where any other route's is 413, 1.6 MB is 413, and an anonymous malformed body is refused unread; the in-memory store gets the session store's hash operations there), and the 1.60.0 release suites: **`web-handlers.release-reload`** (real HTTP against the real manager and handlers: the identity, the header on every answer, the tag in both shells, the redirect and everything that is not one) and **`ti-framework.release-reload`** (the real script with a hand-moved `Date` on the sandbox, a `fetch` that names a release, and an HTMX request as `htmx:configRequest`, `htmx:beforeSend` and its XHR's `loadend`), and the 1.64.0 suite **`ti-framework.screen-parts`** (the two toolbox helpers in the sandbox, with a tab list that redraws from the key chosen), and the 1.66.0 suite **`framework-screens.standard`** (the framework's three screens held to their types by a scan of their markup, and their own rules to the tokens after the parts) |

**Public exports** (`package.json` `exports`) — **ten**: `./config-management` (config-service), `./web-application` (web-app-manager), `./web-server`, `./authorization`, `./config-drift`, `./definitions`, since 1.52.0 `./notifications` and `./jobs`, and since 1.56.0 `./whats-new` and `./feedback`. `./authorization`, `./config-drift` and `./definitions` are easy to forget and a consumer does import them: competence reaches for `./authorization` and `./config-drift` directly. Anything not on this list fails with `ERR_PACKAGE_PATH_NOT_EXPORTED`, so **adding a module a consumer needs means adding its `exports` entry** — that is the API surface, and changing it is a breaking change for every consumer.

**Since the skill's last sync (1.25.1 → 1.66.1):**
- **The framework's own screens on the standard** (1.66.0, CA-626; the same design record, §8). What's new is a
  `reading` page, Send feedback a `form` and Feedback a `list`, each naming its type in `data-screen-type` and built from
  the parts: the page head (no help link: the framework knows no application's Help), cards under `ti-panel-head bar`,
  Send in the foot `ti-action-bar` (status: the characters left), the status filter as `ti-segmented` on the toolbar
  card, each item's sender a `ti-person` chip (`avatarStyle( item )`, seeded by the name, since the inbox sends no ID;
  `initialsOf( item )`, blanked in a feedback picture; `isAnonymous( item )`, a plain avatar with "?"), and the empty
  states in cards. Their
  own rules are the last block of `ti-framework.css`, after the parts, so tokens only; the 1.56.0 screen classes are
  retired (`test/framework-screens.standard.test.js` lists them and fails on any fragment or rule that takes one back),
  and only the dashboard notice, `ti-whats-new-notice`, stays above the parts. Three part fixes came with it: the page
  head's text takes its `flex: 1 1 360px` only in a head that is a row (in a column head with no actions it was a
  height, a 360px head); `.ti-panel-head-text > .ti-panel-title:is( h1, … h6 )` has no margins; `.ti-toolbar
  .ti-segmented` wraps. A list's first item drawn by `x-for` is `:first-of-type`, never `:first-child`: the template
  stands first.
- **The slot grid, a week of times** (1.65.0, CA-625; the same design record, §7). A time column and `--ti-days` day
  columns: `.ti-slots-frame` (the size container; `.scrolls` keeps the week, 640px at least, and scrolls sideways
  instead) around `.ti-slots` (`-corner`, `-day` with `is-today` / `is-past`, `-day-name`, `-day-date`, `-day-actions` +
  `-day-action`, `-row` as `display: contents`, `-time`). A `.ti-slot` takes a tone class, `is-hatched`, `is-empty`,
  `is-past`, `is-shown`, and holds its mark (`.ti-slot-mark`, a button the size of the cell), a booking
  (`.ti-slot-block`, no click) or the choices of a slot not set (`.ti-slot-choices` / `.ti-slot-choice`, shown on hover,
  focus-within and always under `hover: none`); `.ti-slot-badge` sits in its corner. The now line is `.ti-slots-now`,
  placed by `--ti-slots-now-col` and `--ti-slots-now-row`. Rules to keep: `.ti-slots` resets `--tone` / `--tone-soft`,
  and the choices and day actions reset them again, so a choice is drawn in the tone of what it sets (the badge resets
  its own through `:where()`, so a tone class on it still wins); a mark and the
  choices swap with the `hidden` attribute (`x-show` shows a frame late); under 900px of frame a choice keeps its icon,
  and under 600px the grid shows one day (`.ti-slots-dayswitch` between 44px `.ti-period-step` arrows, only `is-shown`
  cells and line, rows 56px), a block that must stay after the 900px one, and hides the heads with their day actions,
  so a grid with day actions `scrolls` or repeats them in `.ti-slots-dayswitch-day` (44px there);
  `.ti-legend-swatch.hatched` is the legend's hatch.
- **The screen parts every screen and module builds from** (1.64.0, CA-620; design record
  `docs/superpowers/specs/2026-12-15-web-framework-screen-parts-design.md`). Eleven parts at the end of the shared section
  of `ti-framework.css`, each with its markup in the comment above its rules: page head with actions
  (`.ti-page-head-text`, `-actions`, `.ti-page-help`), toolbar (`.ti-toolbar`), tabs (`.ti-tabs`, `.ti-tab`), setting rows
  (`.ti-settings`, `.ti-setting`), list-editor rows (`.ti-list-editor` around a subgrid `.ti-data-grid`), form issues
  (`.ti-form-issues`), language tabs (`.ti-lang-*`), period and week grid (`.ti-period`, `.ti-week`, `.ti-day-state`), day
  cards (`.ti-day-cards`), person chip (`.ti-person`, `.ti-faces`) and request row (`.ti-request`), plus the action bar's
  unsaved state (`.ti-action-bar.is-dirty`). Two toolbox helpers go with them: `tiToolbox.onTabListKey( event, keys,
  current, choose )` (arrows wrapping, Home, End; the focus goes to the tab `aria-selected` after the redraw) and
  `tiToolbox.languageTabs( { languages, shown, stateOf, panelId, codeOf } )`. `onTabListKey` leaves a key held with Alt,
  Ctrl, Cmd or Shift to the browser (Alt with an arrow is Back or Forward), and answers only a key pressed inside the
  `[role='tablist']` (found from `event.target`), so a handler bound on a field holding the list and its text box leaves
  the box's arrows to its caret (CodeRabbit on #233). `.ti-page-head-actions` is `max-width: 100%`: with `flex: none`
  alone two controls that fit the head one under the other ran past it side by side. Rules to keep:
  - **The language tab shown joins the field**: 28px with `margin-bottom: -1px`, a tab behind 27px with no bottom border,
    so the field's border runs on under it. It wears the field's colours through `--ti-field-bg`, `--ti-field-border`,
    `--ti-field-border-hover` and `--ti-field-border-focus` (shared section `:root`), which an application that restyles
    `.ti-input` must set beside its rule, or the tab shown will not match its field.
  - **Container queries, not media queries**, where a part's own width decides: `.ti-settings` stacks under 640px,
    `.ti-list-editor` under 620px (and hides action words under 480px), `.ti-day-cards` one day a row under 720px (the
    list is its own container, so the query makes each day span every column). A rule inside the query must be as specific as
    the rule it overrides: the list's head stayed drawn on a stacked list until the query named
    `.ti-data-grid > .ti-data-grid-head` (measured in Chromium).
  - **Tokens only in the parts**: `test/shared-components.test.js` fails on any font size, gap, padding, margin or radius
    in them that is not a `--fs-*`, `--s-*` or `--r-*` token (or a `calc()` over one), a 1 or 2px hairline, 0 or a
    percentage, and on any type size in the whole section off the scale. The older parts' spacing is not held to it.
  - `.ti-week-scroll` is a scroller, named in `test/ti-framework.overscroll.test.js`.
- **Three seams for an application with its own public site and its people in a database** (1.63.0; found designing
  a portal's staff area on top of its public site):
  - **The shell's home is configurable** (CA-584). `application.home` / `TI_WEB_APPLICATION_HOME`, `/` unless stated,
    resolved by the pure `TiWebServer.resolveApplicationHome` (trimmed, ended with `/`) and read back as
    `TiWebServer#applicationHome`. Anything that is not a plain path (`//host`, a scheme, `.`/`..`, a query, a fragment,
    an escape, an empty segment) **refuses the start** rather than falling back to `/`, which would put the shell over
    the site it was moved off; so does a first segment the framework routes itself (`FRAMEWORK_SEGMENTS`: `app`,
    `static`, `login`, `logout`, `language`, `me`, `health`, `csrf-token`, `admin`, `service`, `.well-known`, `_ti`,
    any case). **A new framework route prefix goes into that set.** Also refused: a home off `/` with no
    `application.classPath` (the shell route needs a manager), and, in the constructor once the `AuthManager` knows them,
    a home whose shell or not-found path is an enabled OpenID callback's (`TiWebServer.homeCollision`; the shell is
    routed first and would answer it), at the default `/` too, where a callback at `/` or `/not-found` was a sign-in that
    could never complete. Only callbacks that will be routed count (`TiWebServer.callbackPathsOf`, through
    `AuthManager#isOpenIDProviderConfigured`): a provider with no client ID is dropped by `initialize` and does not
    refuse the start. **Callback routes are registered on the same rule**, since `defineWebApplicationRoutes` runs before
    `initialize` (`test/web-server.unconfigured-callback.test.js`). A `classPath` given but naming nothing refuses the start at any home, as 1.62 did loading it.
    An application with a public `/` exempts it itself
    (`addUnprotectedRoute( "/" )`); the home and `<home>not-found` stay unprotected for every method, as `/` always was.
    The shell and its not-found page are routed at `<home>` and `<home>not-found` with
    `webAppHandler( instance, route )` telling the manager which it renders (the route stays `/` or `/not-found`);
    both are unprotected, the slashless home and `<home>not-found/` too. **Every answer that sends the browser home reads one private helper,
    `homeOf( instance )`** in `web-handlers.js` (`/` for an instance naming none): sign-in, sign-out (`logoutHandler(
    instance )`), resource protection, the language choice, `defaultErrorHandler( instance )` (`<home>?error=`,
    `<home>not-found`), and the e-mail link, which `AuthManager( settings, { home } )` hands it. A shell page off `/`
    carries `<meta name="ti-home">` (`#withHomeMeta`, beside `#withReleaseMeta`, both through `#withMeta`), and the
    client's two fallbacks that give up on a screen, and the default sidebar's link, read it through `shellHome()`. At
    `/` no tag is written, so the page is 1.62's. The home pattern is written three times (server, manager, client
    script, which can import nothing); `test/application-home.test.js` puts one table of homes through all three and
    requires the same answers. `/app/*`,
    `/login/*`, `/logout` and `/csrf-token` do not move. The manager now loads on `application.classPath`, since the
    env variable creates `application` on its own. **A new answer that sends the browser home uses `homeOf`**, never a
    literal `/`. Measured on a real server in `test/web-server.application-home.test.js`.
  - **`augmentSession` and `refreshSession` may return a promise** (CA-585), and the framework waits: the refresh
    before any route, then the allowlist role; the sign-in before the allowlist and the save. A rejection counts as a
    throw (refresh: fail closed; sign-in: session destroyed, nothing saved). A hook that answers at once keeps the
    request synchronous (`isThenable`), so the existing suites run unchanged. `augmentSession` returning or resolving
    nothing accepts the session it was given (an `async` hook that mutates in place used to hang the sign-in, found in
    the review pass); anything else not a session refuses it in `regenerateAndSaveSession`'s `save`, which also refuses
    (destroys, then rejects) when the store's save reports an error or throws, so no signed-in session is left for the
    response's end to write. It destroys the regenerated session (captured after `regenerate`, whose ID the cookie
    carries), requires a replacement to have `save` and `destroy`, and rejects even if destroying throws. Both hooks read
    `isThenable` inside their failure boundary, since a `then` getter can throw. What `refreshSession` returns is never
    read: it mutates in place. A failed refresh logs
    `{ stack }` alone, never the error, whose own properties the logger would write out.
  - **An Entra sign-in carries `objectID` (`oid`) and `tenantID` (`tid`)** (CA-586), picked by
    `resolveOpenIDIdentity`'s usual rule and carried by `User#asJSON` only when sent. Entra's `sub` is pairwise per app
    registration, so `userID` (`oauth2:` + `sub`) differs between registrations while `oid` does not. **`userID` is
    unchanged**, because applications key records by it; an application that may move registrations within one tenant
    keys by `objectID` instead, and by `tenantID` + `objectID` across tenants (`oid` differs per tenant).
  - **A sign-out is final** (CA-587). A request that loaded a session before a sign-out destroyed it, and changed it
    afterwards, had express-session write it back at the response's end, and the store's `set` recreated it. The cache
    contract has no compare-and-set, so `SessionStore#destroy` writes the value `ti:web:sessions:ended:<id>` (15 min,
    `SessionStore.ENDED_SECONDS`) **before** deleting the field, and `#set` reads it **after** its write lands and
    deletes the field again if set. Either order leaves no session. `touch` is safe without it (an expiry on a missing
    field creates nothing on Redis or D1). **Since 1.63.1** (pushed after #226 had merged, so it shipped separately)
    the destroying process also remembers the ID (`#ended`, same 15 min,
    bounded at `HELD_SESSIONS_LIMIT`): `get` answers null without a store read, and `set`/`touch` write nothing, so in
    that process nothing can be read between a late write and its undo, even if the mark or the delete failed. Both
    `get` delivery paths (store reply, held copy) re-check it, so a read begun before the sign-out answers null. Each
    entry records whether its store mark landed (`marked`); eviction at the bound takes the oldest **marked** entry, so
    one whose mark failed keeps its full 15 minutes unless none is marked. A failed
    mark read **undoes** the write and reports the error (fail closed; a sign-in is refused); a failed mark write still
    deletes. **Known remainder:** with more than one process, a read on a process that did not sign out can see the
    session for the two round trips between another process's late write and its undo; closing it needs a mark read
    per session read or a conditional write in core's cache. **A new path that writes a session must go through `set`**,
    or it bypasses the check. No session is written under a destroyed ID any more (express-session never reuses one). A cache stub used by a store test needs `setValue`/`getValue`, or every call takes the
    warning path. Measured on a real server in `test/web-server.sign-out-race.test.js`.
- **The framework's texts reach every application without being copied** (1.62.0, CA-555, needs core 1.22.0).
  `components/framework-labels.js` (`#framework-labels`) calls core's `addCatalogue` with `#web-server-labels`
  (`bin/localization/web-server-labels.json`), and every module that reads labels requires it first: `web-server`,
  `web-app-manager`, `web-handlers`, `notification-service`, `email-link`, `feedback`. **A new module that reads labels
  requires it too**: `test/framework-labels.test.js` sweeps `bin/` and `components/` for it, and loads five of them
  alone in a fresh process. An application's catalogue holds a framework key only to reword it, and wins language by
  language. Before this every key was copied
  by hand (competence carries copies and sweep tests; dropping them is a follow-up there), and an application with no
  catalogue (Hopko's X-ray) had no framework text in Bulgarian and lost `email-link` at start for want of the notice
  texts.
- **Every key the framework uses is in its catalogue** (1.62.1, CA-577). The same test sweeps every literal key a
  fragment binds (`x-text-label`) or a script reads (`getLabel( … )`, `label( … )`, any quotes) under `bin/` and
  `components/` (vendored `lib/` left out) and looks each up in this package's catalogue and core's alone, never through
  an application's layer, in every language the catalogue carries. **A new framework text gets its key in
  `web-server-labels.json` in both languages**, or the sweep fails. A key built at run time or held in a constant is not
  swept. It found `interface.topbar.user-profile` and `error.application.{init-failed,unexpected}`, which only
  competence's own catalogue had defined. A text the shell can show before the labels bundle has loaded (those two
  errors) also passes its English as the fallback in `ti-framework.js`.
- **A public site with no sign-in method** (1.62.0, CA-573), measured on a real server in
  `test/web-server.public-site.test.js`:
  - with no method in effect, `/login/:method` and `/me` pass the request on (`#whileSignInPossible`, decided per
    request because `AuthManager#initialize` drops unconfigured providers after the routes are defined). `/logout` and
    `/csrf-token` stay: sign-out creates nothing, and web-content's capture form asks for its token;
  - the router's `URIError` (a malformed escape in a parameter) is a 404 in `raiseForResponse`, and the framework's own
    404 route is the RegExp `RE_ANY_PATH`, never `*splat`, so it runs. Give an application's catch-all as a RegExp with
    no capture group for the same reason;
  - `sharedCacheGuardHandler`, mounted after the release header and before the session, keeps every response that sets a
    cookie out of shared caches (`privateCacheControl`: `public`, `s-maxage`, `proxy-revalidate` dropped, `private`
    first, `max-age`/`immutable` kept; directives are split outside quotes, so `private="X, private"` stays
    field-qualified). It relies on `on-headers` firing listeners last-added first, so it sees express-session's cookie
    and the final `Cache-Control`. So the labels bundle a signed-in user fetches goes out `private, …, immutable` while
    `rolling` re-sends the session cookie.
  - The test helper `in-memory-cache.js` has the session store's hash operations, so a real server can make a session.
    A supported in-memory provider for an application's own tests was split from CA-573 to its own card.
- **Alpine CSP 3.17.6** (1.63.2, which carries security fixes for attribute binding and CSP expression evaluation; the
  pin and the bundled copy first moved together in 1.61.3, CA-575), still exact. Dependabot's pull request moves the pin
  alone, so CI's install rewrites the file and fails the bundled-library check: a Dependabot bump of `@alpinejs/csp` or
  `htmx.org` needs `npm install` and the regenerated `bin/static/scripts/lib/` committed with it.
- **Back and Forward open the screen the address names** (1.61.2, CA-570). `openScreen` pushes an address with no state, so
  HTMX's `onpopstate` (which acts only on a state of its own, from `hx-push-url`, and then reloads the page, since
  `historyCacheSize` is 0) ignored it: Back changed the address and left the screen on show, with the sidebar lit for
  the address. `installHistoryNavigation` replaces `window.onpopstate` **at the `load` event**, after HTMX sets its own
  when the document is parsed, and a `/app/<screen>` address goes to `tiApplication.loadScreen( name, url, false )`
  (the part of `openScreenNow` after the push, so the newest-screen rule of 1.50.1 and the title reset hold); anything
  else goes on to HTMX. It cannot be a second listener: `onpopstate` is not stopped by one. `shownAddress` (set by
  `loadScreen` and HTMX's `pushedIntoHistory` / `replacedInHistory`) leaves a fragment-only move alone, which would
  otherwise reload the screen. `test/ti-framework.history-navigation.test.js`.
- **Sessions can be held in the process** (1.61.0, CA-557; 1.61.1 fixed the overlap, eviction, switch and read-error rules below; design record
  `docs/superpowers/specs/2026-10-23-held-sessions-design.md`). express-session reads the session on every request that
  reaches it, and measured on competence over the D1 state service that was 90 of a Supervisor's 194 state calls across
  29 screens (95 requests). The expiry touch was already once a minute (1.39.0). `sessions.held`
  (`TI_WEB_SESSIONS_HELD`, **`false` by default**) makes `SessionStore` keep the sessions its process reads or writes:
  - the state store is written first and the copy changes only once the write has landed;
  - a write to a session drops its copy, and its start and its end both drop the reads in flight; writes that
    overlapped hold nothing (the store keeps whichever it applies last, which the answers do not say); the copy is the
    session as serialized when the write started;
  - a failed write puts the session in doubt for 2 minutes, read from the store and not held (a timed-out write may
    still land);
  - a copy never outlives the store's expiry: a written one is held to the expiry it wrote, a read one for one touch
    interval, a touch moves it to the one it writes. express-session 1.19.0 does not check expiry on a read;
  - each caller gets a copy of its own, on a later turn; at most 10,000 are held, the one answered least recently going
    first; a session the store answers is answered even when it cannot be copied; a NOTICE at start names it.

  **Sound only while one process serves a store's sessions**: a session another process changes or signs out is not
  seen by one holding it, so a deployment with more than one container leaves it off. `test/session-store.held.test.js`
  holds each rule to its own case, and `test/web-server.sessions-held.test.js` runs a real `TiWebServer` with the option
  on (the wiring in `web-server.js` is what it pins: with `held: false` its read count fails).
- **A page left open across a release reloads at a safe moment** (1.60.0, CA-553; design record
  `docs/superpowers/specs/2026-10-22-release-reload-design.md`).
  - **The identity:** `TiWebAppManager#releaseId`, the first 16 hex digits of the SHA-256 of the application's package
    name, its version (the manifest's and the `TI_WEB_APP_VERSION` one, so a pinned override cannot freeze it) and each
    framework component's name and version. It is opaque on purpose: it reaches anonymous visitors.
  - **Server:**
    - `releaseHeaderHandler`, right after compression, puts `X-Ti-Release` on every response.
    - `#renderFragmentMarkup` inserts `<meta name="ti-release">` on the home page, after the application's
      `transformHtml` and never inside it, which an application overrides. It goes after `<head>`, else after
      `<html>`, the doctype, or at the start. It is inserted, never a placeholder, because an application such as competence ships
      its own `index.html`. A page without it would be redirected on every screen change.
    - A manager whose `releaseId` is not a string answers as before 1.60.0 (`isForThisRelease`): no header, no tag, no
      redirect, immutable as before.
    - `webAppHandler` answers one request with the page instead: a `GET` with `HX-Target: ti-content` whose
      `X-Ti-Release` is another release's, or missing. The answer is `HX-Redirect` to its URL less `v`, `no-store` and
      no body. Nothing else is answered so: a write, another target and a page load are untouched. HTMX 2.0.11 reads
      `HX-Redirect` before any swap. The landing request in `index.html` targets a placeholder with no `id`, so it
      sends no `HX-Target`.
    - **Every HTMX screen answer has `Vary: HX-Request, X-Ti-Release`.** Without it, an immutable fragment kept from
      an earlier release (same content, same `v`) answered a current page from the cache with the old header, and
      showed the banner to the newest page (measured in Chromium). **An immutable answer is kept only for a page of
      this release**; for another or none it is `private, no-cache`. So each release's pages fetch an immutable
      fragment once even at an unchanged `v`. `web-app-manager.immutable-fragments` sends the release for that
      reason.
  - **Browser:**
    - the page's release goes on every request: `htmx:configRequest`, and `sendRequest`'s headers;
    - every answer is read: an HTMX one on its XHR's `loadend`, hooked in `htmx:beforeSend`, as the busy state is,
      because `htmx:afterRequest` can go unheard; `sendRequest`'s from its response;
    - **the latest answer decides** `tiApplication.newRelease`: another release sets it, the page's own clears it,
      and an answer that sends the page away (`HX-Redirect`, `HX-Refresh: true`) is noted only after three seconds
      (`RELEASE_NAVIGATION_GRACE_MS`). Noting it at once flashed the banner during the navigation; never noting it left
      a page whose leaving was cancelled at a `beforeunload` prompt, as competence arms one, with no explanation;
    - a return after 30 minutes hidden sends one `HEAD /health` **with the cookies**. Without them, an authenticating
      proxy such as Cloudflare Access sends it cross-origin and it fails. It reloads if idle, otherwise the banner
      shows, even one closed earlier. A tab loaded in the background counts as hidden from load.
      **Idle** means nobody has touched the page since the screen was shown and no field is focused. A touch is
      `pointerdown`, `keydown`, `input` or `change` anywhere, heard while capturing. Only a swap into `#ti-content`
      itself clears it: **never a write**, since a preview saves nothing typed beside it, and never a nested-frame
      swap, which can be a panel inside the screen;
    - the banner is `tiComponentReleaseBanner`, whose placeholder is in `frame-application.html`. Its region sets
      `width: 100%`, because `.ti-content` centres its children: without it the strip shrank to its text. The strip is
      `x-cloak`ed (`.ti-release-banner[x-cloak]`); the stylesheet has no global `[x-cloak]` rule.
  - **No timer, by design.** The Worker forwards `/health`, so polling would keep a sleeping container awake.
  - **A page without the tag never takes note.** That is why a test sandbox whose `fetch` answers every header with
    the same value (as the busy indicator's does) is unaffected. A sandbox test that wants a release stubs
    `document.querySelector` for `meta[name="ti-release"]`. The sandbox helper also returns `capturingListeners`, the
    document listeners added for the capturing phase. It takes `{ beforeRun( sandbox ) }` for what the script reads
    as it loads, such as a clock or `document.visibilityState`.
- **The framework's own screens keep their titles and labels in a feedback picture** (1.59.1, CA-551).
  - **The rule: catalogue labels are kept, the application's content and the data are not.** Marked `data-ti-keep`,
    single texts only, never a container:
    - the topbar's title, **only while it is a label** (`x-bind:data-ti-keep` on `titleIsLabel`). That is the screen's
      own, or one set with `setScreenTitle( title, { isLabel: true } )`; any other may name a person.
    - the titles of What's new, Send feedback and the inbox;
    - each release note's kind and button;
    - the feedback kinds and the screen a problem names;
    - an inbox item's kind, its picture button and its context lines' names;
    - the theme toggle and the default shell's and placeholder screens' words.
  - Blanked:
    - names and e-mails;
    - anything an application supplies: a title it set without `isLabel`, the topbar's subtitle, notices, tooltips,
      a release note's words, About's identity and sections, and Profile's;
    - the inbox's sender, date, text and context values;
    - select options;
    - **every number and date**, which the picture's small print promises to blank.
  - The user menu is left out of the picture whole (`PICTURE_EXCLUDED`).
  - **A new text in a framework fragment is a decision.** `test/picture-keep.fragments.test.js` fails until it is
    marked, or listed as blanked by its exact expression with a reason. It checks fixed words as well as bindings, in
    either quote style, allows only inline text inside a mark, and reads a `<template>` as no element's ancestor, as on
    the page. It scans with `test/helpers/markup.js`, the linear tokenizer `frame-login.labels` shares, never a second
    scanner.
  - An application that copies a framework fragment marks its copy itself, as competence's CA-548 did.
- **The deployment's time zone reaches every screen, daily job and notice interval** (1.59.0, CA-550, with core
  1.20.0; design record `docs/superpowers/specs/2026-10-22-application-time-zone-design.md`).
  - **`/app/config` carries `timeZone`**: the zone, or `null` when `TI_LOCALIZATION_TIME_ZONE` is unset.
  - **`tiToolbox` reads it:**
    - `getTimeZone()` is the zone, or `undefined`, which `Intl` reads as the device's.
    - `clock( at? )` is `{ date, minutes }`, and `today( at? )` is its date.
    - `dayOf( value )` is a timestamp's day in the zone. Only a string with a time **and an offset** is a timestamp;
      anything else passes through.
    - `formatDate` writes `dayOf( value )`, so the Feedback inbox and What's new date their items where the
      organization is.
    - **A calendar date stays itself.** Never add `timeZone` to the formatting of a `YYYY-MM-DD`: its local midnight,
      read in a zone west of the device's, names the day before.
    - Before the configuration arrives, without a zone, or with one the browser lacks, every reading is the device's
      clock, as before.
  - **A daily job's `at` is local**, and an hourly job's period begins on the zone's hour, every real hour.
  - **Notice intervals count from the zone's midnight**, and read a daylight-saving night as the jobs do. A one-hour
    interval is every real hour (`hourStartIn`); a longer one begins at its boundary's first showing, so it is never
    cut in two. A provider's daily limit stays on UTC. The feedback e-mail's date is the zone's day, and it never
    rejects.
  - **`TiWebServer` refuses an unknown zone** when built, as `start-instance` does.
  - **An application that sets the zone states each job's `at` in local time.**
  - Tests:
    - `test/time-zone.server.test.js`, with Sofia set at the file's top;
    - `test/ti-framework.time-zone.test.js`, with the device in Los Angeles through `TZ`;
    - `test/web-server.time-zone.test.js`, with an unknown zone, which the server refuses to be built on.
- **A picture of the screen with Send Feedback, personal information blanked** (1.58.0, CA-544; design record
  `docs/superpowers/specs/2026-10-21-web-framework-feedback-picture-design.md`). `tiScreenTrail.holdFor( proceed )`
  draws the screen being left with the bundled modern-screenshot (loaded on first use; under `'strict-dynamic'` a script
  a trusted script inserts needs no nonce), then goes on; 4 s at most, the shell busy meanwhile, a second way there
  dropped, and dropped altogether if a navigation began meanwhile (a GET into `#ti-content`, `popstate`, `htmx:historyRestore`; a POST is no navigation). A link is held at
  `htmx:confirm`; **`openScreen` takes the picture before anything else**, because it names the new screen and pushes
  its URL before its request starts, so a hold at `htmx:confirm` saw "already on Send Feedback" (the review pass). **What the picture keeps is an allowlist**: text only inside `x-text-label` or `data-ti-keep`
  (`data-ti-redact` overrides both), so anything bound from data, by any directive, becomes a grey bar of its length;
  typed values are bullets, images grey boxes, chart text gone; **`data-ti-redact` is one grey box of its size with
  nothing in it drawn** (1.58.1: 1.58.0 blanked only a mark's text and background images, so a grade's chip colour and
  a checked consent answer still read from a picture of Competence); a control, image or SVG shape marked itself is
  hidden instead, so mark the element around a value. Shapes, colours and checked states stay unless
  marked: the framework cannot tell which are data. **Anonymous feedback carries no picture** (1.58.1): the form unticks
  and disables it, with a note, and `Feedback#submit` does not read one, since a picture of one's own screen can say
  who sent it. `onCreateForeignObjectSvg` (`redactDrawing`) blanks what the library adds after the copy: a
  pseudo-element's wordy `content` (a scanner, never a pattern: one rewrote `justify-content`) and `<use>` symbol text, and appends a rule hiding every pseudo-element inside `data-ti-redact` (the library writes each one's computed `visibility: visible`, which beats inheritance). `tiScreenTrail.redact( root )` and `redactDrawing( svg )`
  expose both for an application's own test. Three measured traps, each now in a comment where it bites:
  - **An attribute name XML cannot read** (`x-bind:class`, `:key`, `@click`) makes the browser refuse the whole drawing,
    and the picture is empty; the copy drops every one.
  - **The library copies every CSS custom property onto every element**: 8.6 MB and 5 s for one screen of Competence.
    `includeStyleProperties` with the standard properties alone, and leaving out what is `display: none` (never
    `offsetParent === null`, which `display: contents` also gives), took it to 0.7 s.
  - **Its font embedding inserts a `<style>` the CSP refuses**, and it throws: `font: false`.

  WebP (else JPEG) ≤ 1600 px and 1,000,000 bytes, re-checked by the server; `POST /app/send-feedback` alone parses up
  to 1.5 MB, and only **after** the session, CSRF and sign-in checks (`TiWebServer.isFeedbackSubmission`: the global
  1 MB parser skips it, a second parser after `sessionRefreshHandler` reads it), so on that route the CSRF token must
  come in the `x-xsrf-token` header, never the body. Item and picture are written under the item's `KeyedLock` key,
  which erasure takes. Admin-only
  `GET /app/feedback-picture?feedbackID=`.
- **Sign-in with a link sent by e-mail** (1.57.0, CA-537; design record
  `docs/superpowers/specs/2026-10-20-web-framework-email-link-sign-in-design.md`). A fourth method, `email-link`, for
  applications whose users are the public (VEDA Education's parents), configured under `auth.emailLink` (`lifetimeMinutes`,
  `allowedDomains` / `TI_WEB_AUTH_EMAIL_LINK_ALLOWED_DOMAINS`, `hourlyLimitPerAddress`, `hourlyLimitPerClient`,
  `hourlyLimitOverall`, `grantsAdmin`). The
  sign-in page is the application's home, `/` unless `application.home` moves it (1.63.0), because every sign-in
  failure already goes to `<home>?error=`; a page of the method's own was removed in review for working only as `/`.
  - **One route, three answers.** `POST /login/email-link` with `email` asks for a link and is answered `303` to
    `<home>?email-link=<outcome>`; with `token` and a JSON `peek: true` it answers `{ data: { email } }`, the address the
    link would sign in, without spending it (`TiWebServer#peekEmailLink` → `AuthManager#peekEmailLink`, never
    `authenticate`, so an application counting sign-in attempts does not count a page load); with `token` alone it
    spends one and signs in through `signInUser`, the completion every method now shares. A token wins over an
    address, and a token that is not one string counts as absent (a repeated form field arrives as a list).
  - **The token rides in the fragment** (`<publicUrl>/#email-link=<token>`), which no server receives, and is posted
    only when the person presses Continue: a mail scanner that opens the link spends nothing. The store holds only its
    SHA-256. The page shows the address first ("Not you?" beside Continue), against a link somebody asked for, for
    their own address, being followed into their account (login CSRF). Both forms hold their button once sent
    (`markSending`, for at most eight seconds; `pageshow` lets go, and a Continue step Back brought back after
    Continue was pressed returns to the address form): a second
    Continue posted a spent token. **The shell owns the token**: `tiApplication` takes it out of the address bar first
    thing in `init` (`_stashSignInLink`), before the first frame pushes its address, and the block takes it with
    `takeSignInLink()`. In a browser already signed in nothing takes it, and once `/me` has answered the shell notifies
    `email-link-signed-in-already`, waiting for `#ti-notifications` (`_notifyWhenShown`), since `notify` drops a
    message with no bar.
  - **The sign-in page.** `tiLoginEmailLink` (steps `ask`, `sent`, `confirm`; the address form carries no `x-cloak`, so
    it works without the script) reads `?email-link=` once like `?error=`: `sent`, `limited`, `unavailable`,
    `invalid-address`, and `expired`, which the handler answers when `authorize` refuses a token. It reads that refusal
    from `authorize` alone, because `E_SEC_INVALID_AUTH_TOKEN` is a shared code: an `augmentSession` raising it is an
    ordinary `401`. `tiLoginError` and `#ti-error` are unchanged. A request that certainly sent nothing (`isNotSent`: a
    `NOT_SENT` code, raised before the transport was asked or the provider's refusal, or any error with
    `transient: false`, such as the relay's `E_MAIL_BINDING_MISSING`) gives back its address's and the overall count
    (`#uncount`) and deletes its link; `E_RELAY_UNAVAILABLE` may follow a delivery, so it keeps both. The client's
    count is never given back.
  - **The limits** (one-hour windows, `{ count, resetAt }` values read and written back under a per-process
    `KeyedLock`, so not atomic across instances): per client by `networkOf( request.ip )` (IPv4, or the IPv6 `/64`,
    `::ffff:` mapped to IPv4); per address by `mailboxOf` (no `+tag`, Gmail without dots; only the count, never the
    recipient or the user); overall, counted last so only a request about to send uses it. Addresses are printable
    ASCII (`PRINTABLE_ASCII` before `ADDRESS`), against look-alikes on the Continue step.
  - **No `admin` by e-mail link** unless `auth.emailLink.grantsAdmin === true`: `signInUser( instance, request, user,
    method )` records `session.authMethod` for every method, and `applyAdminRoleFor` withholds the role from an
    `email-link` session before asking `withholdsAdminRole`, at sign-in and in `sessionRefreshHandler`. The user's
    `name` is the address. The peek passes a store failure to `next` as it is (a 401 would put its data in the JSON).
  - **The tab keeps the token** in `sessionStorage` (`ti-sign-in-link`) until `forgetSignInLink()`: on Continue
    (`markSending` in the `confirm` step), "Not you?" (`askAgain`), a peek answering no address, and whenever a user is
    signed in. A `hashchange` carrying `#email-link=` reloads the page, so a link opened in a tab already on `/` starts
    like one in a new tab. `test/helpers/ti-framework-sandbox.js` now gives the script `sessionStorage` and records
    `window` listeners (`windowListeners`). `applyAuthMethodVisibility` knows two forms now (`FORM_METHODS`): `<!--ti-auth-form-divider-->` ("or")
    shows only when both are enabled, and "or continue with" whenever a form and a provider are.
  - **What a deployment needs**, or the method is dropped at start with a WARNING naming it: a transport that
    delivers (`NotificationService#transportName` `log` does not), `publicUrl`, and
    `interface.notice.sign-in-link.{subject,text}` in the system language. A spent link's domain is checked again, as
    an OpenID sign-in's is when it completes. An env value naming no domain leaves the configured list: an empty list
    admits every domain. `toDomainList` keeps an entry that is only `@` (it matches nothing) for the same reason.
  - **Measured in Chromium** on a real `TiWebServer` over a local D1 state service (the test helper's in-memory store
    has no session hashes, so a browser check needs a real state service): the whole flow, two browsers, the second use
    and the hourly limit.
- **What's new and Feedback are framework features an application turns on** (1.56.0, CA-528; design record
  `docs/superpowers/specs/2026-10-19-web-framework-whats-new-feedback-design.md`). Both were built inside competence
  first (its 3.140.0 and an unmerged 3.141.0) and moved here, with competence keeping only its notes, its dashboard
  notice, who a session's person is and personal data.
  - **Opt-in.** `enableWhatsNew( options )` and `enableFeedback( options )` on `TiWebAppManager`, called from the
    application's constructor, register the fragments (`whats-new`; `send-feedback`; `feedback-inbox` with `roles: [
    "admin" ]`), the requests and the default user-menu entries. The manager keeps its own flags, so a manager that
    enabled nothing answers every one of the six requests `E_WEB_INVALID_REQUEST_URI`, whatever the singletons hold.
    `/app/config` carries `features: { whatsNew, feedback }`, which the browser's `tiWhatsNew` store reads.
  - **`resolveSubject( session )`** is the hook: `{ id, name }`, the session user's ID and name by default. Both
    features key what they keep by that ID, so an application with its own record of people overrides it and its
    personal-data export and erasure find the records by the same ID.
  - **Requests**: `GET /app/whats-new`, `GET /app/whats-new-status`, `POST /app/whats-new-seen`,
    `POST /app/send-feedback`, `GET /app/feedback-inbox`, `POST /app/feedback-status`. The screen a problem names, and
    a note's link, must be a registered fragment that is **not one of the shell's** (`home`, `application-main`,
    `login`, `not-found`), and a link also needs the fragment's roles to admit the reader.
  - **Values, never documents**, as the outbox: erasure deletes, and D1 cannot delete a document. No partition spec is
    involved, so nothing waits for the Worker.
  - **The browser.** `tiWhatsNew` (status, `markSeen`, `open`, `dismiss`, `label` with the count, `moreText`) loads only
    once `isInitialized && user && configuration.features.whatsNew`: the sign-in page initializes the shell too, and
    asking from there was a 401 in the console (CA-526). A status answered after `markSeen` is dropped, because a deep
    link to the screen asks for both at once and the late answer brought the count back. `tiScreenTrail` keeps the
    screen left for Send Feedback. The
    screens are `tiScreenWhatsNew`, `tiScreenSendFeedback` and `tiScreenFeedbackInbox`; their store factories are
    `configureStoreWhatsNew` / `configureStoreScreenTrail`, named so as not to collide with an application's own
    globals (classic scripts share one lexical scope, and a second `const` of the same name is a `SyntaxError` that
    stops the whole script).
  - **A title label may mark its emphasis** `What's *new*` (`splitTitleEmphasis`), so an application that styles its
    titles that way needs no fork of the fragments for one word.
- **The e-mail's button is one Outlook on Windows draws too** (1.54.2, CA-516).
  - **The defect.** That Outlook lays mail out with Word, which ignores a `margin` on a table and an inline element's
    `padding` and `display:inline-block`. A user's screenshot showed the button as a bare block: no padding beside the
    label, the label on the bottom edge, no gap above.
  - **The structure now** is MJML's `mj-button`:
    - the gap is padding on a cell around the button;
    - the cell carries the padding for Word in `mso-padding-alt`, which only Word reads;
    - the link keeps its own `padding` with `mso-padding-alt:0`;
    - the cell states the label's size and line height.

    Measured byte-identical in Chromium.
  - **A change to `layoutHTML` must keep it.** `notification-service.test.js` sweeps every rendered layout: no margin
    on a table, row or cell, and padding only on a cell or the body, unless Word is told to drop it.
  - **Outlook itself has never been run against it:** no session here can. A report from an Outlook user is the only
    evidence the button now draws there.
- **Sign-out is a page load** (1.54.1, CA-498). `logoutHandler` answers an htmx sign-out (the user menu's) `204` with
  `HX-Redirect: /`, as `resourceProtectionHandler` answers an htmx request whose session has ended, through the same
  `isHtmxRequest`; anything else gets `303 → /`. A 303 is followed inside htmx's request and the
  sign-in page swapped into the signed-in one, which then never ended: its store kept the signed-out user and
  `isAuthenticated: true`, and a removed component's `$watch` still fired as the sign-in page set its screen, asking
  for data with no session (a 401 in the console on every sign-out, measured in Chromium). Anything that should not
  outlive a session can rely on sign-out being a fresh page; `web-handlers.logout.test.js` pins both answers.
- **A notice can carry files** (1.55.0, CA-502): `registerNotice( kind, { …, attachments( data, language, label ) } )`
  returns `[ { filename, type, content } ]`, content as text; `render` gives them back base64-encoded with
  `disposition: "attachment"` (Cloudflare Email Service's shape) and `#compose` puts them on the message. **Built at
  send time from the outbox's data alone**, like the texts, so a retry attaches the same file: never read the clock or
  the store in `attachments`. A malformed file (more than 10, over 3 MiB together, a non-ASCII or path-bearing name, a
  type outside RFC 2045 tokens or with anything but a space or tab around a `;`, non-text or empty content) fails the notice permanently as `E_NOTICE_ATTACHMENT_INVALID`. A
  notice without files has **no `attachments` key at all**, so a message's shape is unchanged for every existing
  notice. The Worker's relay drops the files before cloudflare 0.6.0 and still sends the e-mail.
- **How often waiting e-mail goes is the deployment's** (1.54.0, CA-496; design record §11). A write's notices were
  always sent at once, and a running process retries on the dispatcher's own timer; what nothing else wakes - a retry
  due after the process slept, a capped pass - waited for a job tick, and on Cloudflare the only tick is the Worker's
  cron, which was daily. The interval bounds that wait and is not a cap: the timer and a write's notices ignore it. `sendEveryHours` in the
  `notifications` document sets the interval, every hour unless stated, and the template's cron (cloudflare 0.5.1) is
  hourly, the floor of what the document can ask for. With the `internal` 15-minute timer, waiting notices now go
  hourly by default.
- **Editable notice texts, application options and a branded HTML layout** (1.53.0, CA-490; design record §10). An
  edit lives in the `notifications` document's `texts`, keyed by label key and language, and holds **only what was
  edited**: storing every text would freeze them at the release that wrote the document, the defect competence's
  stored labels had. The validator refuses an unknown key or language, an empty text, a line break in a one-line part
  and a placeholder the notice does not offer. The dispatcher reads the edits once a pass, so an edit reaches notices
  already queued. `setLayout` colours must be `#rgb`/`#rrggbb` and the font a plain family list, because both land in a
  `style` attribute. **The HTML fetches nothing when it opens** (no image, font, stylesheet; Boris chose "Wordmark, no
  images"), and a test holds every address in it to the notice's own link.
- **E-mail notices and scheduled jobs** (1.52.0, CA-486; design record
  `docs/superpowers/specs/2026-10-14-web-framework-notifications-design.md`, §9 for what implementation settled). An
  application registers notices and events; the `notifications` configuration document holds the rules joining them,
  so which events send mail is an edit. Sending is `off` by default, and off queues nothing. The dispatcher retries a
  transient failure four times (1, 5, 15, 60 minutes) and pauses at a daily limit (until the next UTC day) or a rate
  limit (a minute) without spending an attempt; delivery is at least once. **The in-memory test store now models D1**:
  values with expiry kept apart from documents, and `deleteValue` never removes a document — use values for anything
  that must be deleted. A real server per test file: core allows one `ServiceInstance` per process
  (`Multiple ServiceInstance initializations per process are not supported`).
- **The shared components are the last section of `ti-framework.css`** (1.51.0, CA-479): tones, stacks, meter, stat,
  card rows, steps, legend, dot, tag and status-pill variants, segmented control, filter chip (`.ti-chip`), danger
  buttons, the row drawer (`.ti-drawer`), banner, `kbd`, sticky action bar, compact empty state, sidebar counter. They
  came from competence's `ti-framework-additions.css`, which was loaded right after this file, so they stay last:
  they extend `.ti-btn`, `.ti-tag`, `.ti-status-pill` and `.ti-empty-state` above them (and, from 1.64.0,
  `.ti-page-head` and `.ti-data-grid`). `test/shared-components.test.js`
  holds the order, the tokens, no repeated rule and no application's name; a scroller among them takes
  `overscroll-behavior: none` like every other (`.ti-drawer-body`, CA-354).
- **Only the newest screen lands in `#ti-content`** (1.50.1, CA-463). HTMX keeps no order between requests made by
  different elements, and an answer lands whenever it arrives. So the landing placeholder's `/app/dashboard`, still
  on its way when a screen was opened, pushed its URL over that screen. A screen that reads its URL as it starts
  then loaded the wrong thing: competence's My Scores showed the self-evaluation form. Of two sidebar entries
  clicked in a row, the slower answer won. Every HTMX request is now recorded from `htmx:beforeSend` until its
  XHR's `loadend`.
  - A request aimed at `#ti-content` aborts (`htmx:abort`) every other GET still on its way there, before it is
    sent: those aimed at it, and those made from inside it. A POST is left to finish.
  - `openScreen` does the same before it pushes its URL. Without that, HTMX queued a second `openScreen` behind the
    first, which then started under the second's URL.
  - **`openScreen` leaves for `/` only while its request is the newest aimed at `#ti-content`**
    (`newestContentRequest`). HTMX rejects the promise of a request it aborted exactly as it does one that failed, and
    gives no reason that could tell them apart, so without that check the abort itself reloaded the application
    whenever a screen was replaced on its way (measured in Chromium, found in review). The check reads the newest
    request right after `htmx.ajax` returns, which relies on HTMX sending before `ajax` returns, as 2.0.11 does: **an
    HTMX upgrade must re-measure that**, or a screen's own failure stops leaving for `/`.
  - **`waitForLoadState( "networkidle" )` cannot wait for a screen here.** It is reached once per navigation, and
    the shell never navigates after sign-in; measured, it returned in 1 ms with a 2 s fetch running. A Playwright
    tool driving the shell must count the page's requests instead.
  - Guarded by `ti-framework.newest-screen.test.js`, which drives the real script in the sandbox.
- **An application can run a session without the `admin` role its identity holds** (1.50.0, CA-433): the
  overridable `TiWebServer#withholdsAdminRole( session, request )`, `false` by default, is asked at both sign-in paths
  (on the session `augmentSession` returned) and on every request after `refreshSession`, through one private helper
  in `web-handlers.js`. It can only withhold: the allowlist stays the only grant, only a strict `true` counts, and a
  hook that throws withholds nothing. Before it, a role an application removed came straight back, because
  `applyAdminRole` runs after both hooks.
- **A configuration change records who made it by name** (1.49.0, CA-420): the handlers pass `adminName` (the
  session user's `name`, else `username`; never the body) with every edit, restore and apply-defaults, and
  `ConfigStore#saveChangeSet` stores it beside `adminID`. An entry without one keeps its old shape; a reader falls back
  to `adminID`.
- **The visitor chooses the interface language on the sign-in screen** (1.48.0, CA-410; design record
  `docs/superpowers/specs/2026-10-03-language-choice-at-sign-in-design.md`).
  - **Offered languages:** `languages` / `TI_WEB_LANGUAGES` lists them; configuring nothing changes nothing. They are
    checked against core's codes, **not against the application's labels**: a code core knows and the catalogue lacks
    is offered, and every label then reads core's not-found placeholder (measured with `de`; CA-413).
  - **The choice:** `GET /language/:code`, unprotected, keeps it in the `ti-language` cookie and switches a signed-in
    session at once.
  - **`resolveRequestLanguage( request, instance )`** is the one place a request's language is decided: session, then
    choice, then configured, then deployment. Use it rather than `session.language` for anything a visitor can see
    before sign-in.
  - **Sign-in** takes the choice first.
  - **`transformHtml`** gets `options.language` and `options.languages`, and fills `{ti-language-placeholder}` and
    `{ti-language-switch-placeholder}`.
  - **A fragment `path` may hold `{language}`** (request's language, then the deployment's, then English).
  - **Immutable fragments get one content address per language.** `#immutableAddressing` is a Map keyed by language,
    because one version over both would give both languages the same URL, and a browser would serve one for the other.
  - **The switch's labels resolve only in an application that carries them** (the framework's catalogue is never
    loaded by one), so the names fall back to a built-in table of each language's own name.
- **On a narrow screen the sidebar is a drawer** (1.47.0, CA-406). Below 900px the shell is one column and the
  sidebar slides in over the screen from `component-navigation-toggle.html`, whose placeholder the topbar carries
  first. **An application with its own topbar must add that placeholder**, and until it does it keeps the old column:
  every drawer rule is guarded by `.ti-application:has(.ti-navigation-toggle)`, so a page without the button never
  hides its navigation. The open state is `ti-navigation-open` on `<html>` (the store's `navigationOpen`), so it does
  not depend on the frame's bindings. While it is open, `#ti-content-wrapper` (topbar and screen) is `inert`, not
  just `#ti-content`: with the screen alone inert, Tab reached the menu button under the drawer. Closing with the
  focus inside the drawer moves it to the menu button, except when the window has widened past the breakpoint.
  Requests into `#ti-content` and `openScreen` close it, and `collapsed` reads false while `navigationDrawer` is
  true. In that layout the topbar hides `.ti-topbar-sub` and lets the title take an
  ellipsis, so a screen's own topbar action is never pushed off a phone. The 900px lives in the `@media` block and in `NAVIGATION_DRAWER_QUERY`; a
  test holds them together, so move both.
- **Alpine's `x-show` reveals on the next animation frame, not in `$nextTick`** — measure an element it shows only
  after that. The sidebar flyout placed its panel in `$nextTick` and measured 0x0, so the user menu (sign-out
  included) opened below the window on every desktop: 112px of 124px off a 1280x844 page (1.47.0, CA-408). It now
  re-places on a `ResizeObserver`, attached a tick after `init`, because `init` runs before Alpine has walked into
  the component and its refs exist. Without one it re-places in a `requestAnimationFrame` asked for in `open`'s
  tick, which runs after `x-show`'s own (it reveals in a frame when the page is visible, else in a `setTimeout`).
- **The bundled htmx and Alpine are the declared versions again** (1.46.1, CA-402). They ship as committed files
  in `bin/static/scripts/lib/`, regenerated by the postinstall on every install, and the publish job packs them as
  committed, with **no install**. A pin moved without an install, from an editor on GitHub or a bot's pull request,
  leaves the old copy in place. That is how 1.39.0 to 1.46.0 shipped htmx 2.0.10 and Alpine 3.17.3 while declaring
  `^2.0.11` and `^3.17.4`, unseen, because CI's own install rewrites the files before any test runs. Now:
  - both dependencies are **pinned exactly**;
  - CI and the publish workflow's test job run `git diff --quiet` on the folder after their install;
  - `test/bundled-libraries.test.js` checks the pins, the stated versions and the bytes.

  **To move a library, change the pin, run `npm install`, and commit the folder with it.**
- **The sign-in card has a heading slot, and the Microsoft button Microsoft's mark** (1.46.0, CA-387). The login
  screen's two slots both sat outside the card, so an application could not title it. The third,
  `fragments/components/component-login-card-head.html`, ships empty, and its placeholder is the card's **first child**,
  before the error box and the controls. The `login` descriptor now declares
  `[ "component-login-brand", "component-login-card-head", "component-login-extra" ]`. The `openid-azure` button
  carries Microsoft's four-square logo and reads "Sign in with Microsoft", where it had the old Azure "A". The method
  and the label key, `interface.default.login.sign-in-azure`, are unchanged. `test/login-card-head-slot.test.js` pins
  the placeholder's place in the card.
- **The shell does not bounce at the end of a scroll** (1.45.1, CA-354). Edge on Windows draws an elastic overscroll;
  Chrome on Windows has none, so the same screen bounced in one and stood still in the other. `overscroll-behavior:
  none` is on the document (`html` and `body`) and on every scroller the shell declares: `.ti-page-scrollable`,
  `.ti-content.pane`, `.ti-sidebar` (which had `contain`, ending the hand-over to the document but not its own bounce)
  and `.ti-modal-body`. **A new shell scroller must declare it too**: `ti-framework.overscroll` sweeps the stylesheet
  and fails on one that does not. A scroller an application nests inside a page keeps the default and hands its
  overscroll to the page, which drops it. **It also turns off Android's pull-to-refresh**, the same effect on the
  document, so a pull at the top no longer reloads the application. Chromium on Linux has no elastic overscroll, so Edge
  itself is the check.
- **An application can add sources to the Content-Security-Policy** (1.45.0, CA-352). `cspHeaderHandler`'s
  directive set was fixed and declares no `frame-src`, so a frame from any other origin fell to `default-src 'self'`
  and was refused, and that is all a Cloudflare Turnstile widget is. `contentSecurityPolicy.additionalSources` in
  `web-server.json` (shipped empty) names hosts per directive, for `frameSrc`, `connectSrc`, `imgSrc`, `mediaSrc` and
  `fontSrc` only. **Naming an `https://` host is all it can do**: `resolveCspAdditions` drops a keyword, `*`, a
  scheme source, an `http://` host and anything carrying whitespace, a quote, `;` or `,`, and refuses every other
  directive, each logged at ERROR. `script-src` is refused on purpose: under `strict-dynamic` a browser ignores a host
  there, so it would read as permission and grant none (a third-party script loads by carrying the nonce, which is
  how web-content's Turnstile script gets in). A directive the base set lacks starts from `'self'`, what
  `default-src` gave it; Helmet's defaults declare neither `frame-src` nor `media-src`, so nothing is taken away. The
  section is read once, when `onStart` builds the handler.
- **The shell shows that it is working** (1.44.0, CA-345). `tiApplication.busy` counts every `sendRequest` call and
  every HTMX request from send to settle, turns on once one has waited 400 ms and off when the last settles, and is
  mirrored as `ti-busy` on `<html>`. That class sets the `progress` cursor on **every** element (`!important`, since
  the element under the pointer is the button just clicked) and shows `component-busy-indicator.html`: a
  `.ti-icon.hourglass` that fades in and turns over (still under reduced motion), plus a `role="status"` region whose
  line is written only while busy, because a live region announces added text. An HTMX request ends on its **XHR's
  `loadend`**, never `htmx:afterRequest`: the latter goes to the requesting element, re-dispatched to the nearest
  ancestor still in the document, and to no one when none is left. **A consumer with its own topbar must place
  `<ti-component-busy-indicator-placeholder>` itself** (competence: first in `.ti-topbar-actions`), and must never
  write that tag in an HTML comment ahead of it — `#replacePlaceholderElement` is an `indexOf`, comments included.
  `.ti-sr-only` is now a framework utility too. Guarded by `ti-framework.busy-indicator.test.js`; the sandbox helper
  supplies the host's timers and a `classList` on `<html>`, and returns `documentListeners`.
- **`tiToolbox.formatDate` writes in the page's language** (1.43.1, CA-333): the locale is `<html lang>`, the month a
  word ("1 Jul 2026" in `en-GB`, "1.07.2026 г." in `bg`). It used to call `toLocaleDateString()` with no locale, so a
  Bulgarian interface in an en-US browser wrote "7/1/2026". **So an application's `<html lang>` now decides how every
  date on its screens reads** — declare the most specific tag that is true (`en-GB`, not `en`, for day-first English).
  A page with no `lang` keeps the browser's locale; a malformed tag falls back to the old call instead of throwing.
  Guarded by `ti-framework.format-date.test.js`.
- **Two opt-ins a theme or page can use to brand the shell** (1.43.0, CA-326):
  - **Avatar tones.** `tiToolbox.generateAvatarStyle` returns `var( --avatar-tone-<n>, <the old gradient> )`, with
    `n = djb2( seed + "A" ) % 7 + 1`. A theme that defines `--avatar-tone-1` to `--avatar-tone-7` gets one of its
    own tones per person; a theme that defines none keeps the three-hue gradient. Define **all seven or none**: a
    missing tone falls back to the gradient for exactly the people hashed to it. The count is `AVATAR_TONE_COUNT`, and
    it is prime on purpose: djb2 multiplies by 33, which is 1 mod 8, so 8 would follow only the sum of the characters.
    The initials are the framework's `.ti-avatar { color: #FFF }`; an application wanting a theme ink overrides that
    rule.
  - **The application's name in the tab.** The topbar titles the tab "Screen · Name" when the page declares
    `<meta name="application-name" content="Name">`, read once at the topbar's `init`, and names it once when the
    screen's own title already does ("About Name"). Without the meta the tab shows the bare screen name, because the
    topbar replaces `document.title` on every navigation and an application's `<title>` never shows.
  - Guarded by `ti-framework.avatar-style.test.js` and `ti-framework.document-title.test.js`, which drive the real
    script in `helpers/ti-framework-sandbox.js`.
- **An OpenID sign-in that fails after the callback's checks logs a WARNING** (1.42.5, CA-315). The callback passes
  every failure of `authorize()` or the session write on as a `401`, so the error handler kept it at DEBUG: a
  production Worker with the wrong Google client secret sent every sign-in to `?error=1000` and logged nothing a
  production level shows. The module-private `logUncompletedSignIn` now names the provider's `error` and
  `error_description` (with a pointer to the client ID and secret for `invalid_client`), or the error's own account
  (`details`, else its message; capped at 300, not the 100 an external value gets), under the exception's reference. **`?error=1000` after a correct redirect back therefore means the code exchange
  or the session write failed, and the WARNING says which.** Security-family refusals are not repeated: they log
  where they are decided.
- **`applyDefaults` refuses a document registered `driftTracked: false`** (1.42.4, CA-207, reason
  `not-drift-tracked`). Its file default is a sample standing in for the deployment's own data, so applying it is
  never a reconciliation: competence's drift panel preselected such a document while hiding it, and the apply replaced
  an operator's organization tree with the sample. The flag was a display hint until then; it is now a rule the
  endpoint enforces.
- **An HTMX error's notification is ASCII-only JSON** (1.42.3, CA-295). `defaultErrorHandler` sends it in the
  `HX-Trigger` header, Node refuses a header value above U+00FF, and on a Bulgarian session the error handler itself
  threw: Express answered with a bare 500 and the user saw nothing. The module-private `toHeaderJSON` writes every
  character outside printable ASCII as `\uXXXX`, which htmx's `JSON.parse` reads back unchanged. **Any header built
  from localized text needs the same treatment.**
- **The config store's lock and write-settling are core's `tools.KeyedLock` and `tools.whenAllSettled`** (1.42.2,
  core `>=1.19.0`), where they were private copies. No behaviour changed.
- **A server error keeps its `details` label** (1.42.1, CA-287). 1.42.0 withheld a 5xx's whole `data`, and with it
  the label an application raises for the user, so competence's store-outage 503 read core's generic message for
  1004. Only a `details` that names a label with text in the session's language comes back; raw text never does.
- **Go-live fixes for competence** (1.42.0; design record `docs/superpowers/specs/2026-09-28-framework-go-live-fixes-design.md`;
  needs core 1.18.0, declared `>=1.18.0`). Five items from competence's pre-launch review, each reproduced first:
  per-provider **allowed domains** (CA-197 — a consumer Google account registered on an organization's address was
  admitted as that employee); a session starts in the **deployment's language** (CA-198 — the shipped `"language":
  "en"` turned a Bulgarian deployment English at sign-in); the **start-up gate** (CA-187 — the request that woke a
  sleeping container reached `verifySession` before the application had built its state, and was signed out);
  **failed requests** logged at ERROR and sent without internals (CA-215 — a malformed JSON body came back as a 500
  with the stack and the echoed body); **concurrent config saves** serialized (CA-192). See the rows above.
- **A screen that never changes is asked for once per release, and every response can say where its time went**
  (1.41.0, CA-183; design record `docs/superpowers/specs/2026-09-26-web-framework-screen-latency-design.md`). On
  competence's Cloudflare deployment a revisited guide chapter took 583-818 ms for a `304` that cost 4-7 ms in the
  process: revalidation saves bytes, not the round trip. `immutable: true` on a fragment content-addresses every
  reference to it and answers the current address `private, max-age=31536000, immutable`, so a revisit makes **no
  request**. The promise is checked per response, not trusted: see the `web-app-manager.js` row. `serverTiming` /
  `TI_WEB_SERVER_TIMING` (off by default) adds `Server-Timing: app;dur=…;desc=…, session;dur=…` to every response.
  **An immutable fragment must never carry anything about its viewer**, because the browser, not the session, keeps it.
- **The login screen has a brand slot, and every string on it is labelled** (1.40.0, CA-179). The brand block — the
  "T" mark, "Welcome back", "Sign in to continue" — was written inline in `frame-login.html`, above the card, where
  no application could reach it; the 1.36.0 extension slot renders *below* the card. It is now
  `fragments/components/component-login-brand.html`, declared on the `login` descriptor
  (`components: [ "component-login-brand", "component-login-extra" ]`, and the card's heading since 1.46.0) and resolved by the same reverse-order search,
  so an application's copy **replaces** the default rather than stacking beside it. Unlike the extension slot the
  default is not empty. The placeholder sits before the card in the DOM because DOM order is what a screen reader
  announces. The greeting, its prompt, both input placeholders, "or continue with" and the no-method message were
  literal English in a Bulgarian deployment; they are `interface.default.login.{welcome, sign-in-prompt,
  username-placeholder, password-placeholder, or-continue-with, no-sign-in-method}` now, each keeping its English as
  the element's own text (placeholders through `x-text-label:placeholder`). **An application loads its own catalogue,
  not this one** — `TI_LOCALIZATION_LABELS_PATH` is normally its file alone — so a key it wants translated goes in its
  own catalogue. An application that forked the whole `frame-login.html` keeps its copy untouched: a placeholder that
  is absent is simply not spliced. README → *The login screen* lists both slots and every key. The same release
  moved the auth-method gating to the top of `transformHtml`, so a login screen with OpenID alone no longer mints a
  CSRF token (see the CA-166 entry below).
- **The browser is sent less, and nothing twice** (1.39.0, CA-174; design record
  `docs/superpowers/specs/2026-09-25-web-framework-delivery-design.md`). Measured on a real competence server before
  it: nothing was compressed, every refresh cost 484 KB (the whole label catalogue rode on `/app/config`, `no-store`),
  every screen switch re-sent its fragment, and every stylesheet and script read and re-wrote the session. After it:
  first visit 1,482 → 351 KB, **a refresh 484 → 16 KB**, a sign-in boot 488 → 19 KB, and store operations per refresh
  37 → 11. The pieces:
  - **Labels are a content-addressed bundle.** `/app/config` carries `labelsBundle: { hash, url }`, **not `labels`**;
    `GET /app/labels/<hash>` (unprotected) answers a held hash `public, max-age=31536000, immutable` and any other hash
    with the current catalogue `no-store`. The client fetches it with the browser's **default** cache mode — never
    through `sendRequest`, whose `cache: "no-store"` would download it on every page load — and assigns the tree to
    `configuration.labels`, so `getLabel` and `x-text-label` are unchanged; a payload that still carries `labels` is
    used as-is. `getClientLabels( language )` is the seam to leave out what the browser never reads.
  - **Compression** (the `compression` package, brotli at quality 4 — stated, not "improved": 11 costs tens of ms per
    400 KB on the fly). A view that embeds a CSRF token sets `response.locals.tiNoCompress` and is never compressed
    (BREACH).
  - **HTMX fragments revalidate** (`private, no-cache`, ETag, `Vary: HX-Request`); full pages and token-bearing views
    stay `no-store`. A test must revalidate with `node:http`, not `fetch`: the Fetch standard adds
    `Cache-Control: no-cache` to any request carrying `If-None-Match`, and Express rightly answers that in full.
  - **`/static` and `/.well-known` are served before the session middleware**; every `/static` reference in a served
    fragment carries `?v=<content hash>`, and only a request whose `v` matches the file's current hash is `immutable`
    — the 1.19.0 rule (never `immutable` on a URL that is not content-addressed) holds by construction.
  - The favicon is 7 KB (it was a single 256 px PNG, 75 KB); `/me` is `no-store`.
  - **Not done, on purpose:** per-screen label slices (≤ 15–18 KB once per release, against a declared prefix list
    per fragment), minification, an HTMX history cache (snapshots of screens with personal data in `localStorage`).
- **A CSRF token is minted on demand, never merely because a page was viewed** (1.38.0, CA-166). `csrfInitHandler`
  used to write a token into every session that lacked one, on every GET; that write is what makes express-session
  save a brand-new session and cookie it (`saveUninitialized: false` holds only while nothing writes), so every
  response to a first-time visitor — stylesheets included — carried `connect.sid` + `ti-xsrf-token` and nothing was
  shareable by a CDN. Now: eagerly only for a session that already exists (anything besides its `cookie`, measured on
  express-session 1.19); `request.csrfToken()` for a page that renders one; `GET /csrf-token` (unprotected, `no-store`, 204) for a script
  about to submit. **`request.session.csrfToken` is no longer guaranteed on an anonymous request** — render
  `request.csrfToken()` instead. `webAppHandler` passes the mint to `transformHtml` as a **function**, which is called
  only where the HTML has a `{ti-csrf-placeholder}` — so the sign-in view mints and `/not-found` (every unknown URL
  lands there) does not; a string token still works. **The sign-in view mints only while its local form survives the
  auth-method gating** (1.40.0, CA-180): `transformHtml` gates first, because the local form holds the view's only
  placeholder. Filled before the gating, an OpenID-only deployment minted, and so stored a session and set two
  cookies, on every anonymous visit to its login screen. A `ti-xsrf-token` cookie with no session behind it (signed out,
  expired) is **cleared** on the next GET/HEAD: nothing re-mints on a page view any more, and the account menu, which
  trusts the cookie, was refused with 403 after sign-out until this. Protection of state-changing requests is
  unchanged. `test/web-handlers.csrf-on-demand.test.js` pins all of it.
- **Chart ink is sized in pixels; only the geometry scales with the card** (1.37.0, CA-161). Every chart used to draw
  its text, stroke widths and bars inside a viewBox scaled to the card, so a 720px card drew 26px labels over 58px
  bars beside a 12px HTML legend, and a 280px card drew diverging labels at 5.6px. The mechanism, the fallback that
  keeps an unmeasured chart identical to 1.36, and the stylesheet table that guards it are under *Charting
  primitives* below. The same release fixed `renderHeatmap` ignoring `options.width`: it had hard-coded a 100-unit
  viewBox. It also added `spec.a11yHeaders`.
- **The login screen has an application-extension slot, and the application-specific test-user panel is gone**
  (1.36.0, BREAKING). `frame-login.html` shipped a "Test user" pill panel whose profile list was a literal array of
  **competence's** employee IDs and role codes, with its behaviour and the `ti-test-user` cookie in
  `ti-framework.js` and its styling in `ti-framework.css` — one application's data in the framework package, on
  every deployment's login screen, marked TEMPORARY in two files since it was written.
  <br/>
  **Nothing could remove it, which is why nothing did.** The login screen is rendered *before* sign-in, so no
  application fragment is in play and a consumer had no way to put anything on that page; taking the panel out
  would have taken the capability with it. It also rendered unconditionally — the flag competence gates the cookie
  with is a server-side environment variable that never reaches the client, and `applyAuthMethodVisibility` strips
  only the auth-method, divider, social and "none" markers, so no path removed the panel. A production login page
  showed an identity picker that looked functional.
  <br/>
  The `login` fragment now declares `components: [ "component-login-extra" ]`, the fragment carries a
  `<ti-component-login-extra-placeholder>`, and the framework ships that component **empty**. A consumer supplies
  its own `fragments/components/component-login-extra.html` and `#locateStaticFile`'s reverse-order search
  resolves it over the empty default — the same mechanism that already lets competence override
  `frame-dashboard.html` and `index.html`. **No new API**, and the framework keeps owning the login page.
  <br/>
  Rejected: letting the consumer override `frame-login.html` wholesale (works today and needs no release, but forks
  the auth-method blocks, the provider SVGs and the error element into every consumer, to drift silently from fixes
  here), and a new `TiWebAppManager` hook returning login-extra HTML (more API surface, same result). Two things
  worth knowing if you touch this: the fragment's **root element** still bound `x-data="tiLoginTestUserPanel"` after
  the panel markup came out and would have thrown on every render — the test caught it — and `#locateStaticFile`
  **memoizes by relative path**, so a consumer's component is resolved once per process and
  `TI_WEB_APP_STATIC_CACHE_DISABLED=true` is what makes it re-read.
- **The sidebar scrolls instead of clipping everything past the fold** (1.35.4). `.ti-sidebar` is a `height: 100vh`
  flex column that was declaring `overflow: hidden`, and a consuming application appends its own sections as direct
  children — so once those exceeded the viewport the excess was cut off with no way to reach it. Measured in
  Chromium with competence's 21 entries at 1440x800: 1094px of content in an 800px box, and a mouse wheel over the
  sidebar moved it **0px**. Under the fold was `.ti-sidebar-foot` — the theme toggle and the user menu, and the
  user menu is where **sign-out** lives — so on a laptop those were simply unreachable. The column never
  compressed, it was cut, which is why the footer's bottom edge sat at 1082px whether the viewport was 640px or
  1080px.
  <br/>
  It survived because a 1080px monitor shows nearly everything: the footer misses by 2px and the only visible
  breakage is the last section label. That label is the one child that genuinely squashed —
  `.ti-sidebar-section-label` declares no `min-height`, alone among the children, so it absorbed the whole
  column's shrink and clipped its own text (25px → 14px). A report of "the buttons get squashed" is describing
  the only symptom a big screen has.
  <br/>
  `.ti-sidebar` is now the scroll container, with `.ti-sidebar-brand` and `.ti-sidebar-foot` pinned by
  `position: sticky` and `flex-shrink: 0` on every child. **The scroll container is the sidebar itself rather
  than a new inner wrapper on purpose** — a wrapper is a markup change, and every consumer that overrides
  `component-sidebar.html` (competence does) would keep the broken layout until it adopted the new element.
  Three consequences worth knowing before touching this: the vertical padding had to move from `.ti-sidebar`
  onto the pinned rows, or the list scrolls visibly through the gap above the brand and below the footer; the
  pinned rows composite `--sidebar-bg` over `--bg-app` because `--sidebar-bg` is **translucent** in the glass
  theme and the list would otherwise show through them; and `.ti-sidebar-collapse-btn` had to become `sticky`
  rather than `absolute`, because an absolutely positioned child of a scroll container scrolls away with the
  content. The `position: fixed` user flyout is *not* clipped by the scroll container — `backdrop-filter` in the
  glass theme targets the legacy `.sidebar`, not `.ti-sidebar`, so nothing creates a containing block for it.
  <br/>
  **The entry before the footer keeps the entries' 2px gap above its border** (1.56.1, CA-530):
  `.ti-sidebar > :has(+ .ti-sidebar-foot) { margin-bottom: 2px }`, the same as `.ti-sidebar-nav`'s `gap`. With
  `margin-top: auto` alone, a list long enough to scroll ended flush against the footer's border, since the auto
  margin is 0 once there is no free space (0px measured at 1440x800, 1280x720 and in the 390px drawer). The sibling
  is the application's, so it is found by what follows it; a test holds the margin to the nav's gap.
- 1.35.2 and 1.35.3 are a `package.json` structure update and a build re-trigger; neither changes behaviour.
- **`upgrade-insecure-requests` follows the visitor's scheme, not the deployment's** (1.35.1). The directive was
  never declared in `cspHeaderHandler`'s own `directives` object — it arrived with Helmet's `useDefaults` and went
  out on every response, telling the browser to rewrite this origin's `http://` URLs to `https://` on a
  `TI_WEB_USE_TLS=false` deployment with no TLS listener to answer them. **What it broke was sign-out, and only
  sign-out**, which is why it survived: Chrome exempts a potentially-trustworthy host such as `localhost` when it
  issues the *first* request, so every ordinary XHR works — but it applies the upgrade when resolving a
  **redirect**, and `logoutHandler` is the one response in the framework that redirects (to htmx only until 1.54.1, which answers it with `HX-Redirect`). The `POST` succeeded, its
  `303` to `/` was followed to `https://`, and the handshake failed `net::ERR_SSL_PROTOCOL_ERROR`, surfacing
  through htmx as `htmx:sendError` — which names neither the scheme nor the directive that chose it. The decision
  is per **request**, so a TLS-terminating proxy in front of an HTTP server still gets the directive and Cloud
  Run / IAP is unchanged. `isSecureRequest` leads with `request.secure` (already proxy-aware: `trust proxy` is set
  unconditionally, so Express resolves `X-Forwarded-Proto` and takes the first hop of a chain) and reads the
  forwarded header only as a **second opinion**, never an override, for the one case Express gets wrong — it
  compares the scheme **case-sensitively**, so a proxy sending `HTTPS` reports as insecure. That clause looks
  redundant beside `request.secure` and is not; the measured matrix is recorded in
  `test/web-handlers.csp-upgrade-insecure.test.js` so it does not get simplified away.
- **An OpenID identity is resolved from the ID token claims *and* `userinfo`, not `userinfo` alone** (1.35.0,
  BREAKING) — the pure `AuthManager.resolveOpenIDIdentity( userInfo, claims )`. The ID token was fetched, read for
  the `sub` that `fetchUserInfo` is verified against, and then discarded. That works for Google and **fails for
  the Microsoft identity platform**, whose `userinfo` returns `sub`, `name`, `family_name`, `given_name`,
  `picture` and — only when the optional claim is configured — an `email` from the directory's `mail` attribute.
  **It never returns `preferred_username`: on Entra that claim is in the ID token, and it holds the UPN.** So the
  one identifier an Entra deployment is configured around — the address an operator knows, lists in
  `TI_WEB_AUTH_ADMINS` and writes into an application record — never reached the session, `isAdminIdentity` had
  nothing to match, and the consumer reported the refusal as a missing application record. On a fresh deployment,
  where the admin exception is the only way in, that is a **lock-out**, which is how it was found.
  <br/>
  Username precedence: `userinfo.preferred_username`, `claims.preferred_username`, `userinfo.upn`, `claims.upn`,
  then e-mail, then name, then `sub:<sub>`. **Two rules, and the claim rule outranks the source rule** — `userinfo`
  wins *within* a claim because it is the fresher response, but "fresher" earns nothing between two stable
  identifiers, so it does not promote the Microsoft `upn` extension over the standard `preferred_username`. Only
  non-empty trimmed strings count, so a provider cannot smuggle `""`, `"   "`, `42` or an object onto a session.
  The **UPN is deliberately not accepted as an `email`**: it is a sign-in name, not a mailbox, and `email` is what
  a consumer resolves its own directory by. **BREAKING for a deployment whose `auth.admins` lists an Azure display
  name** — that stops matching and should become the UPN or the e-mail.
  <br/>
  The same release reads `email_verified` from both sources (1.30.0's rule is otherwise intact: only an explicit
  `false` refuses), and logs **provenance, not values**, once per sign-in at `DEBUG` — `claims.preferred_username`,
  `userinfo.email`, … The identity strings are never logged, because `auditing.logMinLevel` ships at 0 with
  console logging on, so a DEBUG line carrying them would write every signed-in person's identifiers to a default
  deployment's console. An operator already knows their own address; what they need is which claim their provider
  supplies, and a `sources` map on the returned identity is what answers it.
- **The login error box can no longer render empty, and `?error=` is cleared from the address bar** (1.34.0). The
  message had been unreadable since it was added (CA-95): `x-text-label` resolves the key out of **this package's**
  `web-server-labels.json`, and a consuming application configures exactly one labels path — its own — so it never
  resolved there, the directive fell back to the element's own text, and the element was empty. A red alert box
  with nothing in it. Fallback text now lives on the element; an application wanting it localized adds the key to
  its own catalogue, the same arrangement Profile and About already use. `tiToolbox.clearUrlParam( name )`
  (`history.replaceState`, so no history entry the visitor never navigated to) drops the parameter once shown — it
  is a one-time message, not state. The parameter itself stays, because a top-level navigation (an OAuth callback,
  a non-HTMX form post) can only be answered with a redirect, and a redirect carries no payload.
- **A failed OIDC callback is refused through the normal error path** (1.33.0, BREAKING). It used to answer
  `response.status( 400 ).end()` — a bare status with an empty body, no log line, and the three distinct reasons a
  callback fails collapsed into one blank page. A refusal now carries an explicit `401`, so it presents like every
  other sign-in failure: an HTML `GET` lands back on the login page with `?error=<code>`. The three reasons are
  distinguished **in the log, not the response** (the visitor has no use for the difference and an attacker
  probing the endpoint should not be handed it): `E_WEB_INVALID_REQUEST_QUERY` when the provider returned no code,
  naming the provider's own `error`; **`E_SEC_INVALID_EXPIRED_SESSION` when the session carries no OAuth state,
  naming the host the callback arrived on** — a session cookie is host-scoped, so a sign-in begun on one hostname
  and called back on another arrives with no cookie, which is what a service reachable under two names produces;
  and `E_SEC_UNAUTHORIZED_ACCESS` on a state mismatch. **Nothing secret is logged** — never the code, the state
  values, the verifier or the nonce, and a test pins that. The same release stopped `oidc.state && state !== oidc.state`
  skipping the comparison when the expected state is absent: an unverifiable callback is refused instead. A failure
  **after** the three checks — the code exchange, the session write — got its WARNING only in 1.42.5 (CA-315).
- **Session lifetime, and the two defects that threw a signed-in user out ten minutes after sign-in** (1.27.0).
  `cookies.maxAge` was `604800` — seven days expressed in **seconds**, written into a field express-session reads as
  **milliseconds**, so every session lasted 604.8 seconds. It is now `28800000` (eight hours, in the unit the field
  takes). And `rolling: true` is on, so the window slides with use: express-session re-sends the cookie only when
  the session is new, when `rolling` is set, or when the session data itself changed — and nothing changes it after
  sign-in, so the limit was absolute from sign-in rather than an idle timeout. The store side was never the
  problem; `SessionStore.touch` slid the Redis TTL correctly throughout, which is exactly why the fault was
  invisible from the server. **`TI_WEB_SESSION_IDLE_TIMEOUT`** overrides the window in whole **minutes** — the unit
  is in the name because that is the confusion this fixed. Note for a consumer choosing a value: a rolling window
  is refreshed by requests, and a browser filling in a form makes none.
- **`bin/healthcheck.js`** (1.28.0) — the container liveness probe for any `TiWebServer` application. Point a
  Dockerfile `HEALTHCHECK` at `node /app/node_modules/@ti-engine/web-framework/bin/healthcheck.js`. It belongs here
  because every input it reads is the framework's (`TI_WEB_USE_TLS`, `TI_WEB_PORT`, `TI_WEB_TLS_CERT_PATH`, and
  `/health` itself). The framework had always provided the endpoint and never anything to call it, which left every
  consumer writing an inline `node -e` — and the obvious inline version hardcodes `http://`, so it reports a
  TLS-enabled container unhealthy forever and Docker restarts a server that is answering correctly. With TLS on the
  certificate is verified rather than skipped; without a configured certificate it falls back to proving the port
  accepts connections, which is weaker but neither disables verification nor restarts a healthy container.
- **Roles are re-derivable per request** (1.29.0). `refreshSession( session, request )` is the per-request
  companion to `augmentSession`, called by the `sessionRefreshHandler` middleware. Roles derived once at sign-in
  are roles that cannot be taken away: `augmentSession` runs inside `regenerateAndSaveSession` and nothing re-ran
  it, so an authority the application withdrew stayed live in every session already holding it — and since
  1.26.0's `rolling` cookie an active user's session need never expire. The default hook is a no-op. The middleware
  mounts **after** the static handlers and **before** the application routes. Unlike `augmentSession`, **throwing
  does not refuse anything** — there is no sign-in to refuse — so a failing hook is logged, the session's
  application roles are dropped, and the request proceeds with the `admin` role alone: fail closed on authority
  without one failed lookup taking the application down. Since 1.63.0 (CA-585) the hook may return a promise and the
  request waits for it, so roles can come from a store on every request; a rejection fails closed like a throw.
- **`applyAdminRole` reconciles in both directions** (1.32.0, BREAKING). It only ever *added* the `admin` role, and
  it is the only place the role is granted, so it was also the only place it could be taken away: an identity
  removed from `auth.admins` kept `admin` for the life of its session, reaching `/admin/config/*` and every
  admin-gated screen. Now that 1.29.0 re-applies the role on every request, removal takes effect on the next one.
  An empty or absent allowlist now means **nobody** is an administrator rather than that everybody keeps what they
  had.
- **An OIDC sign-in whose e-mail the provider itself reports as unverified is refused** (1.30.0, BREAKING), exposed
  as the pure `AuthManager.isEmailReportedUnverified( userInfo )`. A consumer maps the authenticated identity to an
  application principal by e-mail, so an address the provider has not verified is an unauthenticated claim to be
  someone — and nothing checked it. **Only an explicit `email_verified: false` is a rejection.** An absent claim is
  not: Google emits the claim, the Microsoft identity platform does not emit it at all, so treating "absent" as
  "unverified" would refuse every sign-in on an Azure-default deployment.
- **`verifySession` refusals now destroy the session** (1.31.0), instead of only redirecting it. The hook had been
  a seam with a `TODO` and no consumer; the default returns true for any session carrying a user, so the "carries a
  user but fails verification" branch was unreachable. An application that overrides it needs the refusal to
  stick — leaving the session alive means re-deciding the same verdict on every request while the shell, which
  reads `auth.isAuthenticated`, goes on believing the visitor is signed in. The refusal shape is unchanged
  (`HX-Redirect` for HTMX, `303` to `/` for HTML, `401` otherwise) and is served even if the destroy itself fails.
  **Nothing changes for a consumer using the default.**
- **`ConfigService.listSchemaViolations()`** (1.26.0) reports stored documents that no longer satisfy their
  registered schema, and `ConfigRegistry.validateSchema( configKey, value )` exposes the schema half of validation
  on its own. Nothing validated a stored value on the way *out* before this: the store hands back whatever it holds
  and a consumer freezes it into its config exports, so a release that tightens a schema leaves any deployment
  seeded before the change serving a document that can no longer be saved — surfacing much later as an admin edit
  rejected for a key the admin never touched, in a screen unrelated to the change. Schema-only and read-only by
  design: reconciling a stale document is the drift panel's job, under audit.

**Earlier, and still worth knowing (1.20.0 → 1.25.1):**
- **Configuration drift** (1.24.0, `#config-drift`) — a pure structural diff between a document's registered **file
  default** and its **stored** value, exposed through `getDrift` / `listDrift` and an audited apply that routes
  through the normal change-set machinery (so it is versioned, appears in the change feed, and can be restored). It
  exists because the store seeds a file default **only on first write**: before this, a config change shipped in a
  release could never reach an already-seeded deployment, and restore could not help because the oldest version *is*
  the stale one. Arrays of primitives are **set-diffed** (`+27 codes`, not "changed"); arrays of objects compare
  atomically. 1.25.0 adds a `driftTracked` flag so a document can opt out via `metadata.driftTracked: false`, and
  since 1.42.4 `applyDefaults` refuses such a document outright.
- **Real local authentication** (1.23.0). It had never been implemented — the constructor overwrote whatever was
  configured with `admin`/`admin` behind a "for testing purposes only" TODO, and compared with plain `===`.
- **`augmentSession` may refuse a sign-in**, fail-closed, and sign-in failures present identically across every auth
  method (1.22.0) — a prerequisite for local auth not leaking which half of a credential was wrong.
- **Profile and About screens** (1.21.0) — provided to every consumer; Profile had been a two-line placeholder
  fragment since the shell was written.
- TypeScript declarations ship (1.20.0/1.20.1), same gate as core.
- **`getLabel` and literal dots** (1.25.1): it split a key on every dot and descended one object level per segment,
  so a group storing flat dotted keys (because the key *is* a dotted string) never resolved. Relevant to any label
  group keyed by competency code or config path.
- Relicensed **Apache-2.0** (1.24.1).

**Config-management subsystem** (the reusable machinery; its first consumer was competence, now a separate repository):
- An app subclass calls `TiWebAppManager.registerConfigDocument(key, {...})` (schema, semantic validators, file default, editor metadata) and `registerConfigEditor(name, editor)` (composite/entity editors) during init.
- The store seeds from file defaults, serves the live value, versions every change, validates (ajv + semantic) on save, supports validated restore, audit, and export-to-git bundle.
- `config-management.instance.onConfigChanged(...)` lets consumers hot-reload their in-memory config when an admin edit lands.
- A semantic validator's `applyEdits` context gets `getConfig` (**pending** value — so it can check a sibling document's post-edit state) and, since 1.17.1, `getStoredConfig( key )` (**committed** value). Use `getStoredConfig` when a validator must compare its *own* document against its previous state: a document is always part of its own edit batch, so `getConfig` on itself just returns the incoming value (this silently defeated the competence `research-consent` version-bump guard).
- Admin gating: an identity must appear in `auth.admins` in `web-server.json` — or in `TI_WEB_AUTH_ADMINS` (1.18.0), which **replaces** it and is how a container names an admin; gating is `hasRole('admin')`. Default is `[]` (no admins) — set one to reach the admin UI.

**Role-based screen gate (1.13.0)**: `authorization.isAccessAllowed(requiredRoles, userRoles)` is a pure, unit-tested access decision (empty/absent `requiredRoles` = public; otherwise ≥1 role overlap; **no implicit hierarchy**, so an `admin` gate is never satisfied by a numeric role). The default `TiWebAppManager.verifyAccess` uses it to enforce a fragment's declared `roles` (set on `addFragment`) — a role-restricted screen becomes unreachable by direct URL, not merely hidden — while role-less fragments stay public (backward compatible). `tiApplication.setScreenTitle(title)` adds a per-screen topbar/document-title override (cleared on navigation) so, e.g., a manager viewing another user's scores isn't shown "My …".

**Container & deployment surface (1.14.0–1.16.0 + 1.18.x, CA-90/94/97)**: `applyWebConfigEnvOverrides` layers the `TI_WEB_*` variables (below) onto the merged config, so a container needs no per-environment config file. A list-valued override **replaces** its config array (`_.merge` is by-index and can't cleanly override one). An enabled OIDC provider with no client ID is **skipped with a warning** rather than crashing startup, and the login page renders only the *effective* methods — OAuth buttons *and* the `local` form, with a "no method configured" fallback — so an SSO-only deployment shows no dead login form. `GET /health` (unprotected) returns `{ status, broker, uptime }` for orchestrator probes. **1.18.1 (CA-97) — startup crash worth knowing:** an OAuth2 callback configured as an *absolute* URL (what the install docs tell operators to register with the provider) used to be handed to Express as a route path; under Express 5 / path-to-regexp v8 the `:` in `https://` throws `Missing parameter name at index 6`, so enabling Azure SSO took the instance down. Callbacks are now registered by their derived **path**, while the `redirect_uri` sent to the provider stays exactly as configured; an underivable callback logs a WARNING and skips that provider's endpoint.

**Route-registration seams (1.17.0)**: `TiWebServer.registerRoute( method, path, ...handlers )` — called from a `defineWebApplicationRoutes()` override *after* `super()` — mounts a custom route after the framework's own routes but before its `*splat` 404, which is exactly the seam a catch-all content resolver needs. Verbs are allowlisted (`get`/`post`/`put`/`patch`/`delete`/`options`/`head`/`all`; anything else raises `E_GEN_INVALID_ARGUMENT_TYPE`, and calling before the Express app exists raises `E_GEN_NOT_INITIALIZED`), and `method` must be a real **string** — a `[ "get" ]` or `new String( "get" )` is rejected outright, never coerced past the allowlist. `TiWebServer.addUnprotectedRoute( pattern )` (from a `defineUnprotectedRoutes()` override) appends a string (exact-match) or RegExp (tested) pattern, letting a public-by-default site invert the framework's protect-by-default stance. **`web-content` is the first consumer of both** — reach for these instead of touching private server state.

**`/static` cache policy — BREAKING in 1.19.0**: the old default was `max-age=1y, immutable`, and browsers honour `immutable` so completely that **not even a manual reload revalidates** — so a deployed CSS/JS fix could never reach a returning visitor for up to a year. That promise only holds for content-addressed URLs, and none of the framework's own assets (`/static/scripts/ti-framework.js`, the theme sheets) are named that way. The default is now `public, max-age=0, must-revalidate`; an unchanged asset still answers `304` (headers, no body) via `ETag`/`Last-Modified`. A consumer whose asset filenames **or** URLs carry a content hash should opt back in with `staticCache: { maxAge: 31536000, immutable: true }`. **Since 1.39.0 the framework content-addresses the references itself**: every `/static` `src`/`href` in a served fragment gains `?v=<first 12 hex of the file's SHA-256>`, and a request whose `v` matches is answered immutable whatever `staticCache` says — a bare or stale `v` keeps the configured policy. The `staticCache` block takes `maxAge` in whole **seconds** (an express-style `"1y"` string is reported, not silently reinterpreted as ms), `immutable`, and `immutablePaths` (prefixes served long-lived regardless of the other two; default `[ "/fonts/" ]`, clearable with an explicitly empty array). `immutable` with `maxAge: 0` is a contradiction and is dropped with a warning. The decision itself is pure and unit-tested — `resolveStaticCachePolicy()` (config → policy + warnings, logged by the caller) and `staticCacheControlFor()` (policy + file → header) — applied per file through `express.static`'s `setHeaders`.

**Security stack**: Helmet, CSP nonces, CSRF (timing-safe), express-session, OpenID Connect OAuth2.

**Frontend**: HTMX + Alpine.js (CSP build) for fragment-driven UIs. Reusable CSS primitives in `ti-framework.css` — `.ti-page-head`, `.ti-data-grid*`, `.ti-form*`, `.ti-panel-head*`, `.ti-panel-body-intro` (the canonical intro/description line under a panel head — don't hand-style per screen), `.ti-kv-label` / `.ti-kv-value` (key/value rhythm), `.ti-modal-*`, and the mask-based `.ti-icon` system (size modifiers `.xs`–`.xl`, ~40 variants); themes `ti-theme-daylight.css` / `ti-theme-black-glass.css`. `ti-framework.js` exposes the `tiApplication` Alpine store (incl. `hasRole`, `setScreenTitle`, topbar CTA slots, `busy` (1.44.0), and `notify`/`formatException` which support a `{ message, details }` payload — the details line shows the specifics under the generic message; toasts render above open modals). Prefer these primitives over screen-specific CSS. **Remember the Alpine CSP constraints** (no inline styles, no `?.`).

**Charting primitives** (`bin/static/scripts/ti-charts.js`, added 1.10.0 — built for competence's Statistics & Results reporting, which now consumes it from npm):
- A single `renderChart(figure, spec)` dispatcher over a `{ type, data, options, a11yLabel, a11yDesc, a11yHeaders, provisional }` spec; eight `type`s: `gauge`, `bars` (modes `stacked`/`grouped`/`diverging`), `stat`, `scatter`, `heatmap` (scales `sequential`/`diverging`), `box`, `radar`, `line` (mean + p25–p75 band, `sparkline`, stacked, `provisionalLastPoint` dashed trailing segment). Grouped `bars` and `radar` take optional legends + value labels, and `radar` optional per-axis tones (1.12.0).
- **Pure layout helpers are unit-tested in isolation** (`gaugeArcPath`, `barSegments`, `scatterLayout`, `heatmapLayout`, `boxLayout`, `radarLayout`, `lineLayout`, …) — add a new primitive by adding its layout + render + a `SUPPORTED_TYPES` entry + a dispatch case, mirroring an existing pair.
- **CSP discipline (enforced by tests):** build SVG with `createElementNS` + `setAttribute` only — **never** `element.style.*` except `setProperty("--var", …)`; every chart ships a visually-hidden `.ti-chart-sr` table; interactivity via `addEventListener` (the `ti-chart:select` CustomEvent).
- Bind from Alpine with the `x-ti-chart="someSpec"` directive on a `<figure class="ti-chart">`; per-type size caps come from `figure[data-ti-chart-type]` CSS (set by `renderChart`). Tones use `--chart-seq-1…5` + grade colours in both themes.
- **Geometry scales with the card; ink does not** (1.37.0).
  - **Measurement.** `renderChart` hands each drawn SVG to a ResizeObserver, one per figure (kept in a `WeakMap`, so
    a chart swapped out of the page takes its observer with it). The observer sets `--ti-chart-u`, the size of one
    screen pixel in viewBox units, after layout and before paint. The pure helper is `unitsPerPixel`, which takes
    the tighter axis because of `meet`.
  - **The SVG is observed, not the figure.** Each render draws a new SVG, and a new observation always reports, so a
    re-render at an unchanged size is measured too.
  - **Size from the record's `contentRect`, never `getBoundingClientRect`.** The latter includes CSS transforms,
    so a chart first measured inside a dialog scaling in at 0.5 kept 22px text afterwards (measured in Chromium).
  - **Nothing reads layout during render**, so the fake-DOM tests never measure. A stub ResizeObserver drives the
    measurement tests.
  - **The CSS pattern.** Every chart text size, stroke width, dash pattern and dot radius in `ti-framework.css` is
    `calc(<px> * var(--ti-chart-u, <old units ÷ px>))`. An unmeasured chart — hidden, or in a browser without
    ResizeObserver — falls back to exactly the pre-1.37 unit size. That was measured identical in Chromium.
  - **The guard.** `test/ti-charts.test.js` keeps a table of every such declaration with its old unit size and its
    pixel size. It fails on any chart rule that sizes ink outside the table, so **a new chart rule with a size needs
    a row there.**
  - **Exempt: the gauge** (its text is part of the dial), and HTML stat tiles and legends.
- **Bars have no viewBox** (1.37.0). x and width are percentages of the SVG and every height is a pixel
  (`BAR_RHYTHM`). `.ti-chart-flow` fixes `--ti-chart-u: 1`, and the height attribute stands as the SVG's natural
  height under the stylesheet's `height: auto` (measured in Chromium).
  - The grouped bars' `barThickness` and `valueFontSize` are viewBox units, now **deprecated**. Passing either keeps
    that chart on the old unit layout (`_renderBarsGroupedInUnits`), so the options mean what they always did.
  - `.ti-chart-bar-value:not([font-size])` sizes a caption only when it carries no `font-size` attribute.
- **Still in viewBox units, by design:** data geometry (cells, boxes, bubble radii — a bubble's size is a value) and
  the text gutters the caller passes (heatmap `rowLabelW` / `colLabelH`, box `padLeft` / `padBottom`, radar
  `labelPad`). On a very narrow card a long label can outgrow its gutter.
- **Localizing the screen-reader mirror:**
  - `spec.a11yHeaders` replaces the table's column headers by position; an empty or missing entry keeps the English
    default.
  - `data.sublabelName` names the gauge's sublabel row.
  - A box's accessible name calls the median by its header.
  - `options.width` sets the heatmap's viewBox width; before 1.37.0 it was ignored and a wider grid was cut off.

**ENV variables (web-framework)** — applied by `applyWebConfigEnvOverrides`; every list-valued one **replaces** the configured array (an explicitly empty value means "none"):
- `TI_WEB_HOST` / `TI_WEB_PORT` / `TI_WEB_USE_TLS` / `TI_WEB_TLS_CERT_PATH` / `TI_WEB_TLS_KEY_PATH` / `TI_WEB_COOKIE_SECRET` — binding, TLS, session-cookie secret (1.14.0)
- `TI_WEB_AUTH_METHODS` — enabled auth methods (`local`, `email-link`, `openid-google`, `openid-azure`); replaces `auth.enabledMethods` (1.15.0; `email-link` 1.57.0)
- `TI_WEB_AUTH_EMAIL_LINK_ALLOWED_DOMAINS` — replaces `auth.emailLink.allowedDomains` (comma-separated; empty admits any domain), applied by `applyWebConfigEnvOverrides` and normalized by `AuthManager.toDomainList` (1.57.0)
- `TI_WEB_AUTH_LOCAL_USERS_PATH` — the local user directory (`auth.local.usersPath`) backing real local auth (1.23.0). There are no hardcoded credentials to disable: a local sign-in succeeds only against a matching, non-disabled record in this file
- `TI_WEB_TRUSTED_ORIGINS` — extra accepted `Origin`/`Referer` values for state-changing requests behind a proxy that doesn't present the external host (1.16.0)
- `TI_WEB_AUTH_ADMINS` — admin allowlist; replaces `auth.admins`, matched **case-insensitively** against the session user's user ID, username **or** e-mail (1.18.0). Which of the three an entry should hold depends on the provider, and they are not interchangeable: on **Entra** `username` is the UPN and `email` is the directory's `mail` attribute, routinely two different addresses (1.35.0). The `DEBUG` provenance line names the claim each one came from — that is what it is for. An empty or absent allowlist means **nobody** is an administrator (1.32.0), and the role is reconciled in both directions on every request (1.29.0 + 1.32.0), so removing an entry takes effect on the next request rather than at the end of the session
- `TI_WEB_STATIC_MAX_AGE` / `TI_WEB_STATIC_IMMUTABLE` / `TI_WEB_STATIC_IMMUTABLE_PATHS` — the `/static` `Cache-Control` policy (1.19.0)
- `TI_WEB_SESSIONS_HELD` — `sessions.held`, whether the process keeps the sessions it reads and writes (1.61.0, CA-557, default `false`; **`true` or `1` only**, not `tools.toBool`, which reads `off` as true; sound only with one process serving the store's sessions)
- `TI_WEB_SERVER_TIMING` — `Server-Timing` on every response (`serverTiming`, default `false`; 1.41.0)
- `TI_AZURE_AUTH_ALLOWED_DOMAINS` / `TI_GCLOUD_AUTH_ALLOWED_DOMAINS` — **read by `AuthManager`'s constructor, not `applyWebConfigEnvOverrides`**, beside each provider's `CLIENT_ID` / `CLIENT_SECRET` / `CALLBACK_URL` / `DISCOVERY_URL`: comma-separated, replaces `auth.oauth2.<provider>.allowedDomains`; empty means any domain (1.42.0). The provider's start-up NOTICE names the list in effect
- `TI_WEB_PUBLIC_URL` — the application's public address (`publicUrl`), the link a notice points to; without it a notice goes without one (1.52.0)
- `TI_WEB_APPLICATION_HOME` — `application.home`, where the shell is served and every answer that sends the browser home goes (`/` default; a value that is not a plain path refuses the start; 1.63.0, CA-584)
- `TI_WEB_NOTIFY_TRANSPORT` / `TI_WEB_NOTIFY_SENDER` / `TI_WEB_NOTIFY_SENDER_NAME` / `TI_WEB_NOTIFY_REPLY_TO` / `TI_WEB_NOTIFY_RELAY_URL` — the `notifications` section: `off` (default), `log` or `cloudflare`, the from address and name, a reply-to, and the relay `@ti-engine/cloudflare` sets (1.52.0)
- `TI_WEB_JOBS_TRIGGER` / `TI_WEB_JOBS_BEHIND_WORKER` — what ticks the scheduled jobs (`internal` default, `route`, `off`), and the statement `route` requires (1.52.0)
- `TI_WEB_SESSION_IDLE_TIMEOUT` — the rolling session idle window, in whole **minutes** (1.27.0). A non-integer or non-positive value is ignored, leaving the config value standing — the same posture as `TI_WEB_STATIC_MAX_AGE`
- `TI_WEB_APP_STATIC_CACHE_DISABLED` — **unrelated to the three above**: turns off the app manager's *in-process* memoization of read fragment/static file contents (`#locateStaticFile`), not any HTTP cache header

---

## Package: web-content (v0.5.5 — WIP)

**Role**: A **content-publishing engine** — turns registered content sources into a public, server-rendered website: path-index routing, deny-by-default visibility, SEO documents (canonical / `hreflang` / Open Graph / JSON-LD), feeds, and email capture. Layered on `web-framework` the way competence is, but **public-by-default** instead of protect-by-default: it is the first consumer of the 1.17.0 route seams and needs web-framework **≥ 1.17.0**. Node `>= 20.12`. Built for the standalone author's site, which lives outside this repo (its own specs are referenced as `Site/docs/`).

> **Status: 0.x, work in progress** — module surface and API are still settling. Design record + phased plan: `design/author-site-engine.md`. This is a **library**: no `start`/`build` script (only `test`), and a consuming site does the wiring.

**Key files**:
| File | Purpose |
|------|---------|
| `content/schema.js` | ajv validators for the common envelope, each content type, and the capture record; exports `CONTENT_TYPES` / `SECTION_TYPES` / `RELEASE_STATES` / `VISIBILITY_PATTERN`. `visibility` is **required and pattern-constrained**, so a missing or unrecognised value is a hard validation failure |
| `content/loader.js` | Validates records and builds the id / path / alias / type indexes — invalid records are excluded and conflicts reported, never thrown |
| `content/repository.js` | **The single visibility chokepoint** — `resolveVisibility` answers visible / gated / hidden and every query surface (resolve, list, count, getById, curated ids) routes through it; `list()` also expands one level of parent terms |
| `content/sources.js` | Reads **explicitly registered** front-matter/YAML files — a directory is an error, never scanned; normalizes YAML-parsed dates to ISO-8601 strings at the boundary (an unquoted timestamp parsed as a `Date` used to fail validation and silently drop the record) |
| `content/taxonomy.js` / `content/terms.js` | Pure term graph (one-level parent expansion, per-language slugs) / the **one** term-resolution helper (slug, label, `archiveHref`) shared by archive generation *and* page rendering — they used to keep diverging private copies |
| `content/archives.js` | Term-archive page records generated from the vocabulary once at load, with per-language paths from configuration |
| `content/markdown.js` | markdown-it wrapper — `html: false`, typographer/linkify **off** so authored Unicode punctuation survives verbatim |
| `content/transliterate.js` | Streamlined System romanisation + deterministic `slugify` |
| `render/html.js` | Escaping tagged template with an explicit `raw()` opt-out |
| `render/document.js` | Document-head composition — canonical, reciprocal `hreflang`, noindex policy, per-type JSON-LD |
| `render/sections.js` | Section registry + shared wrapper/chrome; mechanical type→class derivation (`characterCards` → `.section-character-cards`), map pinned by test |
| `render/editorial/*` | The 15 section bodies grouped by kind — `text`, `lore`, `listing`, `media`, `dictionary`, `forms`, `index` |
| `render/shell.js` / `templates.js` / `page.js` | Document shell / per-type page templates (article, composed record, gate, state panel) / full document assembly |
| `render/context.js` | The page context templates need — eyebrow, meta line, term pills, breadcrumb, adjacent posts (prev/next resolved through the repository for the *same* viewer, so it can't link to a withheld record) |
| `routes/content-routes.js` | The catch-all path-index resolver — alias → 301, miss → `next()`, hit → render; **cache policy keyed on the record's visibility**, so a non-public response never carries public cache headers |
| `routes/index.js` | The mount API — `mountContentRoutes`, `mountHomeRoute`, `mountRedirects`, `mountSessionRoute`, `defineContentUnprotectedRoutes` |
| `routes/feeds.js` | `sitemap.xml` / `rss.xml` / `robots.txt` — sitemap membership resolved as an **anonymous** viewer (a gated record only when it exposes a public teaser); RSS is public-only. All three are served `public, max-age=0, s-maxage=3600` (`robots.txt` only since 0.5.1, CA-357): a shared cache in front of the server keeps only what a response permits, so one without a policy reaches the server on every request |
| `routes/media.js` | Serves a migrated media library at its **original** URLs (`/wp-content/uploads/…`) from a mirror tree, so nothing needs rewriting and inbound links keep working; misses fall through to the real 404, dotfiles and directory listings refused, cache long but **never `immutable`** |
| `capture/store.js` / `admin.js` / `routes.js` | Email capture (preorders / newsletter / beta) — no IP stored, `consentAt` stamped server-side, only schema fields persisted, dedupe on (email, purpose), erasure by email across every purpose. Admin reporting **fails closed**: an absent guard selects the built-in admin check, never none |
| `capture/turnstile.js` | Cloudflare Turnstile on the capture form (0.5.0, CA-352) — `publicTurnstile` (the site key and theme, the only half a renderer is handed), `resolveTurnstile` (`off` / `on` / `misconfigured`, decided once at mount) and `verifyTurnstileToken` (`siteverify`, **fails closed**: a missing or overlong token, a slow or unreachable Cloudflare, an answer that is not a success, a token minted for another action). It never sends the visitor's IP, the store's no-IP rule. No `require()`: the form renderer imports it |
| `static/web-content.js` | The vanilla, dependency-free site script (reveal observer, dictionary toggle + filter, language menu, topbar toggle, audio player); served under `/static/` by `mountContentRoutes` and overridable by the consumer |
| `design/author-site-engine.md` | Design record + phased plan |
| `design/authoring-guide.md` | **The authoring guide** — how a record is found, the envelope, the `sections` body, every section type, and why a record does not appear. It ships with the engine (moved here in 0.2.0) so every consumer has it, and its guard came along: a section type present in the schema but absent from both the documented and the deferred lists **fails this package's suite** |
| `test/*.test.js` | `node --test` — **434 tests / 111 suites across 23 files** (schema, loader, repository, taxonomy, transliterate, markdown + markdown-editorial, document, html, page, feeds, media, capture, capture-turnstile, sources, content-routes, routes-index, routes-not-found, …) |

**Content model**:
- **Content types** — exactly four: `post`, `page`, `book`, `release`. A lexicon/dictionary is a **section on a `page`**, not a fifth type.
- **`visibility`** is required on every record, matching `public` | `authenticated` | `role:<name>`. The repository turns that into the per-viewer *outcome* **visible / gated / hidden**. A **gated** record may expose a public teaser (which is what lets it into the sitemap); its withheld body never feeds a summary.
- **`sections`** — the body is an ordered list of typed sections; 15 types: `hero`, `prose`, `verse`, `characterCards`, `audio`, `languageExample`, `agePanels`, `timeStrip`, `timeline`, `gallery`, `capture`, `featured`, `postList`, `closing`, `dictionary`.
- **`world`** — a story world, **optional on a post** by deliberate design: a post about an award belongs to no world, and one without a world simply appears in no world archive. `form` *is* required on a post.
- **`releaseState`** (`book` / `release`): `announced` → `prerelease` → `released`.
- **Draft preview** — a viewer holding the `preview` capability may open an unpublished record **by its path, and only that**. Drafts stay out of every listing, feed, sitemap and curated list regardless; the response is `private, no-store` + `noindex` with a visible `.draft-ribbon`, and a draft is **never** edge-cacheable or indexable whatever its `visibility` claims.

**Conventions & gotchas (this package)**:
- **CommonJS**, `#alias` imports, one module per `exports` entry — the same house style as the rest of the monorepo. No Alpine/HTMX here: server-rendered HTML plus the one vanilla site script.
- **`PUBLIC_EXCEPT_ADMIN` ignores case** (0.5.4, CA-573), as Express's routing does: without the `i` flag
  `/ADMIN/config/...` was declared public and reached the admin routes past the sign-in check.
- **Caching is a security boundary.** A page embedding the session CSRF token must never be served `public` — a shared cache stored one visitor's token and handed it to everyone, 403-ing every other submission; such a response now drops to `private, no-store` + `Vary: Cookie`. That is *why* the topbar account menu renders identically for every viewer, with the client asking `GET /session` and swapping panels and reading the CSRF token from the cookie at submit time: it keeps pages shared-cacheable. **Since 0.4.0 the token is also minted only on demand** (with web-framework 1.38.0): the route exposes `context.csrfToken` as a lazy, remembered getter over `request.csrfToken()`, so only a renderer that reads it — the capture form, which also marks the page per-session — creates a session; and `web-content.js` asks `GET /csrf-token` before its first submission when there is no cookie. Before that the framework minted a session and two cookies on every anonymous GET, so no page was shared-cacheable at all, whatever the markup did.
- **Percent-decoding (0.2.0, BREAKING)** — Express does not decode `req.path`, and the path index is an exact `Map` lookup against literal characters, so **no non-ASCII URL could ever resolve** and nothing threw. Paths are now `decodeURI`d (deliberately *not* `decodeURIComponent`, so `%2F` stays encoded and a slash smuggled into a slug cannot change which record a path addresses); a malformed sequence answers 404, not 500. `mountRedirects` had the same defect and is now **one** decode-aware catch-all with a lookup table behind it (was N Express routes, which never fired for a non-ASCII target).
- **`mountHomeRoute` claims `/`** for the content resolver before the framework binds it to the SPA shell. Calling it *is* the declaration that `/` belongs to content, so a miss now answers the site's own **404** instead of `next()` — which used to serve the application login shell with a 200 at the site root (a foreign screen to a reader, a soft 404 on the site's most important URL to a crawler). `notFound: false` restores pass-through for a genuine hybrid.
- **Never `immutable` on a stable URL** — `/static/web-content.js` and the media library keep stable URLs across releases, so `immutable` promises something untrue and browsers honour it through a manual reload (the same lesson as web-framework 1.19.0).
- Rendering modules stay **pure**: `render/editorial/forms.js` reports a missing CSRF token through a `reportProblem` callback instead of requiring the core logger, which had been dragging the framework's Redis client transitively into every template that draws a form. The route layer, which legitimately owns a logger, does the logging.
- The JSON-LD block carries the **CSP nonce** — under `strict-dynamic` a nonce-less script tag is dropped silently, and structured data that quietly stops working is not a visible failure.
- **Turnstile is configured in two halves that never meet in a page** (0.5.0, CA-352). `mountCaptureRoutes` takes `turnstile: { siteKey, secret }` and verifies every submission before `store.submit`; `mountContentRoutes` takes the same object, but a render context only ever gets `publicTurnstile( … )`, so no template can print the secret. It is stripped in `routes/index.js`'s `handlerOptions`, not only in the content route, because **the 404 handler copies those options wholesale into its render context**: anything added to `handlerOptions` reaches the 404 page's templates. A key without its secret, or the reverse, **refuses every submission** and logs the cause once at ERROR at mount, since accepting unchecked would be invisible. The widget renders inside the form and Cloudflare's script once per page, carrying the nonce (missing → `reportProblem`). A site adopting it must also add `https://challenges.cloudflare.com` to `contentSecurityPolicy.additionalSources.frameSrc` (web-framework ≥ 1.45.0), or the widget never draws.
- A **configured locale is proven usable before it reaches `Intl`** — a malformed tag like `en-G` is a `RangeError`, not a fallback, so one mistyped region subtag in `site.locales` took down every page render in that language. A rejected value falls through the chain (bare language tag, then English), so a typo costs a region, not a language.

---

## Package: tester (v1.3.5)

**Role**: Working example of a ServiceProvider with cross-service calls. Run to smoke-test the framework.

**Key files**:
| File | Purpose |
|------|---------|
| `bin/tester-service.js` | ServiceProvider; runs test suite on start |
| `bin/tester-service.json` | Service registry (points to `services/v1/*.js`) |
| `bin/services/v1/service1.js` | Returns current timestamp after 500ms |
| `bin/services/v1/service2.js` | Calls service1, returns both timestamps |
| `.env` | `TI_INSTANCE_NAME=ti-tester-service`, `TI_INSTANCE_CLASS`, `TI_INSTANCE_CONFIG`, `TI_LOCALIZATION_LABELS_PATH` |
| `Dockerfile` | **CI's `docker-build` target** since CA-120 — multi-stage `node:24-alpine`, workspace install scoped with `--workspace @ti-engine/tester --include-workspace-root`, running `core`'s `bin/start-instance.js`. No `HEALTHCHECK`: the tester serves no HTTP, so there is nothing to probe — the framework's `bin/healthcheck.js` is for `TiWebServer` applications |

---

## Package: cloudflare (v0.6.1 — WIP)

**Role**: What the Worker in front of a ti-engine application's container decides, kept in one place (CA-359). The
Boris Khan site and competence each carried their own copy, and the copies drifted within a day. All four steps are
done: step 1 (probes and forwarding, 0.1.0), step 2 (the container's environment and egress, 0.2.0, CA-362), step 3 (the
Worker assembled, 0.3.0, CA-366) and step 4 (the template for the next application, 0.4.0, CA-371). The design record and plan are in
`docs/superpowers/specs/2026-10-02-cloudflare-edge-package-design.md`.

**Key files**:
| File | Purpose |
|------|---------|
| `worker/probes.js` | `createProbeFilter( { except, disable } )` → `isProbe( pathname, search )`, plus `probeResponse()` (a plain 404) and `PROBE_RULES`. The seven named rules, in order: `encoded-separators` (on the path as sent), `server-files`, `wordpress`, `graphql`, `seo-sitemaps`, `dot-paths` (on the decoded path), `user-enumeration` (query parameter names `rest_route`/`author`, case-sensitive, never values). A path that does not decode is always a probe |
| `worker/forwarding.js` | `forContainer( request )`: drops all 20 `FORWARDING_CLAIMS`, sets `X-Forwarded-For` from `CF-Connecting-IP` (none without it) and `X-Forwarded-Proto` from the URL; never modifies the request it is given |
| `worker/container.js` | What the container starts with and may reach (0.2.0). `PLATFORM_SETTINGS` are the ten settings every ti-engine application on Cloudflare runs as: state at `STATE_ADDRESS` (`11.0.0.1`, an address because there is no DNS), port `CONTAINER_PORT` without TLS, no exchange, no heartbeat, JSON logs, and `TI_WEB_NOTIFY_RELAY_URL` at `MAIL_PATH` (0.5.0). `containerEnvironment( env, { prefixes, defaults, settings } )` layers every `TI_*` string binding (always) and `<PREFIX>_*` for each of the application's `prefixes`, then named defaults (absent, blank or non-string → default), then the platform, then the application's settings. `allowedHosts( environment )` gives the state address plus each enabled OpenID method's hosts (`IDENTITY_PROVIDER_HOSTS`) and a discovery URL's host when it is a plain host name (`@cloudflare/containers` reads `*` in an allowed host as a glob); `INTERCEPTED_HTTPS_SETTINGS` holds the CA for `interceptHttps`. `sleepAfter( value, fallback )` passes exactly what `@cloudflare/containers` parses above zero. `createBroker( { path, url, contentType } )` is a call the Worker makes for the container: POST only, one HTTPS URL, the body byte for byte, only the content type passed on, never a redirect followed (`redirect: "manual"`, and a `3xx` answers 502: **workerd throws on `redirect: "error"`**, which Node accepts), 502 when unreachable, never under `/v1/`. **0.3.0:** `containerSetup( { egress, environment, sleepAfter } )`, checked at module load, returns `( env ) => fields` (`defaultPort`, `enableInternet: false`, `interceptHttps`, `allowedHosts`, `envVars`, `sleepAfter`) for `Object.assign( this, setup( env ) )` in the class's constructor; `egress` is `brokered` (default: state address only) or `intercepted` (interception + `allowedHosts` + the CA under the application's settings), and `sleepAfter` is required: a duration or `{ setting, fallback }`. `outboundByHost( { state, database = "DB", brokers, mail } )` is the class's `outboundByHost`: brokers on their paths first, the rest to `state( env[ database ] )`, built once per binding (WeakMap). **0.5.0 (CA-486):** `mail: { binding = "EMAIL" }` answers `POST /v1/mail/send` (`MAIL_PATH`) through that `send_email` binding — one recipient, only `from`/`to`/`subject`/`text`/`html`/`replyTo` passed (and `attachments` since 0.6.0, CA-502: at most 10, each rebuilt to `{ filename, type, disposition: "attachment", content }`, refused as `400 E_MAIL_INVALID` unless the name is plain ASCII with no path, quote or line break, the type RFC 2045 tokens with only a space or tab around a `;` and the content non-empty padded base64, 4 MiB of base64 together at most; **since 0.6.1 (CA-533) the binding gets the decoded bytes**, a `Uint8Array`: given the base64 string it sent the string as the file, and an interview's `interview.ics` reached Outlook as base64 text, despite the binding's documentation calling a string "base64 string or binary content"; Wrangler's local simulator cannot serialize binary content), `200 { messageId }` or `{ code, transient }` (`503` transient: rate, daily, delivery, internal; `422` permanent; `400 E_MAIL_INVALID`; `503 E_MAIL_BINDING_MISSING`, permanent). Who may be written to is the binding's `allowed_destination_addresses` |
| `worker/worker.js` | The Worker, assembled (0.3.0). `createWorker( { getContainer, binding, probes, edge, finish, sweep, database } )` returns a frozen `{ fetch, scheduled? }` for the module's default export. Order: a probe is answered 404 first (neither `edge` nor the container sees it); then `edge( request, origin, { env, ctx, url } )`, where `origin()` sends `forContainer( request )` to `getContainer( env[ binding ] )`; then `finish( response, context )` on **every** response, a probe's included, never on a WebSocket upgrade. A hook that answers with something other than a `Response` (a branch returning nothing, a plain object) fails the request with a `TypeError` naming `edge` or `finish` (0.4.0); from `edge`, an upgrade passes as `origin()` gave it, because Node cannot make a `101` `Response`. `scheduled` exists only with a `sweep` or `jobs`; with a sweep alone it hands `sweep( env[ database ] )` to `ctx.waitUntil`, as before. **0.5.0 (CA-486):** `jobs: true` also posts `JOBS_PATH` (`/_ti/jobs/run`) to the container, both run to the end and the first failure rejects the waited promise; and anything under `/_ti/` from the internet is answered like a probe, compared without case or trailing slash because Express matches both. It requires `./probes.js` and `./forwarding.js`, nothing else; `getContainer` is passed in because the SDK's ESM entry only resolves through a bundler. The module must still export `ContainerProxy` itself |
| `template/` | What a new application copies (0.4.0, CA-371), published with the package (`files`): `wrangler.jsonc`, `Dockerfile`, `.dockerignore`, `worker/index.mjs` (the Worker: `containerSetup` with `egress: "intercepted"`, `ApplicationContainer`, `outboundByHost`, `createWorker`), `test/cloudflare.test.mjs` (the guard tests) and a README (what to copy, the names to change: `ti-application`, `ApplicationContainer`, `ti-application-state`, `APP`, `TI_INSTANCE_*`; the migrate scripts; the first deploy). Its `.gitignore` exists in the repository only: npm publishes none, so the README carries the line |
| `test/*.test.js`, `template/test/*.test.mjs` | `node --test`: **189 tests / 23 suites across 6 files**. The package's own: the union of both applications' probe and served lists, the site's configuration, every refusal, the claims, the platform (pinned), each environment layer, the hosts, the sleep timer against the library's own parser, the broker, `containerSetup` (both ways out, the CA under the application's settings, the sleep timer fixed or read), `outboundByHost` (brokers first, the state service built once per binding) and `createWorker` (the order, `finish`, upgrades, the sweep, every refusal, the hooks' answers); `template.test.js` (the template published, every file the README names present, its `.gitignore` line in the README, the guard tests in the suite). Then the template's own 13 guard tests, run against `template/` itself |

**Conventions & gotchas (this package)**:
- **It runs in the Workers runtime.** `probes`, `forwarding` and `container` require nothing, not even a sibling;
  `worker` requires those siblings and nothing outside the package. All use only globals both Workers and Node
  provide. CommonJS with `module.exports = { name: name }`, which wrangler's bundler and Node's ESM loader both
  import by name (measured). Never add a Node API or a dependency to a `worker/` module.
- **An exception belongs to one rule.** `except: { wordpress: [ "/wp-content/uploads/" ] }` (the site's) still treats a
  `.php` file, a dotfile or an encoded separator under that prefix as a probe. Prefixes are compared with the decoded
  path, ignoring case. They must be rooted, decoded and without a query, or they are refused.
- **A configuration it cannot honour is refused, not ignored.** That covers an unknown option, an unknown rule, or a
  bad prefix. The `TypeError` fires when the Worker's module loads, so it fails the deploy instead of 404-ing the
  application's own URLs at the edge.
- **A rule change is a behaviour change for every consumer.** Call it out in the changelog. `PROBE_RULES` is pinned by
  a test. Each application keeps a guard test that runs every URL it serves through its configured filter.
- **Two ways out, one choice in `containerSetup`'s `egress`, both proven live.** Both start from
  `enableInternet = false`.
  - `intercepted`, for a container that signs people in with OpenID itself: `interceptHttps = true`,
    `allowedHosts( envVars )`, and `INTERCEPTED_HTTPS_SETTINGS` in the environment, set together.
  - `brokered`, the default, for a container that should reach nothing but the state address: the allowlist is the
    state address alone, and the Worker makes the call through `createBroker` (Turnstile's `siteverify`, for instance).
- **The container class stays the application's (CA-366).** `@cloudflare/containers` keeps outbound handlers in a map
  keyed by class name (`static set outboundByHost` → `this.name`) and its proxy looks them up by the running class's
  name. Handlers set on a package-built base class are never found for an application's subclass: the container would
  never reach its state and would exit at boot, in production only. So `outboundByHost` is set at module load on the
  exported class `wrangler.jsonc` names, and the package supplies fields and handlers, never the class.
- **The package knows nothing of the applications that use it** (Boris, 2026-10-02). No consumer's name, prefix,
  path, setting or host goes in its code, tests, README or changelog. The framework's `TI_*` settings pass by
  default; an application adds `prefixes`, `defaults`, `settings`, brokers and probe exceptions of its own. A first
  draft took a pass-through pattern, and its example named `COMPETENCE_*`: exactly the coupling this rules out.

  `PLATFORM_SETTINGS` is pinned by a test like `PROBE_RULES`: a change reaches every application's container with the
  release. `@cloudflare/containers` is only a dev dependency, for the parser test. Step 3 did not make it a peer, as
  first planned: `worker.js` would then load only through a bundler, so the application passes `getContainer` in.
- **The template is tested where it lives (0.4.0, CA-371).** `npm test` here runs `template/test/cloudflare.test.mjs`
  against `template/`, as an application runs it against itself: it finds `wrangler.jsonc` above it and reads the
  names from there. So a change to an option, a default or core's D1 schema that the template relies on fails this
  package's suite, not an application that copied it. **A core change to `components/cache/d1-state-schema.sql` fails
  the template's schema guard** until `APPLIED_SCHEMA_SHA256` there takes the new hash (it holds core 1.19.0's).
  - The guard tests load the Worker with `module.register` (Node ≥ 20.6, measured on 22.22 and 24.21): a data-URL
    hook replaces `@cloudflare/containers` alone with a stand-in whose `static set outboundByHost` keeps handlers
    under `this.name`, as the library does. No bundler, here or in an application.
  - The template is ES modules (`.mjs`), as a module Worker must be; `eslint.config.mjs` parses `**/*.mjs` as modules.
    It is application code, so its names stay neutral, and the framework rule applies to it as to the package.
  - Each guard was shown to bite: 24 defects made by hand in the template, each failing it, among them a rule turned
    off (one probe per rule, caught by that rule alone), handlers set on a base class, and `.wrangler` in git.
- **Adoption is per application, after a release is on npm.** Both the site (`Site/worker/src/`) and competence
  (`deploy/cloudflare/`) run 0.3.0's `createWorker`, `containerSetup` and `outboundByHost` since 2026-10-02; 0.4.0's
  template is for the next application and asks nothing of them. Each release is measured before adoption on the real
  Workers, bundled with a stand-in SDK: 0.1.0 over 1,113,160 URLs; 0.3.0 over 15,555 and 3,600 sets of bindings and
  13,272 and 722 requests, with no difference in what is served.

---

## Versioning & Changelog Conventions

- Each package has its own independent semver version and `CHANGELOG.md`.
- Commit messages: Conventional Commits, scoped to the package — `feat(scope)` (minor), `fix(scope)` (patch), `feat(scope)!` / `refactor(scope)!` (major/breaking), `build(deps)`, `docs(scope)`, `chore(build)`, `test(scope)`.
- **Bundle commits thematically — fewer is better.** Group a unit/feature/theme's changes into a small number of commits; do **not** commit per TDD micro-step. Prefer one commit per coherent component or theme — many tiny commits hurt traceability (e.g. Phase 0 of the statistics feature produced 35 commits, which was too granular).
- Changelog entry format:
  ```markdown
  ## Version X.Y.Z
  * feat(module): what changed
  * fix(module): what was fixed
  * build(deps): updated dep from vA to vB
  ```
- Bumping a version means updating that package's `package.json` version **and** its `CHANGELOG.md`.
- **`cloudflare` is pre-1.0 too**, and for it a probe rule added or widened counts as a behaviour change for every consumer: it is called out in the changelog whatever the bump.
- **`web-content` is pre-1.0**, so breaking changes land inside `0.x` — marked `!` on the commit and called out as **BREAKING** in the changelog body (e.g. the 0.2.0 path-decoding change) rather than forcing a major bump. Note that `web-framework` did the same for the 1.19.0 `/static` cache default: a `fix(web-server)!` inside a minor bump, because the framework is the one deciding the default.
- **A version bump is the whole release ritual.** Bumping a package's `version` plus its `## Version X.Y.Z` changelog section is what `npm-publish.yml` acts on when the change lands on `master`. There is no container pipeline here any more — `cd.yml` left with competence (CA-120).

### Contribution gates on every PR

**How a PR is written, opened and driven is in `CLAUDE.md` → *Pull requests*** (standing authorization to open and
drive one, never to merge; no template by design; every CodeRabbit finding verified against the code before it is
acted on). What follows is only what is specific to *this* repository's gates.

- **`cla.yml` (CLA Assistant)** fails a PR unless every commit author has signed `CLA.md`; the allowlist is
  `Belleal` alone. See the commit-authorship convention above — the fix is to author as the maintainer, not to
  widen the allowlist.
- **CodeRabbit is installed on every PR here; it reviews none of them until asked.** It is configured
  (`.coderabbit.yaml`, profile `ASSERTIVE`) and comments within seconds of a PR opening — but that first comment is
  a *"Trigger review"* checkbox saying the repository "does not receive automatic reviews because it has fewer than
  10 stars". **A review only happens once someone clicks that box or comments `@coderabbitai review`.** Until then
  the PR looks reviewed, because CodeRabbit has visibly commented, and no review has run. Never read that comment,
  or the absence of findings under it, as review evidence. It also occasionally reports it could not clone the
  repository and that the review may be incomplete — treat such a review as partial, not as a clean bill; it has
  said so on more than one PR here, so it is the normal case rather than a one-off.
  <br/>
  **A push while a review is in flight cancels it**, and silently enough to miss: the acknowledgement comment is
  edited in place to *"⚠️ Action not completed — Pull request base or head changed"*, the summary comment reverts
  to the un-triggered checkbox with a fresh Run ID, and no review is ever posted. Nothing announces this as a
  failure. So **trigger the review once the head is final for the round — after the last push, never before one** —
  and if a finding needs a fix, expect to re-trigger after pushing it, because CodeRabbit will not pick the new
  head up on its own. Measured on #153, where the first trigger was lost to exactly this.
  <br/>
  Budget the triggers: the plan allows **one included review per hour**, and the review summary says how many
  remain. Spending one on a head you are about to push over costs an hour, which is the real reason the ordering
  above matters.
  <br/>
  It runs `markdownlint-cli2` over changed markdown. **MD022** (a heading must be surrounded by blank lines) is the
  one that bites documentation edits; only the violations inside your diff get flagged, so a file with pre-existing
  ones is not your problem unless you touch those lines.
  <br/>
  **None of this applies in `Belleal/competence`**, where CodeRabbit is unavailable for now (`CLAUDE.md` → *Pull
  requests*). That repository is private and on CodeRabbit's free plan, which posts a summary or a *"Review limit
  reached"* notice and never a line review (competence #164, 2026-10-16); the paid plan is not taken. Nothing but CI
  and a human reviews a PR there. Do not carry the expectation across.
- CI also runs **CodeQL**, a Debricked vulnerability scan, `lint-and-test` and `docker-build`. `lint-and-test` has a
  `redis:8-alpine` service on 6379 (1.21.0) and sets `TI_TEST_REDIS_REQUIRED=true` on its unit-test step, so core's
  live-instance suite fails there instead of skipping.
- **Tag pushes are rejected for agent sessions** (HTTP 403 on the tag ref) even though branch pushes succeed, so a
  `<package>-v<version>` release tag — which `npm-publish.yml` creates itself on a successful publish — cannot be
  pushed by an agent session, so a version that published but was not tagged stays in the plan until a re-run
  finishes it.

### Publishing to npm — automatic on merge into `master`

`core`, `web-framework`, `web-content`, `tester` and `cloudflare` are published by `.github/workflows/npm-publish.yml` on every push to `master`, which in normal use means every merged pull request. **A version bump plus its changelog section is the entire release ritual** — there is nothing to tag or trigger by hand. Every package in this repository is publishable; the one that was deliberately excluded, the `competence` application, has moved to `Belleal/competence` and ships as a container image from its own `cd.yml` there.

- **The plan comes from the registry and the tags, not from the diff.** Each package's declared version is compared against npm; a merge that bumps nothing publishes nothing and skips even the test job. A cancelled run, a hand-published version, or two bumps landing at once all leave the registry right where a diff of the merge commit would be wrong.
- **A release is the version on npm *and* its `<package>-v<version>` tag plus GitHub release.** Only the npm half is irreversible, so a version that published but never got tagged stays in the plan until it has one — a re-run finishes it rather than skipping it forever. `workflow_dispatch` is therefore a safe retry.
- **A version bump with no matching `## Version X.Y.Z` section fails the run before anything is published.** The release notes are built from that section; the plan job is the last point at which failing is free.
- **Authentication is npm trusted publishing (OIDC)** — no `NPM_TOKEN`, and provenance is attached automatically. Each package has a trusted publisher on npmjs.com keyed to the **workflow filename**, so renaming `npm-publish.yml` breaks publishing until those entries are updated. A brand-new package must be published by hand once before a trusted publisher can be added for it — **and before its pull request merges**. The planner refuses the whole run while any package in `PUBLISHABLE_PACKAGES` has never been published, so merging first blocks every other release until the hand publish, followed by a `workflow_dispatch` re-run. The order:

  1. `npm publish --access public` from the package directory on the PR branch;
  2. its trusted publisher on npmjs.com;
  3. merge. The workflow then only tags the version and writes the release.

  A hand-published version carries no provenance attestation. The first package to need this was `cloudflare`
  (0.1.0).
- **Provenance validates `repository.url`.** A package whose manifest lacks a `repository` block fails to publish with a `422` (this is what caught `tester` 1.3.3). A new package needs `repository` (with `directory`), `bugs` and `homepage` matching the others.
- Actions in every workflow are **pinned to commit SHAs** with the version as a trailing comment; Dependabot's `github-actions` ecosystem keeps them current.
- Dependabot scans from the workspace root only — with npm workspaces that already reaches every `packages/*/package.json` — and its **version updates target `master`**, like its security updates. They used to target `current`; once that branch was deleted, no version update arrived until CA-484 dropped `target-branch`, so never name a branch that is not certain to outlive the config. **Its pull requests cannot merge as they stand:** `cla.yml`'s allowlist holds `Belleal` alone, and the bot cannot sign `CLA.md`. A bump is taken into a pull request authored as the maintainer instead, as competence does.

---

## Issue Tracking — YouTrack (project `CA`)

Work is tracked in **YouTrack Cloud** — project **`CA`** (`https://belleal.youtrack.cloud`), linked to GitHub `Belleal/ti-engine`. Full conventions, field scheme, and the reconstruction history live in `design/youtrack-backfill-inventory.md` **in the `Belleal/competence` repository** — the file went with the application in CA-120 and has no copy here; the essentials:

- **Structure:** capability **Epics** (`Type: Epic`) own their work. **Nest every feature/task as a `subtask of` its Epic** when one fits — delivered *and* forward/backlog; only truly standalone items stay unparented. Use `relates to` for cross-cutting/supersession links, not epic membership.
- **Fields:** `Type` · `State` · `Stage` · `Priority` · `Version` (enum `v1.0.0`…) · `Shipped` (date) · `Input tokens (M)` · `Output tokens (M)` · `AI cost (EUR)` (floats, 2026-11-09). Delivered = `State: Verified` / `Stage: Done`; backlog = `State: Open` / `Stage: Backlog`.
- **Going forward:** start new work as a `CA-###` card under its epic and put the ID in commit messages (e.g. `feat(web-framework): … (CA-123)`) so the GitHub integration links commit ↔ issue. The `CA` project spans both repositories now — framework work here, application work in `Belleal/competence`.
- **Log time, tokens and cost** on every `CA-###` at each stage move, before switching to another card, and before leaving a card waiting on Boris (Boris, 2026-11-09, CA-574). The numbers are measured, never estimated: `card_usage.py` in the **`youtrack-planning`** skill reads the session's own transcript, counts each model call once and prices it at list price, converted to euros at the day's ECB reference rate (run it with `--currency EUR`; Boris, 2026-11-09). Each stretch is added to `Input tokens (M)` (everything the model read, cache reads included), `Output tokens (M)` (thinking included) and `AI cost (EUR)` on the card **and on its epic**, and is logged with `log_work` as the measured active minutes, with the exact counts in the work item's description. The token fields are floats in millions, and all three keep 4 decimals (Boris's choice): at about 40M input tokens an hour an epic's total reaches billions within weeks, past a 32-bit integer, and YouTrack documents no range for its integer type. A coordinating session's own turns are not logged to cards. Where the skill is not available, log the time only and say so in the stage comment.
- **The cards are the agent's to move** — Boris edits nothing in YouTrack (see `CLAUDE.md`), so a card that lags its code is a session's omission. As practised: `State: In Progress` / `Stage: Develop` when work starts; `Stage: Review` when its PR opens; a **framework** card closes as `State: Verified` / `Stage: Done` with `Shipped` once its version is on npm (`npm view @ti-engine/<package> version`); an **application** card goes to `State: Fixed` / `Stage: Staging` with `Shipped` once `main`'s CI and CD are green, and to `Stage: Done` once a release carries it to production. Each close gets a comment naming the PR, the checks and what changed.
- **Knowledge Base:** design docs are mirrored as KB articles (sections *Competency Content* and *Design Records*, plus *Package Overview* and *Project backfill log*).

**Connect the MCP** (per machine; the `mcp__youtrack__*` tools attach only at startup, so **restart Claude Code after adding**):
```
claude mcp add --header "Authorization: Bearer <token>" --transport http youtrack https://belleal.youtrack.cloud/mcp
```
Token: YouTrack → Profile → Account Security → New token (scope: YouTrack).

**MCP gotchas:** `Shipped` stores −1 day → send the intended date **+1**; tags must **pre-exist** (no create-tag tool); **no delete** via MCP (create/update only — verify before bulk-creating); custom fields cannot be created through it either, so Boris adds them in the project's settings; work items can be written but not read back, so anything a later session must read goes in a comment; `create_issue.parentIssue` auto-creates the `subtask of` link. **`create_issue` without a `State` files the card as `Submitted`**, YouTrack's default for a card nobody has triaged, which no convention here uses, so always send the State: `Open` for a backlog card, `In Progress` for work that starts now. 23 backlog cards had sat in `Submitted` that way until 2026-10-06 (the default measured on CA-453, filed without a State on purpose).

---

## Key Architectural Patterns

1. **Abstract base classes** — never instantiate `ServiceInstance`, `MessageExchange`, `CacheProvider`, `TiWebAppManager` directly; subclass them. Each guards its own constructor with `new.target` and raises `E_GEN_ABSTRACT_CLASS_INIT`; unimplemented methods raise `E_GEN_ABSTRACT_METHOD_CALL` naming the subclass and method.
2. **Singletons via frozen instance** — `CommonMemoryCache` here, and `ConfigService` / `ConfigRegistry` in web-framework, export a single frozen `instance`; access that, don't re-construct. Consumers follow the pattern (competence's `DataManager`, `OrganizationManager` and `CompetenceFramework` are all frozen singletons).
3. **deepFreeze on config** — config/settings are immutable once loaded.
4. **Store-backed config** — a consumer registers config documents with the framework registry and, after `initialize()`, they are served from a versioned, audited store; consumers hot-reload via `onConfigChanged`. File values are bootstrap defaults, seeded **only on first write** — which is why the drift panel exists.
5. **Envelope/payload split** — large message payloads go in a Redis hash; the envelope (metadata) goes in the queue list.
6. **Promise-based, non-blocking** — all service calls return Promises; use async/await (validators here favour explicit Promise chains).
7. **Snapshot isolation** — a long-lived record freezes the configuration it resolved at creation, so later config edits never alter work already in flight (competence's evaluations are the worked example).
8. **`#alias` / exports imports**, **CommonJS**, and the **Alpine CSP constraints** (see Conventions).
9. **One chokepoint per invariant** — enforce a rule at a single place every caller must pass through, then let every surface inherit it: `web-content`'s `repository.resolveVisibility` (all listings/feeds/sitemap/counts/prev-next), competence's `anonymizeEvaluationScores` and `research-consent.filterConsentedEvaluations`. Adding a new query surface should require no new enforcement code.
10. **Fail closed** — an absent guard selects the built-in check, never none (web-content capture admin); an unprovable consent is a visible failure rather than an optimistic pass (competence research-consent); a missing/unrecognised `visibility` is visible to nobody.

---

## When Working on This Codebase

1. **New service (tester)**: add the handler file in `services/v1/` and register it in the `.json` service registry.
2. **Extending the web UI**: subclass `TiWebAppManager`, add an HTML fragment + matching Alpine component; reuse framework CSS primitives; obey the Alpine CSP rules (no inline styles, no `?.`).
3. **Config-management, from a consumer's side**: a consuming application registers a config document (schema + file default + semantic validators + optional composite editor) through `TiWebAppManager.registerConfigDocument` / `registerConfigEditor`. Those seams live here; the documents themselves live in the consumer. Changing either seam is a breaking change for every consumer, so treat the `exports` map and these signatures as API.
4. **Testing**: Node.js built-in `node --test` (no external framework); each package's `test/` directory. `npm test`
   at the root fans out across workspaces — **2410 tests today: core 323, web-framework 1464, web-content 434,
   cloudflare 189, tester none** (it is a runnable service, not a unit-tested one). The three checks that gate a push are in
   `CLAUDE.md` → *Definition of done*: `npm test`, `npm run lint` (0 errors; ESLint runs `@eslint/js`'s
   recommended rules with `no-unused-vars` turned down to a **warning** — `no-control-regex` is an error, measured in
   1.57.0 — and none of them is about layout, so a clean lint is no evidence the house style was followed — read a sibling
   file in `core` instead), and `npm run build:types && npm run check:types`.
5. **Bumping versions**: update the affected package's `package.json` + `CHANGELOG.md`.
6. **Design-first**: for non-trivial work, start from / update the relevant design record — package `design/*.md` or repo-root `docs/superpowers/specs/` (see Conventions) — and land small checkpointed commits. Never commit `.run/*.run.xml` (live creds).
7. **Adding a screen to web-content**: add the section type to `SECTION_TYPES` in `content/schema.js`, a body renderer under `render/editorial/`, and document it in `design/authoring-guide.md` — a type in the schema but in neither the documented nor the deferred list fails the suite. Mount routes only through the `routes/index.js` API (`mountContentRoutes` and friends) on top of the web-framework 1.17.0 seams; never reach into private server state.
8. **The container build**: `packages/tester/Dockerfile` is CI's `docker-build` target. It exists to prove the packages still compose into a bootable service — a regression class unit tests cannot see. It exercises `core` only; the web tier has no container-level coverage here since competence left (CA-120).
9. **Adding a package**: register it everywhere the others are named.

   - `PACKAGES` in `.github/scripts/build-types.js` and `check-types.js`. Its subpaths join the generated consumer
     check, and a usable-surface assertion there catches a type that resolves but is useless.
   - `PUBLISHABLE_PACKAGES` in `npm-publish-plan.js`.
   - The table in `LICENSE.md`, and the package lists in the root `README.md` and `CLAUDE.md`.
   - This skill.

   The manifest needs `repository` (with `directory`), `bugs` and `homepage`. Publish its first version by hand before
   the merge (see *Publishing to npm*).
10. **Tracking work**: create a `CA-###` card in YouTrack under its epic (features/tasks are `subtask of` their epic; only truly standalone items stay unparented) and reference the ID in commit messages so the GitHub integration links them. See *Issue Tracking — YouTrack* above.
