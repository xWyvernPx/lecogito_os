---
title: 'Add GitHub and Google Login'
slug: 'github-google-login'
created: '2026-05-17'
status: 'ready-for-dev'
stepsCompleted: [1, 2, 3, 4]
tech_stack:
  - 'React 18.3'
  - 'TypeScript 5.8'
  - 'Vite 6.x'
  - 'Framer Motion 11.x'
  - 'Zustand 5.x'
  - '@tanstack/react-query 5.24'
  - 'Axios'
  - 'Vitest'
  - 'React Testing Library'
  - 'localStorage auth persistence'
files_to_modify:
  - 'features/system/components/LoginScreen.tsx'
  - 'features/system/login/components/AuthMethodView.tsx'
  - 'features/system/login/hooks/use-login.ts'
  - 'services/hooks/use-auth.ts'
  - 'services/api/auth.api.ts'
  - 'types/api.ts'
  - 'tests/features/system/login/use-login.test.ts'
  - 'tests/features/system/login/AuthMethodView.test.tsx'
  - 'tests/services/hooks/use-auth.test.ts'
code_patterns:
  - 'login screen uses a small view-state machine'
  - 'auth-method card already renders GitHub and Google buttons'
  - 'service hooks wrap AuthApi with React Query mutations'
  - 'email OTP flow remains the canonical success path today'
  - 'auth store persists LoginResponseDto to localStorage'
  - 'Axios interceptor injects bearer token and refreshes on 401'
  - 'UserProfile already supports github/google/email/local provider values'
test_patterns:
  - 'Vitest store tests reset Zustand state and mock localStorage'
  - 'RTL component tests render isolated UI and assert visible text'
  - 'renderHook is used for store-style hook coverage'
  - 'vi.fn is used to isolate API and service dependencies'
---

# Tech-Spec: Add GitHub and Google Login

**Created:** 2026-05-17

## Overview

### Problem Statement

The login UI already shows GitHub and Google actions, but the current hook still simulates social auth and never exchanges a real provider result with the backend. Email OTP is the only production login path, so GitHub and Google users cannot complete authentication or persist a valid session.

### Solution

Keep GitHub and Google inside the existing auth-method card, replace the simulated social handler with real frontend token-exchange flows, and have the backend verify provider credentials, auto-link existing accounts by email, and return the same `LoginResponseDto` used by email login so the auth store and OS session stay consistent.

### Scope

**In Scope:**
- Update the auth-method UI to show real GitHub, Google, and Email actions in the same card.
- Add provider-aware loading and error feedback during social sign-in.
- Add frontend API types and service methods for GitHub and Google token exchange.
- Update the login hook so provider success hydrates `useAuthStore` and the OS user profile from the backend login response.
- Define backend request/response contracts for provider exchange and account linking.

**Out of Scope:**
- New auth providers beyond GitHub and Google.
- Account settings or manual provider-linking screens.
- Logout, MFA, or profile-editing changes.
- Switching the app to cookie-based auth.

## Context for Development

### Codebase Patterns

- `LoginScreen` uses a small state machine (`USER_SELECT`, `AUTH_METHOD`, `EMAIL_FLOW`) plus `AnimatePresence` to swap between auth views.
- `AuthMethodView` already renders GitHub, Google, and Email actions inside one card, so the change is a wiring update rather than a new screen.
- `useLoginScreen` currently simulates social auth with `setTimeout`; email login already uses `useLogin` and `useVerifyToken` from the shared services layer.
- `services/hooks/use-auth.ts` wraps `AuthApi` with React Query mutations and invalidates the `me` query after login.
- `useAuthStore` persists the backend `LoginResponseDto` to localStorage, and `apiClient` reads that bearer token for subsequent requests.
- `useOSStore().login()` is the session handoff that moves the app from login to running after a user profile is available.
- `UserProfile` already supports `provider?: 'github' | 'google' | 'email' | 'local'`, so the OS session can keep provider provenance without a schema change.
- The current OpenAPI snapshot exposes email login, token refresh, and verify endpoints only; no OAuth/social login contract exists yet.
- Login-specific tests do not exist yet; nearby test style is store-first with isolated component tests and direct state resets.

### Files to Reference

| File | Purpose |
| ---- | ------- |
| features/system/components/LoginScreen.tsx | Root login overlay and screen switching between user select, auth method, and email flow. |
| features/system/login/components/AuthMethodView.tsx | Existing provider choice card that already renders GitHub, Google, and Email buttons. |
| features/system/login/components/EmailFlowView.tsx | Existing email OTP card; useful reference for loading/error treatment and card layout. |
| features/system/login/hooks/use-login.ts | Current login state machine; social auth is mocked here today. |
| services/hooks/use-auth.ts | React Query auth mutations; provider login should follow the same hook pattern as email login. |
| services/api/auth.api.ts | Email auth API layer; provider exchange methods belong here. |
| types/api.ts | Shared auth DTOs; add any provider exchange request/response types here. |
| features/os/stores/auth-store.ts | Persists access token, refresh token, and user after successful login. |
| features/os/stores/os-store.ts | Orchestrates the OS transition from login to running after a user session is available. |
| lib/api-client.ts | Adds bearer tokens from localStorage to all authenticated requests. |
| types/index.ts | Defines `UserProfile.provider`, which already supports GitHub and Google provenance. |
| tests/stores/auth-store.test.ts | Pattern reference for localStorage-backed Zustand store tests. |
| tests/stores/os-store.test.ts | Pattern reference for `renderHook`-based store tests and session transitions. |
| tests/features/apps/blog/blocks/Callout/block.test.tsx | Pattern reference for isolated RTL component tests with `vi.fn()`. |
| tests/setup.ts | Shared test harness setup and global mocks. |
| public/api/api-spec.json | Current OpenAPI snapshot; no OAuth/social login contract is exposed yet. |

