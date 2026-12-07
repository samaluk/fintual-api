# Fintual HTTP capture (reverse-engineering notes)

This document describes what we observed when recording traffic with **agent-browser** (Chrome CDP, equivalent to DevTools Network). It contains **no secrets**; run [`bin/capture-fintual-har.sh`](../bin/capture-fintual-har.sh) locally with your own credentials to capture cookies and full bodies.

## Requirements

- **agent-browser ≥ 0.22** (older builds lack `network har start` / `network har stop`). Upgrade with `npm i -g agent-browser@latest` or Homebrew.
- `agent-browser install` for Chrome.

## Observed request chain (unauthenticated → login attempt)

1. **GET** `https://fintual.cl/f/sign-in/` — loads the Next.js app; the SPA issues GraphQL probes as below.
2. **POST** `https://fintual.cl/gql/` — operations such as `IntercomUserHash`, `CurrentUser` with JSON body `{ operationName, variables, query }`. **401** when there is no session (`ApiError::Unauthorized`).
3. **POST** `https://fintual.cl/auth/sessions/initiate_login` — JSON body:

   ```json
   { "email": "<string>", "password": "<string>" }
   ```

   Request headers included:

   - `Content-Type: application/json`
   - `Referer: https://fintual.cl/f/sign-in/`
   - `User-Agent`: Chromium (HeadlessChrome in automation)

   On **invalid credentials**, response was **401** and we did **not** see `Set-Cookie` in the capture (session not established).

   On **success with e-mail 2FA**, response is typically **201** with a body such as `{"message":"Login initiated"}`.

4. **POST** `https://fintual.cl/auth/sessions/finalize_login_web` — after the user receives the e-mail code, JSON body:

   ```json
   { "email": "<string>", "password": "<string>", "code": "<6-digit string>" }
   ```

   Reuse the **`Cookie`** header from the session established by **GET** sign-in and **`initiate_login`** (often includes `_fintual_session_cookie`). Use `Referer: https://fintual.cl/f/sign-in/`, `Origin: https://fintual.cl`, `Accept: application/json`.

5. **POST** `https://fintual.cl/gql/` — same shape as in [`src/fintual/provider.ts`](../src/fintual/provider.ts): `operationName: "GoalInvestedBalanceGraphDataPoints"`, variables `goalId`, `timeIntervalCode`. **401** without a valid session.

## What you must capture locally (success + 2FA)

Use **Preserve log** in Chrome DevTools Network, or **`network har start` … `har stop`** in agent-browser, so requests are not dropped when the app navigates after 2FA.

### Checklist after a headed capture

- [ ] **GET** `https://fintual.cl/f/sign-in/` — any **`Set-Cookie`** (e.g. `_fintual_session_cookie`).
- [ ] **POST** `.../auth/sessions/initiate_login` — status **201** (2FA path) or **200** (if no 2FA), response **`Set-Cookie`** if any.
- [ ] **POST** `.../auth/sessions/finalize_login_web` — URL, JSON body, request cookies, response status and **`Set-Cookie`** for the logged-in session.
- [ ] **POST** `https://fintual.cl/gql/` for `GoalInvestedBalanceGraphDataPoints` with **200** and data.
- [ ] Whether **`localStorage` / `sessionStorage`** holds extra tokens (`agent-browser storage local`).

## Programmatic follow-up in this repo

### Cookie scope with Effect 4.1

The HTTP session uses Effect's URL-scoped cookie array. It preserves the
server's `Domain`, `Path`, `Secure`, and expiry semantics rather than widening
cookies to make them reach unrelated paths. A cookie without `Path` on
`/f/sign-in/` is scoped to `/f/sign-in` and will not reach `/auth/sessions/`
or `/gql/`. A session intended for all three paths needs `Path=/`.

The regression fixtures explicitly model root-scoped session cookies and
path-scoped 2FA challenge cookies; they also verify that missing paths and
unrelated domains do not leak cookies. These are protocol scenarios, not a
claim about Fintual's authenticated response headers.

An unauthenticated HTTP probe on 2026-11-02 returned 200 for `/f/sign-in/`
and `/`, and 401 for a `CurrentUser` query on `/gql/`, with no `Set-Cookie`
headers in any response. This does not establish authenticated cookie scope.
The successful-login capture checklist above remains necessary to verify the
real session attributes; record cookie names and attributes only, never values.

- [`src/fintual/performance.ts`](../src/fintual/performance.ts) — the `FintualPerformance` service: sign-in → optional Gmail IMAP 2FA → GraphQL ingestion, then fold, validate, and persist the performance snapshot.
- [`src/fintual/provider.ts`](../src/fintual/provider.ts) — the provider-owned HTTP session: ephemeral cookie jar and browser-header requests against Fintual.

**Note:** Node `fetch` may not receive `Set-Cookie` from Fintual/Cloudflare in some environments. If HTTP login fails, compare cookies in a HAR with a manual browser login.

## HAR output location

Captures are written to **`tmp/fintual-capture.har`** (the `tmp/` directory is gitignored). Do not commit HAR files; they can contain cookies and PII.

## Repo helpers

| File | Role |
|------|------|
| [`bin/capture-fintual-har.sh`](../bin/capture-fintual-har.sh) | `vp run capture:har` — HAR start, sign-in (from `.env` Fintual fields via [`bin/load-fintual-env-for-capture.mjs`](../bin/load-fintual-env-for-capture.mjs)), optional pause for 2FA, in-page GQL eval from [`bin/fintual-gql-eval-fragment.mjs`](../bin/fintual-gql-eval-fragment.mjs) + [`bin/fintual-goal-performance.graphql`](../bin/fintual-goal-performance.graphql), HAR stop. |
| [`src/fintual/performance.ts`](../src/fintual/performance.ts) | `FintualPerformance`: sign-in + `initiate_login` + optional `finalize_login_web` + Goal Performance Data requests, then fold → validate → write. |
