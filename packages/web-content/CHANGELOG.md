# ti-engine web-content changelog

This document will contain the list of changes made to the web-content package. The format is based on the [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) specification.

## Version 0.1.0

Initial scaffold of the content-publishing engine for the standalone author's site (design: `design/author-site-engine.md`). Layers on `@ti-engine/web-framework` >= 1.17.0 (the route-registration seams).

* feat(web-content): package inception — CommonJS package `@ti-engine/web-content` depending on `@ti-engine/core` and `@ti-engine/web-framework`; dependencies and `exports`/`imports` grow per phase
* feat(web-content): `content/schema.js` — ajv validators for the common envelope, each content type, and the capture record; `visibility` is required and pattern-constrained, so a missing or unrecognised value is a hard validation failure (deny-by-default)
* feat(web-content): `content/loader.js` — validates records and builds the id/path/alias/type indexes, excluding invalid records and reporting conflicts rather than throwing
* feat(web-content): `content/repository.js` — the single visibility chokepoint; `resolveVisibility` returns visible/gated/hidden and every query surface (resolve, list, count, getById, curated ids) routes through it
* feat(web-content): `content/transliterate.js` — Streamlined System romanisation + deterministic `slugify`
* feat(web-content): `content/taxonomy.js` — pure term graph with one-level parent expansion, per-language slug resolution
* feat(web-content): `content/markdown.js` — markdown-it wrapper with `html: false`; typographer/linkify off so authored Unicode punctuation is preserved verbatim
* feat(web-content): `content/sources.js` — reads explicitly registered front-matter/YAML files; a directory is an error, never scanned
* feat(web-content): `render/html.js` — escaping tagged template with an explicit `raw()` opt-out
* feat(web-content): `render/document.js` — document-head composition: canonical, reciprocal hreflang, noindex policy, and per-type JSON-LD
* feat(web-content): `routes/content-routes.js` — the catch-all path-index resolver (alias → 301, miss → `next()`, hit → render) with cache policy keyed on the record's visibility, so a non-public response never carries public cache headers
* feat(web-content): `routes/feeds.js` — `sitemap.xml`, `rss.xml`, `robots.txt`; sitemap membership resolved as an anonymous viewer, including gated records only when they expose a public teaser; RSS is public-only
* feat(web-content): `routes/index.js` — `mountContentRoutes` / `defineContentUnprotectedRoutes`, built on the web-framework 1.17.0 route seams
* fix(web-content): normalise YAML-parsed dates to ISO-8601 strings at the source boundary — an unquoted ISO timestamp parsed as a `Date` failed schema validation and silently excluded an otherwise valid record
* feat(web-content): add `dictionary` to `SECTION_TYPES` (15 values) — a lexicon is a section on a `page`, not a fifth content type
* feat(web-content): `render/sections.js` — the section registry, shared wrapper/chrome, and mechanical type→class derivation (`characterCards` → `.section-character-cards`), with the full type→class map pinned by test
* feat(web-content): `render/editorial/*` — all 15 section bodies emitting the DOM specified by the site's markup contract, grouped by kind; `featured` and `postList` resolve through the repository so a curated id list inherits visibility filtering, showing a gated record's teaser and never a summary derived from its withheld body
* feat(web-content): editorial markdown extensions — `markdown-it-attrs` (allowlisted to `class`/`id`), `markdown-it-bracketed-spans`, `markdown-it-container` (`pull-quote`, `chapter-opener`, `language-example`, `figure`, with positional auto-classing) and `markdown-it-footnote` remapped onto the contract's footnote classes, so every prose primitive is reachable from authored markdown
* feat(web-content): `render/shell.js`, `render/templates.js` and `render/page.js` — the document shell, per-type page templates (article, composed record, gate, state panel) and full document assembly; `contentHandler` now renders real pages instead of the placeholder fallback
* feat(web-content): ship `static/web-content.js` — the vanilla, dependency-free site script (reveal observer, dictionary toggle and filter, language menu, topbar toggle, audio player), served by `mountContentRoutes` under `/static/` and overridable by the consumer
* fix(web-content): give the JSON-LD block the CSP nonce — under `strict-dynamic` a nonce-less script tag can be dropped silently, and a structured-data block that quietly stops working is not a visible failure
* feat(web-content): `mountHomeRoute` — claims `/` for the content resolver before the framework binds it to the SPA shell; and a terminal GET-only 404 that answers **404** rather than redirecting to a page that answers 200 (a soft 404 pollutes the index and hides broken links)
* fix(web-content): withhold a dormant `bodyFormat: "html"` body in `renderProse` as well as in the fallback page — one renderer emitted it unsanitised while the other withheld it
* feat(web-content): `capture/` — the email-capture primitive serving preorders, newsletter and beta lists. No IP is stored, `consentAt` is stamped server-side, only schema fields are persisted, dedupe is on (email, purpose), and erasure is by email across every purpose. Admin reporting (totals, per-purpose and per-edition counts, CSV export, erase, delete) **fails closed** — an absent guard selects the built-in admin check, never none
* fix(web-content): write the whole record map on the first capture — RedisJSON cannot create a nested path in a document that does not exist, so the first signup on a fresh deployment failed
* feat(web-content): `routes/media.js` — serve a migrated media library at its **original** URLs (`/wp-content/uploads/...`) from a root whose tree mirrors the request path, so no rewriting is needed and inbound links keep working. Misses fall through to the proper 404; dotfiles and directory listings are refused; the cache is long but never `immutable`, since a media library is not content-addressed
* feat(web-content): `render/context.js` — the page context article templates need (eyebrow, meta line, term pills, breadcrumb, adjacent posts). Adjacent posts resolve through the repository for the same viewer, so prev/next can never link to a record the repository would withhold
* feat(web-content): `content/archives.js` — term-archive page records generated from the vocabulary once at load, with per-language paths from configuration
* fix(web-content): expand parent terms inside `repository.list()` — querying a parent term now returns records tagged with its children, at the one place every surface passes through. Optional and backward compatible
* fix(web-content): read `?page=N` from the request — paginated listings were always rendering page one
* feat(web-content): draft preview — a viewer granted the `preview` capability may open an unpublished record **by its path**, and only that. Drafts stay out of every listing, feed, sitemap and curated list regardless; the response is `private, no-store`, `noindex`, and carries a visible banner
* feat(web-content): `mountRedirects` — the escape hatch for redirects an alias cannot express (a query-string target, or a route rather than a record). Targets must be site-relative, so it cannot become an open redirect
* fix(web-content): a draft is never edge-cacheable and never indexable, whatever its `visibility` claims — a previewed draft handed to a CDN is how an unfinished page reaches the public
* fix(web-content): footnote back-references use `↑` (U+2191) rather than `↩` (U+21A9), which no self-hosted face carries and which has an emoji presentation variant
* feat(web-content): topbar account menu — a profile trigger opening a sign-in dropdown, plus `GET /session`. The markup is identical for every viewer by construction and the client swaps panels after asking `/session`, so pages stay shared-cacheable; the CSRF token is read from the cookie at submit time rather than rendered, for the same reason
* fix(web-content): **a page embedding the session CSRF token is no longer served `public`**. A shared cache stored one visitor's token and handed it to everyone, which broke every other visitor's submission with a 403 and published a value only its own session should know. The renderer now reports that it emitted one and the response drops to `private, no-store` + `Vary: Cookie`
* fix(web-content): `/static/web-content.js` is no longer `immutable`. The URL is stable across releases, so `immutable` promised something untrue — and browsers honour it through a manual reload, meaning a shipped fix never reached anyone who had already loaded the old script
* fix(web-content): a state document (404) passes `lang` to the shell, so the language selector no longer renders with an empty label
* fix(web-content): `content/terms.js` — one term-resolution helper (slug, label, archive path) consumed by both archive generation and page rendering, which each kept a private copy of the fallback chain. The copies had already diverged: only the generator understood the per-facet `termPath` form, so a site using it rendered `[object Object]` as the href of every term pill and breadcrumb while the archive itself sat at the correct path. `archiveHref` now takes the facet and answers `null` when it cannot resolve one, rather than linking to the wrong archive
* fix(web-content): a configured locale is proven usable before it reaches `Intl`. A malformed tag such as `en-G` is a RangeError rather than a fallback, so one mistyped region subtag in `site.locales` took down the render of every page and every post card in that language. A rejected value falls through the existing chain — bare language tag, then English — so a typo costs a region, not a language