### Technical Decisions

- Keep the provider choice inside the existing auth-method card instead of adding a new screen.
- Use frontend token exchange for both providers, not a cookie session, so the current token-based auth store and axios interceptor keep working.
- Backend should auto-link a social identity to an existing account when the verified email matches.
- Successful social login must return the same app auth payload as email login: access token, refresh token, and `UserDto`.
- Provider sign-in should be exposed through the shared auth service layer as React Query mutations, then flow through the same `useAuthStore.login()` and `useOSStore.login()` path as email auth.
- GitHub should accept an OAuth authorization result suitable for backend exchange, and Google should accept a credential or ID token that the backend can verify.
- The UI should keep provider actions in one card, disable competing actions during an in-flight provider request, and surface provider-specific errors inline.
- The backend API contract is missing today, so the implementation needs an OpenAPI update before the frontend can be fully wired.

### Dependencies

- GitHub OAuth app credentials and redirect URI registration.
- Google OAuth client ID and credential verification on the backend.
- Backend auth endpoints for provider exchange and account linking.
- Updated backend OpenAPI definition for the social login contract.

### Testing Strategy

- Render test for provider buttons plus loading and error states in the auth-method view.
- Hook test for provider exchange success, query invalidation, and session hydration.
- Store test coverage should continue to prove token persistence and OS transition behavior for the final auth payload.
- Manual smoke test for GitHub and Google sign-in alongside the existing email OTP flow.

### Notes

- The current social buttons are visual only; this change wires them to real auth.
- Keep the email login flow unchanged so the new providers can be added without destabilizing the existing OTP path.
- The GitHub button already has a brand icon, while the Google button currently uses a generic blue dot; the UI update should replace that with provider-specific treatment when wiring the real flow.

## Implementation Plan

### Tasks

- [ ] Task 1: Add the social login contract to the shared auth layer
  - File: `types/api.ts`
  - File: `services/api/auth.api.ts`
  - File: `services/hooks/use-auth.ts`
  - Action: define the provider login request shape, add a social-login API call, and expose a React Query mutation that invalidates the `me` query after success.
  - Notes: the backend contract should accept a provider enum plus the provider-issued credential/code, with optional `redirectUri` and `codeVerifier` when the flow needs them.

- [ ] Task 2: Replace the mocked provider flow in the login screen logic
  - File: `features/system/login/hooks/use-login.ts`
  - File: `features/system/components/LoginScreen.tsx`
  - Action: remove the `setTimeout` social-login mock, call the new social-login mutation, and hydrate both `useAuthStore` and the OS store from the returned login payload.
  - Notes: preserve the existing `USER_SELECT` / `AUTH_METHOD` / `EMAIL_FLOW` state machine and leave the email OTP path unchanged.

- [ ] Task 3: Update the auth-method card for real provider feedback
  - File: `features/system/login/components/AuthMethodView.tsx`
  - Action: give GitHub and Google provider-specific loading/error feedback, disable only the active provider while its exchange is in flight, and keep the email button as the fallback path.
  - Notes: retain the current one-card layout so provider choice stays beside email rather than becoming a separate screen.

- [ ] Task 4: Add coverage for provider auth and regressions
  - File: `tests/features/system/login/use-login.test.ts`
  - File: `tests/features/system/login/AuthMethodView.test.tsx`
  - File: `tests/services/hooks/use-auth.test.ts`
  - Action: verify provider login success, provider error/cancel handling, auth query invalidation, and provider button rendering/loading states.
  - Notes: mock `AuthApi`, `useAuthStore`, and localStorage-backed state the same way the existing store tests isolate persistence.

### Acceptance Criteria

- [ ] AC 1: Given the login overlay is open, when the user enters the auth-method view, then GitHub, Google, and Email actions render inside the same card with branded provider affordances and no new screen is introduced.
- [ ] AC 2: Given the user starts GitHub or Google sign-in and the provider exchange succeeds, when the backend returns the login payload, then the frontend stores the tokens and user in `useAuthStore`, logs the user into the OS, and the app transitions to the running state.
- [ ] AC 3: Given the backend receives a verified provider credential whose email already exists in the system, when the social login completes, then the backend links to the existing account instead of creating a duplicate and returns that linked user in the auth response.
- [ ] AC 4: Given the provider exchange fails, expires, or is cancelled, when the user stays on the login screen, then the auth-method card clears loading state, shows an inline error message, and leaves the current login/session state unchanged.
- [ ] AC 5: Given the user chooses the email path instead of a social provider, when they submit and verify the OTP, then the existing email login flow still succeeds exactly as before and is not affected by the new provider code.
- [ ] AC 6: Given a successful social or email login response, when the auth store persists it, then `apiClient` continues to read the bearer token from localStorage and authenticated requests keep using the existing interceptor behavior.

