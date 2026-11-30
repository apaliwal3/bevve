# bevve mobile

The bevve frontend uses Expo SDK 58, React Native 0.88, React 19, TypeScript 6
and Expo Router. It has an English interface, a navy/purple theme, and four tabs:
**Explore**, **Drink prices**, **Rankings** and **Profile**.

## Prerequisites

- **Node.js 24.x, version 24.3 or newer**, and npm. Use this version for the
  frontend and backend, including the Node-based TypeScript tests.
- **Expo Go compatible with SDK 58** on the test phone. An incompatible Expo Go
  version cannot load this project. Xcode and Android Studio are not needed to
  open it on a physical phone through Expo Go.
- Internet on the computer and phone for tunnel mode, maps, remote images and
  any Supabase requests.
- An Expo account for the default Expo tunnel service. This is separate from
  a bevve/Supabase user account; demo browsing needs no Supabase account.

Check the Node version in the terminal you will use:

```sh
node --version
npm --version
```

If you already use nvm, `nvm install 24` followed by `nvm use 24` selects Node 24.
The two projects use separate npm installs; there is no root package to install.

## Setup and run on a phone

From the repository root:

```sh
cd mobile
npm ci
npx expo login
npx expo start --go --tunnel
```

**Use `npx expo start --go --tunnel` whenever you start this project's frontend
server.** `--go` selects Expo Go and `--tunnel` exposes the development server
through a tunnel. Both devices need internet; they can be on different networks.
The installed CLI uses Expo's tunnel service by default. Sign in once with
`npx expo login`; use `npx expo whoami` to check the active Expo account. The app
configuration references the existing `bevve-team` project. If signed-tunnel access
fails, use the ngrok fallback in [troubleshooting](#troubleshooting).
See also the [Expo CLI guide](https://docs.expo.dev/more/expo-cli/#tunneling) and
`npx expo start --help` for the installed CLI's provider options.

1. Keep the terminal open while using the app. Wait for the server and QR code.
2. On iPhone, scan the current QR code with Camera and open it in Expo Go.
   On Android, use Expo Go's QR scanner. Use the new code after each restart.
3. Choose **Explore demo** to use fictional venues without a Supabase account, environment
   file or backend setup. If an account session was restored, log out from
   **Profile → Settings** first to return to the guest flow.
4. To use signed-in features, configure Supabase below and restart Expo.

Press **r** in the server terminal to reload connected clients. Press **Ctrl+C**
to stop the server. `npm start` by itself does not include this guide's flags;
`npm start -- --go --tunnel` is the equivalent npm-script form.

## Configure Supabase

The mobile app connects directly to Supabase. You do not run a local backend
HTTP server. For a fresh project, follow [backend setup](../bevve-backend/README.md#supabase-setup)
and apply migrations **001–009** in order before testing all account features.
For an existing project, verify which migrations are missing rather than rerunning
its existing schema.

In `mobile/`, create `.env.local` from the example if it does not already exist:

```sh
cp .env.example .env.local
```

If `.env.local` already exists, edit it instead of overwriting it. Set:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_KEY=sb_publishable_YOUR_KEY
```

Use the project **base URL**, without `/rest/v1`, `/auth/v1` or another service
path. Get the publishable key from the same Supabase project. The example values
must be replaced. These public values are embedded into the app; keep test-account
passwords, service-role/secret keys and database passwords out of this file.
Environment files are ignored by Git.

Stop Expo after editing the file, then restart:

```sh
npx expo start --go --tunnel
```

Without usable public configuration, demo browsing remains available and sign-in
reports that it is unavailable. A signed-in catalog failure shows loading/error
and retry states; it does not substitute guest fixtures.

## Authentication and password recovery

Enable email/password authentication in your Supabase project. Use **Create
Account** in the app or sign in with an existing account. If confirmation is
required, confirm the signup email before returning to **Sign In**. The database
trigger creates the user's profile; the app reads the actual saved username.

Native sessions persist through AsyncStorage and refresh while the app is active.
**Profile → Settings → Account → Log Out** ends this device's session. The web
session adapter uses memory, so it does not provide the same reload persistence.
Guest activity is never merged into a signed-in account.

**Change Password** in Settings requires the current password, a different new
password of at least six characters, and matching confirmation. Supabase's own
password policy can impose additional requirements. Guests see a sign-in message.

**Forgot password?** on Sign In and Sign Up sends a recovery email. Its link opens
`/recover-password`, verifies the recovery session, and accepts a new password
without the old one. To make this round trip work:

1. Open **Supabase → Authentication → URL Configuration**.
2. Set a Site URL appropriate for your environment, including signup-email landing
   behavior. Add recovery callbacks to **Redirect URLs** for the clients you use:

   | Client | Recovery callback |
   | --- | --- |
   | Installed/development app | `mobile://recover-password` |
   | Expo Go through the current tunnel | `exp://YOUR_CURRENT_TUNNEL_HOST/--/recover-password` |
   | Web | `https://YOUR_APP_HOST/recover-password` |
   | Local web preview | The exact local origin plus `/recover-password` |

3. For Expo Go, use the actual scheme, hostname and port of the current development
   URL shown by Expo, followed by `/--/recover-password`. The app uses
   `Linking.createURL('recover-password')`; update the allowlist when the tunnel
   address changes. The native `mobile://` callback belongs to installed builds.
4. Keep the recovery email template's `{{ .ConfirmationURL }}` link. Configure
   email delivery for the project and test with a real accessible account inbox.

See [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls).
Expired links offer a new request. `/reset-password` remains an alias for the
signed-in password-change screen; it is not the email-recovery callback.

## Data needed for account features

The [backend migration table](../bevve-backend/README.md#migrations) is the
complete setup reference. In particular:

| Feature | Required migration |
| --- | --- |
| Catalog, community opinions and saved impressions | 001–002 |
| Personal comparisons and rankings | 003 |
| Crowd reports, bathroom edits and price observations | 004 |
| Spoken-language suggestions and review | 005 |
| Private incidents and reviewed public summaries | 006 |
| Want to Try bookmarks | 007 |
| Pending language tags visible across accounts | 008 |
| Turkish language suggestions (`tr`) | 009 |

The optional seed creates three labeled sample venues and two drink servings.
The guest demo has its own four venues and three drinks; fixture UUIDs are not
backend IDs. Never match these datasets by venue or drink name. Administrators
can supply real bars and optional metadata in Supabase; missing metadata has an
unavailable state. See the [Milan CSV import guide](../data/milan-bars-50.README.md).

Moderation needs an account in the existing `private.moderators` allowlist;
see [moderator setup](../bevve-backend/README.md#moderator-setup). Ordinary accounts
cannot grant themselves access.

## Main user flows

- **Explore and map:** search and All/Nearby/Cheap/Quiet/Popular filters update
  cards and markers together. The map scrolls away with the cards; **Show map**
  returns to it. Marker popups open Bar Details. Leaflet/OpenStreetMap assets and
  remote photographs need network access. Guest map points are illustrative.
  Quiet uses the current crowd average below 3.0; Popular uses 3.0 or higher.
  These filters accept any recent contributor count and exclude unrated bars;
  the displayed crowd classification still requires three contributors.
- **Impressions and comparisons:** tap a bar's `+`, save an impression, then start
  comparisons when another experienced venue exists. A batch has at most three
  distinct opponents. Explicit picks save votes; skips and impression edits do
  not. Resume unfinished comparisons or explicitly start a new batch later.
- **Optional contributions:** open crowd, bathroom, price, spoken-language or
  safety cards, complete the ones you started, then tap **Save and finish**.
  Collapsing a card preserves its draft. Failed or uncertain writes retain their
  request details for retry; confirmed sections are not resubmitted.
- **Prices:** values use integer EUR cents and exact catalog drink/serving IDs.
  Forms accept €0.50–€100, with point or comma decimals. Each drink has its own
  field; changed prices append observations. The Drink prices tab compares latest
  prices cheapest first and supports pull-to-refresh for signed-in catalog data.
- **Spoken languages:** select one or more languages spoken by staff and bar goers,
  including Turkish. Submitted languages display **Not verified** until approved.
  Migration 008 shares pending codes without revealing contributor identities.
  Settings contains the user's suggestion history and moderator tools.
- **Profile and saved places:** Places Been counts one saved impression per venue;
  Want to Try uses independent bookmarks that remain saved after rating. Activity
  combines impressions, crowd, bathrooms and prices using real saved timestamps.
  Private reports, language history and moderation live in Settings.
- **Safety:** a private incident report does not require a saved impression.
  Only a separately written reviewed summary becomes public; raw descriptions
  and reporter identities do not appear on Bar Details. Guests keep demo reports
  in memory. A review is not independent verification.

Saved guest activity survives navigation and returning to Welcome, but clears on
full reload or account change. Confirmed account history restores after sign-in.
Unfinished comparison batches and unconfirmed requests are session state; they
reset on restart/sign-out. Unsaved drafts may be discarded when a form closes;
account private-incident drafts are kept for the current session.

Community opinions display the leading eligible sentiment or **Mixed opinions**
on a tie, with the opinion count. Zero opinions differs from unavailable data;
sample and guest venues do not show real community sentiment. Crowd classification
requires three distinct contributors within 45 minutes. Bathroom ratings keep
their own /5 scale, and raw personal Elo is hidden.

## Location and Nearby

For signed-in accounts, foreground location starts when the app becomes active.
Allow location permission to see approximate distances across Explore filters
and on Bar Details. Nearby includes real venues within **1 km**, sorted closest
first; the seed's sample venues are excluded. An empty Nearby list can therefore
be expected with only seeded data or while testing outside Milan.

Readings refresh every two minutes while active. Accepted fixes must have valid
coordinates, accuracy within 500 m and age below two minutes and 20 seconds;
acquisition times out after 20 seconds. Denied permission, disabled services and
insufficient precision have recovery/settings controls. Other filters remain usable.
Automatic polls do not show Explore's manual pull-to-refresh spinner.

Coordinates stay in device memory, are never uploaded to Supabase, and clear on
background/sign-out. The guest demo does not request location. Expo Go uses its
own native permission dialog; a custom app binary needs rebuilding after native
module or permission-configuration changes.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| `parseEnv is not a function`, engine warnings or Node syntax errors | Switch the active terminal to Node 24.3+ within 24.x, verify `node --version`, then rerun `npm ci`. |
| Expo command fails from the repository root | Run it from `mobile/`, after installing that directory's dependencies. |
| Cannot create a signed tunnel URL | Run `npx expo login`, check `npx expo whoami`, and verify access to the configured Expo project. Use the explicit ngrok fallback below if needed. |
| Missing ngrok helper when using the fallback | Accept Expo's prompt or install `@expo/ngrok` globally, then rerun the fallback command. |
| Tunnel times out or closes | Check internet/VPN/firewall access, stop Expo, restart with `npx expo start --go --tunnel`, and scan the new QR code. Check [Expo status](https://status.expo.dev/), or [ngrok status](https://status.ngrok.com/) for the fallback. |
| Phone opens an old or unreachable project URL | Keep the current server running and use its current QR code. |
| Incompatible Expo Go version | Install an Expo Go version compatible with SDK 58. |
| Stale bundle after config or environment changes | Stop the server, then use the cache-clearing command below. |
| Sign-in unavailable or Auth requests fail | Check `.env.local`, replace placeholders, use the base project URL and correct publishable key, then restart Expo. For invalid credentials, also check email confirmation. |
| Missing RPC/table, bookmarks fail, or Turkish cannot save | Check the migration table and apply missing migrations in order to the configured Supabase project. |
| No Nearby bars | Allow foreground location/services and test within 1 km of a real `is_demo = false` venue with correct coordinates. |
| Map or photos do not load | Check internet access; these resources are separate from the bundled fonts and Welcome image. |
| Recovery link opens the wrong destination | Update Supabase's redirect allowlist for the current Expo URL and request a new email. |

If the default Expo tunnel is unavailable, select ngrok explicitly:

```sh
npm install --global @expo/ngrok
npx expo start --go --tunnel ngrok
```

The ngrok helper is only needed for this fallback. It is separate from the app's
runtime dependencies. Keep the Expo Go launch flag and scan the newly generated
QR code; update recovery redirects if the hostname changes.

Clear the Metro cache while retaining the required launch flags:

```sh
npx expo start --go --tunnel --clear
```

Install new app packages with `npx expo install PACKAGE_NAME` to resolve versions
for this SDK. Use app config/plugins for native settings; `ios/` and `android/`
are generated folders. The Expo Go path above does not require generating them.
If a new native module is absent from Expo Go, use a configured development build
and rebuild it after native changes. See the [SDK 58 reference](https://docs.expo.dev/versions/v58.0.0/).

## Validation

From `mobile/`, with dependencies installed and the supported Node version active:

```sh
npx tsc --noEmit
npm run lint
node --experimental-strip-types --test tests/*.test.mjs
```

Optional bundle/config checks:

```sh
npx expo export --platform ios --output-dir .expo/ios-export
npx expo config --type public
```

The export produces JavaScript and assets; it does not build or sign an
installable app. Node tests cover logic, contracts, stores, localization and
selected mocked native components. They do not verify native gestures, layout,
permissions, email delivery or hosted Supabase behavior.

### Device checklist

Start with `npx expo start --go --tunnel` and use the current QR code. Check guest
and account flows separately; use a test account for writes and password changes.

1. Confirm four tabs, stable bottom navigation, scrolling map/cards, search,
   filters, marker links and empty/missing-data states.
2. Save and edit impressions on several bars. Places Been counts each venue once;
   merely opening a venue, bookmarking or contributing does not add a visit.
3. Start/resume comparisons, skip one/all, rapidly tap a choice, close/reopen and
   restart. Only confirmed choices change rankings; retries add no duplicate votes.
4. Edit multiple prices and other optional cards, collapse/reopen them, then save
   once. Test incomplete fields, comma/point decimals, network failure, lost-response
   retry and account switching. Confirm already saved sections are not sent again.
5. Bookmark a bar, open Want to Try, remove it, and check counts/persistence after
   reload. Rating a saved bar must not remove its bookmark.
6. Submit Turkish and another language. Refresh Bar Details on another account:
   pending tags are unverified; approval/rejection updates them without exposing
   private history. Check moderator and ordinary-account access separately.
7. Submit a private incident, review it with a separate public summary, and check
   another account sees only the summary. Repeat with rejection and retry.
8. Sign in, reload, verify the username/session, then sign out/in. Check invalid
   credentials, confirmation, offline requests, password-change errors and email
   recovery in cold/warm app states with the current redirect URL.
9. Test location allowed/denied/blocked, services off, approximate/precise access,
   movement, timeout, foreground/background and account changes on a real venue.
10. Test Profile activity order, Settings disclosures and pull-to-refresh on
    Explore, Drink prices, Rankings, Profile, saved lists and Bar Details.
11. Verify Back and edge-swipe navigation from each tab through a venue, prices,
    another venue and back; test direct links without existing history.
12. On a small phone and a phone with a camera cutout, check keyboard, safe areas,
    largest accessibility text, VoiceOver and Reduce Motion. Address/hours and
    contribution labels must wrap without covering actions.

## Source organization

| Path | Purpose |
| --- | --- |
| `src/app/` | Expo Router routes and root providers |
| `src/app/(tabs)/` | Four primary tab routes |
| `src/components/` | Shared native UI and tab navigation |
| `src/features/` | Screens, providers, repositories, stores and selectors |
| `src/fixtures/` | Fictional guest venues and drink catalog |
| `src/constants/` | Theme, fonts, colors and spacing |
| `src/localization/` | Typed copy and number/date/currency formatting |
| `src/types/` | Venue presentation types |
| `tests/` | Node-based tests and native component harnesses |
| `assets/` | Fonts, imagery and platform icon placeholders |
| `../shared/` | Contracts used by both projects; watched by Metro |

Secondary routes include `/bars/[barId]`, `/prices`, `/places-been`, `/want-to-try`,
`/settings`, `/change-password`, `/forgot-password` and `/recover-password`.
`/prices` preserves the originating venue/drink context. `/compare` is a legacy
redirect to Rankings; it is outside the tab group and creates no new comparison.
`/reset-password` aliases Change Password; the retired profile-edit preview is gone.

The visible app name is **bevve**; the Expo slug and URL scheme remain `mobile`.
The current config references the existing `bevve-team` cloud project. Full profile
editing/avatar uploads are not implemented. App icons still use starter artwork;
see the [asset inventory](assets/README.md). See the
[copy guide](src/localization/README.md) for adding UI messages and venue languages.