## Version 0.2.0

* fix(web-content)!: decode the request path before resolving it. Express does not percent-decode `req.path`, so `/bg/начало/` arrives as `/bg/%D0%BD%D0%B0%D1%87%D0%B0%D0%BB%D0%BE/` — while the path index is an exact `Map` lookup and records store their paths and aliases as literal characters. No non-ASCII URL could ever resolve, and nothing threw: the alias is present, spelled correctly, and reads as handled in every review of the content file. `decodeURI` rather than `decodeURIComponent`, so `%2F` stays encoded and a slash smuggled into a slug cannot change which record a path addresses; a malformed sequence is caught and answers 404 rather than 500. The decoded path is what `context.path` carries now, because the nav's current-page test and the capture form's `returnTo` both compare against authored literals. **BREAKING**: `mountRedirects` had the same defect one layer up — it registered each rule as an Express route, and a literal non-ASCII route path is matched against the still-encoded request, so it never fired. It is now ONE decode-aware catch-all with a table behind it (also O(1) rather than N routes deep); consumers inspecting registered routes will see one, and it calls `next()` for any path it does not own
* fix(web-content): a miss on `/` is the site's own 404. `mountHomeRoute` called `next()`, so the moment the home record was missing or left in draft the site root answered **200 with the application's login shell** — to a reader a foreign screen where their home page should be, to a crawler a soft 404 on the single most important URL of the site. Calling the function is the declaration that `/` belongs to content; `notFound: false` restores the old behaviour for a genuine hybrid
* fix(web-content): `render/editorial/forms.js` reports a missing CSRF token through a `reportProblem` callback instead of requiring the core logger. Requiring it made a pure rendering module pull in the framework's Redis client transitively — every template that draws a form suddenly needed infrastructure to load. The route layer, which legitimately owns a logger, does the logging
* fix(web-content): sign-in no longer reports a failure for a session it just created. The client followed the framework's 303 and read the target's status as the verdict — which fails outright when the CSP carries `upgrade-insecure-requests` over plain HTTP: the POST lands, the redirect leg does not, and the form shows an error for a sign-in that worked. It now posts with `redirect: "manual"` and asks `/session`, which is the authoritative answer to the question actually being asked
* fix(web-content): the draft-preview marker moved out of `<main>` and became `.draft-ribbon`. As a section at the top of the content it pushed every draft down by its own height, so the author reviewed a layout no reader would ever see
* fix(web-content): a section that draws its own heading no longer gets a second one. `renderChrome` emits `section.title` as `.section-header` for every section, but `hero` and `audio` read the same `title`/`subtitle` fields and emit their own — so every hero with a title rendered a small-caps `.section-header` directly above the large `.hero-title`, with the subtitle doubled underneath. Nothing errored and nothing in the YAML looked wrong; the page simply had two headings. `eyebrow` and `divider` stay with the chrome, which remains the only thing that emits them
* feat(web-content): `titleAccent` is placed **where it appears** in the title rather than always appended, so the design's accented first word is expressible — it could previously only ever land on the end of a heading, putting the gold on the wrong word with no other field able to move it. Text that is not part of the title is still appended, so existing records are unaffected; both halves of the split are interpolated rather than concatenated as markup, so the title is escaped exactly as before and only the span is structural. The hero also draws its own divider, between the title and the foot: the generic chrome emits its rule above the section body, which on a hero means above the image
* docs(web-content): the authoring guide — the envelope, the section vocabulary, and what each field emits — ships in `design/` with the engine it documents, rather than in a consuming site one repository away from the code it describes and out of reach of every other consumer. The guard moves with it: a section type present in the schema and absent from both the documented and the deferred lists fails this package's suite
* fix(web-content): `renderCapture` no longer throws when called with no render context. Every other context read in it is guarded, but the branch reporting a missing CSRF token was not, so a direct call — it is an exported function — died with a `TypeError` while reaching for the callback that reports the problem. `renderSection` passes `context || {}`, which is what kept this off the page and out of sight

