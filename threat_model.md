# Threat Model

## Project Overview

VyayamPulse is a public fitness-tracking application with a React web client, an Expo mobile client, and a Python FastAPI backend deployed under `/api`. The backend manages Replit OIDC login, session issuance, workouts, workout sessions, admin analytics, and AI-assisted workout suggestions. The TypeScript Express package in `artifacts/api-server/src/` is not the primary production API; the deployed runtime is the Python service started by `artifacts/api-server/start.sh`.

## Assets

- **User accounts and sessions** — Replit-authenticated user identities, server-side session IDs, and mobile bearer tokens. Compromise allows impersonation and access to a user's saved workouts and session history.
- **Workout and session data** — workout plans, exercise selections, set logs, notes, and history. This is user-private application data and can also reveal behavioral patterns.
- **Administrative capability** — admin-only stats and user-management routes under `/admin`. Compromise gives elevated visibility into all users and the ability to grant admin privileges.
- **Application secrets and integrations** — Replit OIDC configuration and OpenAI/Replit AI integration credentials used by the backend.
- **Guest identifiers** — guest cookies and guest-owned workout state. These are lower-sensitivity than authenticated accounts, but still define ownership boundaries that the server must enforce.

## Trust Boundaries

- **Browser/mobile to FastAPI API** — all client input is untrusted. The API must authenticate and authorize every access to user-owned or admin-only data.
- **FastAPI to SQLite database** — the backend has direct read/write access to all stored workouts, sessions, favorites, and users. Broken authorization or injection at the API layer exposes the full dataset.
- **FastAPI to Replit OIDC** — login and callback flows cross an identity-provider boundary. Redirect targets, state handling, and token processing must not let attackers steal sessions or impersonate users.
- **FastAPI to external AI service** — AI suggestion endpoints send user-provided workout context to an external model provider and must not expose secrets or allow abuse that meaningfully harms availability or data confidentiality.
- **Public vs authenticated vs admin** — public exercise browsing and login coexist with authenticated workout/session routes and admin routes. These boundaries must be enforced server-side, never by client behavior alone.
- **Production vs dev-only code** — `artifacts/mockup-sandbox/`, build scripts, and the lightweight TS Express health server are normally out of scope unless production routing or imports prove they are reachable.

## Scan Anchors

- Primary production API: `artifacts/api-server/main.py`, `artifacts/api-server/auth.py`, `artifacts/api-server/database.py`
- Production web client: `artifacts/vyayampulse-web/src/`
- Production mobile auth handoff: `artifacts/vyayampulse-mobile/hooks/useAuth.ts`
- Highest-risk areas: OIDC login/callback, server-side session issuance, `/admin/*`, `/workouts*`, `/sessions*`
- Dev-only areas usually skipped: `artifacts/mockup-sandbox/`, mobile build scripts, TS Express health-only server files

## Threat Categories

### Spoofing

The application trusts server-side session IDs stored in a web cookie or presented as a mobile bearer token. The backend must only mint sessions after a legitimate OIDC exchange, must bind redirects to approved destinations, and must never expose issued session IDs to attacker-controlled endpoints or URI schemes.

### Tampering

Workout plans, sessions, set logs, favorites, and profile changes are all attacker-controlled inputs. The backend must validate them and must reject any attempt to modify records that are not owned by the current authenticated user or current guest identity.

### Information Disclosure

Workout/session history and admin analytics are not public data. Endpoints that load workouts, sessions, custom exercises, or admin data must scope results to the current principal and must not leak other users' records when an attacker guesses IDs.

### Denial of Service

Public API endpoints, especially login and AI-assisted routes, are exposed on a public deployment. The service should avoid designs that let unauthenticated callers trigger disproportionate CPU, database, or third-party API cost, though only production-reachable abuse with real impact should be reported as vulnerabilities.

### Elevation of Privilege

The most important privilege boundary is between anonymous/regular users and admins, plus the ownership boundary between one user's records and another's. Admin assignment must not depend on race-prone first-user bootstrapping in a public environment, and every non-public route must enforce authorization server-side before performing reads or writes.