## Additional Context

### Dependencies

- GitHub OAuth app configuration and redirect/credential origin registration.
- Google OAuth client configuration and backend credential verification.
- Backend auth contract for social login exchange, account linking, and a consistent `ApiResponse<LoginResponseDto>` response.
- Backend error semantics for invalid or expired provider credentials so the frontend can show a recoverable inline message.

### Testing Strategy

- Use `renderHook` for the social-login hook and auth mutation coverage, with `vi.mock` to isolate API and store dependencies.
- Use React Testing Library for the auth-method card so provider buttons, loading state, and inline errors are visible and testable.
- Keep store-style persistence assertions in the same style as the current auth-store tests, including localStorage mocks and state resets between cases.
- Manually smoke test GitHub, Google, and email login paths from the login overlay, including a cancelled provider flow and a backend error response.

### Notes

- The social buttons are currently visual only; the implementation should wire them to real provider exchange logic without adding another auth screen.
- The backend should auto-link provider identities by verified email and return the same auth payload shape used by email login so the frontend does not need separate session branches.
- If the provider flow returns a cancel or empty result, treat it as a recoverable no-op instead of clearing the current login state.

## Backend Contract

The frontend already expects a popup-based OAuth flow that starts on the backend, lands on a browser callback page, and then completes the app session through a backend exchange call. The backend should implement the following contract so the frontend can stay provider-agnostic.

### Endpoints

#### `GET /api/v1/auth/oauth/{provider}`

- Supported values for `{provider}`: `github`, `google`.
- Query params:
  - `redirectUri` - required. The browser should be sent back to this frontend URL after provider authorization completes.
  - `codeChallenge` - optional, only if PKCE is used.
  - `codeChallengeMethod` - optional, typically `S256`.
- Behavior:
  - Validate that `redirectUri` is allowed for the current environment.
  - Create a short-lived OAuth transaction record or signed state token.
  - Redirect the browser to the provider authorize URL.
  - Preserve enough server-side state to validate the follow-up exchange.

#### `GET /api/v1/auth/oauth/{provider}/callback`

- This is the provider redirect target if the backend is acting as the OAuth client.
- Behavior:
  - Validate provider state/nonce.
  - Capture the provider result.
  - Redirect the browser to the supplied frontend `redirectUri` with the provider result encoded as query params.
  - On error or cancel, redirect with `error` and `error_description`.

#### `POST /api/v1/auth/oauth/login`

- Request body:

```json
{
  "provider": "github",
  "code": "string",
  "credential": "string",
  "codeVerifier": "string",
  "redirectUri": "string"
}
```

- Request rules:
  - `provider` is required.
  - GitHub should use `code` and may use `codeVerifier` if PKCE is enabled.
  - Google should accept `credential` for an ID token flow, or `code` if the backend uses auth-code exchange.
  - `redirectUri` should be validated against the same allowlist as the start route.
- Response:
  - `200 OK` with `ApiResponseAuthTokenResponse`.
  - The payload must match the existing email login success shape: access token, refresh token, and `UserDto`.

### Data Model

Persist provider linkage so the same person can return through email or social login without creating duplicates.

- Store the provider name (`github` or `google`).
- Store the provider subject/user id from the identity provider.
- Store the linked local user id.
- Store the verified email returned by the provider.
- Store timestamps for creation, last login, and last linkage update.

### Linking Rules

- If the provider returns a verified email that already belongs to an existing account, link the provider identity to that account.
- If no account exists, create a new user and persist the social identity.
- If the provider email matches an existing account that cannot be linked automatically, return a recoverable conflict with a clear message.
- Never create a duplicate account for the same verified email/provider pair.

### Security Rules

- Reject unsupported providers.
- Reject missing or empty provider credentials.
- Reject expired, replayed, or invalid authorization codes.
- Reject state mismatches and unapproved redirect URIs.
- Reject unverified provider emails when the provider cannot prove ownership.
- Keep OAuth transaction state short-lived and one-time use.

### Error Semantics

- `400` for unsupported provider or malformed request.
- `401` or `403` for invalid, expired, or unverified provider results.
- `409` for account-link conflicts.
- `422` for disallowed redirect URI or state validation failure.
- The error body should include a user-safe message so the login card can show a recoverable inline error.

### OpenAPI Update

The current spec in `public/api/api-spec.json` still only exposes email login, refresh, and verify endpoints. It needs new OAuth paths plus the `SocialAuthRequest` and `AuthTokenResponse` schema references so the frontend contract stays aligned with the backend implementation.