## Version 0.3.0

TypeScript declarations now ship with the package, verified against a consumer type-checking with `skipLibCheck: false`
before they can be committed. See `@ti-engine/core` 1.9.0 for why the previous attempt was withdrawn.

* feat(types): generate and publish `.d.ts` declarations for every module, wired through `types` conditions in both
  `exports` and `imports`
* refactor(html)!: the module's exports are assigned individually rather than as an object literal. An object literal
  emits as an anonymous const, which makes `SafeString` unreachable as a type — every one of the 72 references to it
  across the rendering modules failed to resolve. Same keys, same values, same module shape at runtime
* refactor(capture): `PERSISTED_FIELDS` is assigned to `CaptureStore` rather than to `module.exports`, which is the
  same object; as a declaration the previous form produced an export assignment alongside a named export
* refactor(capture): the domain separator in the capture-token hash is written `\u0000` rather than as a literal NUL
  byte in the source. The same character and the same hash — but a literal NUL makes the whole file binary to git and
  grep, so it produced no diffs and matched no searches
* fix(types): `renderPage`'s inline closure-style annotation in `contentHandler`'s options, and the two route factories
  returning `function(Object, Object)`, are written in arrow syntax — the closure form emits a parameter with no name

## Version 0.3.1

License change only — no functional code changed.

