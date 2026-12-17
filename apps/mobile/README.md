# AllCrew mobile

Expo app for iOS and Android. It uses `https://api.allcrewapp.com` when `EXPO_PUBLIC_API_URL` is not set.

## Quickstart

From the repository root:

```bash
npm install
cd apps/mobile
npx expo start
```

- iOS Simulator: press `i` (macOS with Xcode)
- Android emulator or device: press `a`
- A phone with Expo Go: scan the QR code

Sign up as a coach/leader or a parent. The health row should read **API Connected**.

To point at the production API explicitly:

```bash
EXPO_PUBLIC_API_URL=https://api.allcrewapp.com npx expo start
```

Do not set `EXPO_PUBLIC_REVENUECAT_API_KEY` for Expo Go. **Start 7-day free trial** calls `POST /v1/entitlements/trial` and unlocks AllCrew Pro on that parent account. Set the public SDK key only in a development build when store purchases should load. Without the key, `react-native-purchases` stays unloaded so Expo Go can open the app.

## What this phone remembers

Group schedules, private sessions, checklist completion, entitlements, and the family timeline come from the API. The API does not list a user's organizations, children, sub-groups, or checklists, so this phone saves the ones you create, join, or open. A parent who already belongs to a group can enter the same 6-character invite code again. A checklist created on another phone opens from the checklist id shown to the coach. A child created on another phone is assigned with the child id shown on the parent's Family tab.
