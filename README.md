# AllCrew

AllCrew (`allcrewapp.com`) helps parents, coaches, studio owners, and troop or group leaders coordinate schedules, sub-group practices, costume and gear checklists, and conflict-free 1-on-1 sessions. It covers youth sports, performing arts (dance, cheer, theater), and clubs such as Boy Scouts.

Coaches and leaders use AllCrew at no charge. Parents on the Free tier can belong to 1 organization, link 1 child, view that group's schedule, and complete that child's checklists. **AllCrew Pro** is the RevenueCat entitlement `"pro"` at **$6.99/month** or **$59.99/year**, with a **7-day free trial**.

The founder is colorblind and needs readable type. Mobile screens use near-black text on white, 18px body copy, and an icon next to every text label. Selection is shown with weight, underline, and the word "Selected", not with color alone.

## Architecture

```
features/          Gherkin specifications (the business rules)
apps/api/          Cloudflare Worker + D1
  src/domain/      Scheduling, entitlements, and conflict rules
  src/index.ts     Worker entrypoint
  migrations/      D1 schema
  tests/           Cucumber steps that call the domain
apps/mobile/       Expo app for iOS and Android
```

The domain service is the source of truth. Cucumber loads `features/*.feature` and drives `AllCrewService` through an in-memory store, so the rules run without Cloudflare. The Worker uses the same service with a D1 store (`apps/api/src/domain/d1-store.ts`) behind the HTTP API.

Conflict rules:

- Posting a private session holds the **coach** and the **room**. Overlaps are refused. A session that starts when another ends does not overlap.
- Booking refuses a second private session for the same **child**.
- The same **driver** on two overlapping sessions is saved and flagged.
- The family timeline flags overlapping commitments for one child, and shows the driver on private sessions.

Grok's connector marketplace, Claude Connectors, and ChatGPT Connectors share one Streamable HTTP server at `https://mcp.allcrewapp.com/mcp`. OAuth 2.1 discovery (`/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server`), dynamic client registration, and PKCE (`S256`) are the same for each product. The tool catalog marks reads with `readOnlyHint` and marks bookings and packing as non-destructive mutations. A missing, expired, or revoked token gets HTTP 401 and the protected-resource challenge. Parents need the `"pro"` entitlement before a companion tool runs. Coaches and leaders can read schedules for organizations they lead without Pro. Booking a private session or marking a checklist item packed calls the same domain methods as the app.

## How Gherkin drives development

1. Describe the observable outcome in `features/`.
2. Run `npm run test:bdd`. A new scenario fails until a step and the domain agree.
3. Change the domain in `apps/api/src/domain/`, then re-run the suite.
4. Keep step text in business language. The steps translate words like "Dance/Cheer Studio" into the API's `dance_cheer_studio` key.

| Spec | What it locks |
| --- | --- |
| `features/auth_and_roles.feature` | Signup, login, coach/leader vs parent, organizations, 6-character invite codes, linking a child |
| `features/events_and_subgroups.feature` | Major events, routines, patrols, sub-groups, positions, practice times |
| `features/checklists.feature` | Gear, costume, uniform, and packing lists with per-child completion counts |
| `features/private_sessions.feature` | Open slots, bookings, coach/room/child conflicts, driver flags |
| `features/family_timeline.feature` | Multi-child chronological schedule, conflict flags, driver visibility |
| `features/subscriptions.feature` | Free tier limits, the `"pro"` entitlement, prices, and the 7-day trial |
| `features/ai_companion_mcp.feature` | One Streamable HTTP MCP server for Grok, Claude, and ChatGPT at `https://mcp.allcrewapp.com/mcp`, with OAuth 2.1 discovery, PKCE, dynamic registration, tool safety annotations, Pro gating, family scoping, and the same conflict rules |

## Commands

Install once from the repository root:

```bash
npm install
```

Run the BDD suite (this does not need a Cloudflare account):

```bash
npm run test:bdd
```

Run the Worker HTTP tests against an in-memory D1 binding:

```bash
npm run test:http
```

Typecheck the API and the Expo app:

```bash
npm run typecheck
```

Regenerate Worker binding types after editing `apps/api/wrangler.toml`:

```bash
npm run types -w @allcrew/api
```

API (local Worker + local D1). Production D1 is the free-tier database `allcrew-db` (`e9d0c7c1-74e7-4d31-b82e-c6ba9a283b3b`), bound in `apps/api/wrangler.toml` and served at `api.allcrewapp.com`.

```bash
npm run migrate:local
npm run dev:api
```

Set the RevenueCat webhook secret when purchases should be authorized. The value stays out of the repo:

```bash
npx wrangler secret put REVENUECAT_WEBHOOK_AUTH
```

Mobile (iOS and Android, bundle id `com.allcrewapp.mobile`):

```bash
npm run start:mobile
npm run ios --workspace @allcrew/mobile
npm run android --workspace @allcrew/mobile
```

`ios` needs macOS. Android needs a device or emulator. Expo Go can load the shell; RevenueCat purchases need a development build because `react-native-purchases` is native code.

Set `EXPO_PUBLIC_REVENUECAT_API_KEY` to the public SDK key when you are ready to talk to RevenueCat. Without it, the paywall explains that purchases are not configured and still shows the `"pro"` prices.

## API sketch

`GET /health` checks D1 with `SELECT 1` and returns `{ ok: true, service: "allcrew-api", db: "connected" }`. `GET /v1/offering` is public. `POST /v1/webhooks/revenuecat` applies the `"pro"` entitlement. If `REVENUECAT_WEBHOOK_AUTH` is set, the request must send that value as `Authorization` or `Authorization: Bearer <secret>`. Other routes send `Authorization: Bearer <token>` from `POST /v1/login`. Responses include CORS headers for mobile and web clients.

Organization types: `dance_cheer_studio`, `sports_team`, `scout_troop`, `club`.

Account roles: `coach` (coach/leader) and `parent`. Passwords are salted SHA-256 for this starter. Move to a password KDF before production. When `REVENUECAT_WEBHOOK_AUTH` is configured, the webhook grants `"pro"` only if that secret matches.

## Accessibility

`apps/mobile/src/theme/tokens.ts` is the UI token source: 18px body, 16px tab labels, 56px touch targets, `#0B1220` on `#FFFFFF`, and icons paired with text. The app stays on the light theme so contrast does not depend on the device appearance.