* chore(license): relicense package from `GPL-3.0-or-later` to `Apache-2.0`. See `LICENSE` and `NOTICE`
* docs(license): update every source file's license header to the Apache-2.0 notice

## Version 0.4.0

Requires `@ti-engine/web-framework` 1.38.0, which stopped minting a CSRF token on every page view (CA-166).

* fix(content-routes): mint the CSRF token only when a page renders a form that needs it. `context.csrfToken` is read through the framework's `request.csrfToken()` on first use, and remembered. A page with a capture form gets its token and is marked per-session, as before; every other page mints nothing and stays shareable. It used to copy `request.session.csrfToken`, which the framework now leaves unset for an anonymous visitor, so a capture form would have rendered without a token and been refused on submit. Three route-level tests; the capture case fails against 0.3.1's route.
* fix(web-content.js): fetch a CSRF token before the first submission. The account menu's sign-in form read the token from the `ti-xsrf-token` cookie at submit time, and a first-time visitor on a shared-cached page no longer has one, so it now asks `GET /csrf-token` first when the cookie is missing. Verified in real Chromium: the sign-in passes the CSRF check, where the 0.3.1 client is refused with 403 against web-framework 1.38.0. Against an older framework the cookie is always present, so the extra request never happens. Web-content 403 to 406 tests.
* fix(content-routes): make a page per-session whenever `context.csrfToken` hands out a token (CA-166). Found by CodeRabbit. The getter minted on first read but left marking the page per-session to the renderer, and only the capture form's renderer did it, so a custom `renderPage` that embedded the token without calling `markPerSession()` would have sent one session's token out with public cache headers, to every visitor a CDN served the page to. The getter now marks the response itself when it returns a token. A read that finds no token leaves the page shareable. 2 tests: the forgetful renderer, which fails on the unfixed route, and the read with no token. Web-content 406 to 408 tests.

## Version 0.5.0

Cloudflare Turnstile on the capture form (CA-352). Drawing the widget needs `@ti-engine/web-framework` 1.45.0, whose
Content-Security-Policy can admit its frame.

* feat(capture): **a capture is verified with Cloudflare Turnstile before it is stored.**
  - **What was wrong.** `POST /capture` stored whatever passed the framework's CSRF check. A CSRF token stops a forged
    cross-site post, not a script that loads the page first and posts back what it was given. The capture form is a
    site's one public write, and the Boris Khan site's domain is already being scanned by bots.
  - **New module, `capture/turnstile.js`.**
    - `publicTurnstile` gives the widget its public half: the site key and a theme, never the secret.
    - `resolveTurnstile` decides once, at mount, what to do:
      - `off`: neither half is configured, and nothing changes.
      - `on`: both halves, and every submission is verified.
      - `misconfigured`: one half without the other, and every submission is refused. That is visible, where accepting
        unchecked behind a widget that looks like protection is not.
    - `verifyTurnstileToken` asks `siteverify` with the secret and the token alone, and no IP. It fails closed: a
      missing or overlong token, an unreachable, slow or garbled `siteverify`, a failed check, and a token minted for
      another action are all refused.
  - **`mountCaptureRoutes` and `captureHandler` take `turnstile: { siteKey, secret }`.** A submission is verified
    before `store.submit`. A refusal redirects as `?capture=error`, like any failed capture, and logs Cloudflare's
    error codes at WARNING. A misconfiguration is logged once, at mount, at ERROR, and the site keeps serving.
  - **`renderCapture` draws the widget when the context carries a site key.**
    - The widget goes inside the form, before the submit button, with `data-action="capture"`, so its token is submitted
      with the form.
    - Cloudflare's script follows the form once per page, with the response's nonce. Under `strict-dynamic` a tag without
      one is dropped, and the renderer reports that through `reportProblem`.
  - **`mountContentRoutes` and `mountHomeRoute` take `turnstile`, and copy only the public half into every render
    context they build, the 404 page's included.** A site can configure the key and the secret as one object, and a
    context that any template can print never sees the secret. The 404 handler copies its options into its context,
    so the secret is stripped where those options are built (found by CodeRabbit).
  - **Evidence.** `test/capture-turnstile.test.js` adds 24 tests:
    - With the routes, the renderer and the content route reverted to 0.4.0, 11 of them fail: every one about the
      endpoint, the form or a render context.
    - The two about unchanged behaviour (nothing configured stores as before, and draws nothing) pass on both.
    - The other 11 test the new module itself.

    Web-content goes from 408 to 432 tests.

