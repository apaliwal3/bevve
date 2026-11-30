# bevve

bevve is a Milan nightlife discovery app built with Expo, React Native and
TypeScript. Users can explore bars, compare drink prices, save places, record
impressions and build personal rankings. The interface is English-only.

The frontend is in `mobile/`. Supabase provides authentication and the database;
`bevve-backend/` contains its migrations, TypeScript services and checks. There is
no separate backend HTTP server to start.

## Start the frontend

Install **Node.js 24.x, version 24.3 or newer**, with npm, and an **Expo Go version
compatible with Expo SDK 58** on your phone. Use the same Node version for both
projects. Check your active version with `node --version`.

From the repository root:

```sh
cd mobile
npm ci
npx expo login
npx expo start --go --tunnel
```

Use **`npx expo start --go --tunnel`** to start the frontend development server.
Keep that terminal running, scan its current QR code with the iPhone Camera, and
open the link in Expo Go. Both devices need internet; tunnel mode lets them use
different networks. On Android, scan the QR code from Expo Go.

The installed CLI uses Expo's tunnel service by default, so sign in to your Expo
account first; `npx expo login` is a one-time step per local login session.
For a signed-tunnel URL or access error, use the
[frontend tunnel troubleshooting](mobile/README.md#troubleshooting), which includes
an explicit ngrok fallback.

Choose **Explore demo** to try the app without a Supabase account or
configuration. Maps and remote photographs still need internet. To use real
accounts, follow the connected setup below.

## Enable signed-in features

1. Set up the Supabase project using the [backend guide](bevve-backend/README.md#supabase-setup).
   A fresh database needs migrations **001–009**, applied in order. For an existing
   project, apply only missing migrations after checking its deployment state.
2. In `mobile/`, copy `.env.example` to `.env.local` if that file does not already
   exist. Fill in the project's base URL and publishable key:

   ```dotenv
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   EXPO_PUBLIC_SUPABASE_KEY=sb_publishable_YOUR_KEY
   ```

3. Restart from `mobile/` with `npx expo start --go --tunnel` after changing the
   environment file. These values are bundled into the frontend. Account passwords,
   service-role keys and database credentials belong outside the mobile config.
4. Choose **Create Account** or **Sign In**. If email confirmation is enabled,
   confirm the email first, then return to Sign In. Configure recovery redirects
   using the [frontend authentication guide](mobile/README.md#authentication-and-password-recovery)
   to make **Forgot password?** work in your environment.

The database seed provides three fictional sample venues and two drinks. To add
real Milan bars, see the [CSV import guide](data/milan-bars-50.README.md).
Real venues need correct coordinates for Nearby results; sample venues are
excluded from real-distance filtering.

## What the app does

The four persistent tabs are **Explore**, **Drink prices**, **Rankings** and
**Profile**.

- **Explore:** search by name or neighborhood, filter venues, use the map, open
  Bar Details and bookmark places. Signed-in Nearby results use foreground device
  location and real venues within 1 km.
  Quiet includes current crowd averages below 3.0; Popular includes averages of
  3.0 or higher. Both exclude venues without a current crowd rating.
- **Drink prices:** compare the same catalog drink and serving across venues,
  cheapest first. Pull down to reload signed-in prices. Price submissions live
  in a bar's `+` contribution form.
- **Venue contributions:** save or edit an impression, optionally compare it
  with other experienced bars, and contribute crowd reports, bathroom reviews,
  prices, spoken languages or a private incident report. Completed optional edits
  share one **Save and finish** action.
- **Rankings:** only explicit pairwise choices affect personal rankings.
  Impressions, bookmarks, skipped comparisons and other contributions add no votes.
- **Profile:** Places Been counts distinct saved impressions; Want to Try opens
  saved bookmarks. Activity shows impressions, crowd reports, bathroom reviews
  and price observations. Settings contains password/logout actions, language
  suggestion history, private incident history and role-gated moderation tools.

Venue languages describe staff and bar goers. The shared catalog includes Turkish;
account submissions require migration 009. Migration 008 shares pending language
codes across accounts as **Not verified**, while keeping author history private.
Approved languages become associations; rejected suggestions stop contributing
pending tags.

## Guest and account data

| Behavior | Guest demo | Signed in |
| --- | --- | --- |
| Venue catalog | Four fictional fixtures | Supabase catalog, including labeled sample rows |
| Saved activity and bookmarks | Memory for this app session | Confirmed records persist to the account |
| Location | Fictional demo distances; no device request | Foreground permission and on-device distances |
| Language suggestions | Local pending suggestions | Saved suggestions and moderator review |
| Incidents | Local demo reports | Private reports; only separate reviewed summaries are public |

A full reload or account change clears guest activity. Returning to Welcome alone
keeps the current guest session. Guest activity is never uploaded or merged into
an account. Native authentication sessions persist through AsyncStorage; logout
ends this device's session. Device coordinates stay in memory and are not uploaded.

Community opinions count each user's latest eligible impression and display the
leading sentiment, with ties shown as mixed. Real zero opinions differs from
unavailable data; guest and sample venues do not claim real community sentiment.
Crowd classification requires three distinct recent contributors within 45 minutes.
Prices are observations, and moderation does not independently verify safety.

## Repository map

| Path | Purpose |
| --- | --- |
| [mobile/](mobile/README.md) | Frontend installation, configuration, commands and device checks |
| [bevve-backend/](bevve-backend/README.md) | Supabase setup, migrations, services and database checks |
| `shared/` | Portable data contracts, validators and repository helpers |
| [data/](data/milan-bars-50.README.md) | Milan venue import and source records |
| [mobile/assets/](mobile/assets/README.md) | Bundled fonts, imagery, provenance and icon placeholders |
| [mobile/src/localization/](mobile/src/localization/README.md) | Typed interface copy, formatting and venue-language labels |

There is no root `package.json`. Install dependencies separately in `mobile/` and
`bevve-backend/`; each has its own npm lockfile. Metro already watches `shared/`.

## Validate changes

From `mobile/`, after `npm ci`:

```sh
npx tsc --noEmit
npm run lint
node --experimental-strip-types --test tests/*.test.mjs
```

For backend checks, from the repository root:

```sh
npm --prefix bevve-backend ci
npm --prefix bevve-backend run check
npm --prefix bevve-backend test
```

Local tests need no Supabase credentials and do not change a hosted project.
They cover application logic and PostgreSQL behavior with an Auth shim; device
rendering, real email delivery and hosted API behavior need separate checks.
See [frontend validation](mobile/README.md#validation) and
[backend validation](bevve-backend/README.md#validation).

## Contributing

Keep app code in `mobile/`, share portable contracts through `shared/`, and make
database changes through new numbered migrations. Run the relevant checks and
try changed screens on a device, including larger text, keyboard and safe areas.
Describe behavior changes, validation and remaining limitations in the pull request.