## Version 0.5.1

* fix(routes): **`robots.txt` carries the same shared-cache policy as the sitemap and the feed** (CA-357).
  - **What was wrong.** `mountContentRoutes` sends `/sitemap.xml` and `/rss.xml` with
    `public, max-age=0, s-maxage=3600`, and `/robots.txt` with no policy at all. A cache that stores only what a response
    permits keeps nothing for a response like that, and the Cloudflare Worker in front of the Boris Khan site's container
    is such a cache. So every crawler's `robots.txt` request reached the container, and woke it if it was asleep: one
    did, at 11:33 UTC on 2026-10-02.
  - **What changed.** `robots.txt` gets the sitemap's policy, for the sitemap's reason: it changes only with the
    deployment, as the sitemap's link and the indexing switch do. A switch of `allowIndexing` therefore reaches a shared
    cache within the hour, as the sitemap's already did.
  - **Evidence.** `test/feeds.test.js` mounts the routes and requires the one policy on all three documents. It fails
    on 0.5.0, at `/robots.txt`, which has no `Cache-Control`. Web-content goes from 432 to 433 tests.

## Version 0.5.2

* build(deps): the October dependency updates (CA-480):
  - `express` ^5.2.1 → ^5.3.0;
  - `markdown-it` ^15.0.0 → ^15.0.2.

  No source changed. All 433 tests pass on the new versions.

## Version 0.5.3

* build(deps): `markdown-it` ^15.0.2 → ^15.0.3, for two denial-of-service advisories fixed in 15.0.3 (CA-562).
  - **CVE-2026-111758** (CVSS 7.5): a link reference definition whose label or title is never closed is parsed in
    quadratic time, with default options. Affects 15.0.0 to 15.0.2.
  - **CVE-2026-111766** (CVSS 3.7): repeated unterminated inline HTML constructs are parsed in quadratic time, but only
    with `html: true` or the commonmark preset. `content/markdown.js` renders with `html: false`, so it cannot trigger
    here.
  - **Why a release, when installs already got 15.0.3.** The range `^15.0.2` resolves to 15.0.3 on a fresh install,
    but it still admits 15.0.2, and a consumer's lockfile can keep that. Debricked's check flagged the declared range
    on Belleal/ti-engine#219.
  - **Exposure was low.** Web-content renders the site's own authored markdown, not visitor input, so only an author
    could have supplied the input the first advisory needs.

  No source changed. All 433 tests pass on 15.0.3.

## Version 0.5.4

* fix(routes): **the admin area stays protected whatever the case of its path** (CA-573). `PUBLIC_EXCEPT_ADMIN` compared
  case-sensitively while Express routes case-insensitively, so `/ADMIN/config/...` was declared public and reached the
  admin routes past the framework's sign-in check, stopped only by their own role check (401, measured). It ignores
  case now.

## Version 0.5.5

* build(deps): **Node 22 or newer**, to match the framework it runs on (with web-framework 1.66.1). `engines.node`
  moves from `>=20.12.0` to `>=22.0.0`, because web-framework 1.66.1 takes Helmet 9, which requires Node 22, and this
  package's `@ti-engine/web-framework` range is `*`, so an install on Node 20 now resolves a framework it cannot run
  on. No source changed.
