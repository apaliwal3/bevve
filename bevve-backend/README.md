# bevve backend

This directory contains bevve's Supabase/PostgreSQL schema, access policies,
database functions, TypeScript services and automated checks. The mobile app
connects directly to Supabase. There is **no backend HTTP server or `npm start`
command** in this package.

To start the frontend, follow [mobile setup](../mobile/README.md) and run
`npx expo start --go --tunnel` from `mobile/`.

## Install dependencies

Use **Node.js 24.x, version 24.3 or newer**, with npm, matching the frontend.
The scripts execute TypeScript directly with Node. From the repository root:

```sh
cd bevve-backend
npm ci
npm run check
npm test
```

These local checks need no environment file or hosted Supabase project. Each
project has its own `package-lock.json` and dependency install.

## Supabase setup

### Fresh project

1. Create a Supabase project and open its SQL Editor as the project administrator.
2. Run each file in `supabase/migrations/` **once, in numeric order, 001 through
   009**. Execute the complete file, including its transaction. The migration table
   below lists what each file enables.
3. Optionally run `supabase/seed.sql`. It creates three fictional sample venues,
   two exact drink servings and sample language associations using fixed IDs.
   Its conflict handling allows the seed to be rerun. It does not create users,
   crowd reports, safety summaries or real Milan bars.
4. Enable email/password authentication. Create an account through the mobile app
   and confirm its email if required by your Auth settings. The database trigger
   creates a profile. Configure Site URL, recovery redirects and email delivery
   using the [frontend authentication guide](../mobile/README.md#authentication-and-password-recovery).
5. Configure the frontend's public project URL/key. Configure this package's
   `.env` only if you want to run the hosted connection/API checks below.
6. Run the hosted SQL checks and device scenarios before relying on a new
   deployment. Local tests do not exercise hosted Auth, PostgREST or email delivery.

The seed is useful for the connection checks, which require nonempty venue and
drink catalogs. For real venue data, see the [Milan import guide](../data/milan-bars-50.README.md).
Only real `is_demo = false` venues with accurate coordinates participate in Nearby.
The seed's fictional coordinates do not provide real discovery results.

### Existing project

Check the project's applied migrations with its maintainer or deployment records,
then apply only missing files in order. Migrations are schema changes and are
not general-purpose scripts to rerun.

Earlier project notes record migrations 001–006 as deployed, with owner
confirmations on 22–23 November 2026. They do not establish today's deployment
state. Deployment of 007 has not been confirmed in these notes; 008 and 009 were
prepared locally without being deployed from this workspace. Verify the actual
project before applying changes. In particular, Turkish submissions require 009.

### Migrations

All paths below are relative to `supabase/migrations/`.

| File | Enables |
| --- | --- |
| [001_backend.sql](supabase/migrations/001_backend.sql) | Core tables, Auth profile trigger, row-level security, aggregates, price comparison and moderation |
| [002_catalog_impressions.sql](supabase/migrations/002_catalog_impressions.sql) | Catalog metadata, aggregate reads and private editable venue impressions |
| [003_personal_comparisons.sql](supabase/migrations/003_personal_comparisons.sql) | Retry-safe comparison votes with server-assigned owner/time |
| [004_venue_contributions.sql](supabase/migrations/004_venue_contributions.sql) | Retry-safe crowd/price submissions and private EUR price history |
| [005_language_suggestions.sql](supabase/migrations/005_language_suggestions.sql) | Private language suggestions, request receipts and moderator decisions |
| [006_account_safety.sql](supabase/migrations/006_account_safety.sql) | Retry-safe private incidents, review and public summaries |
| [007_saved_bars.sql](supabase/migrations/007_saved_bars.sql) | Private Want to Try bookmarks, unique per user/venue |
| [008_shared_pending_languages.sql](supabase/migrations/008_shared_pending_languages.sql) | Distinct pending language codes in the shared venue catalog |
| [009_turkish_language.sql](supabase/migrations/009_turkish_language.sql) | Turkish (`tr`) in suggestion constraints and submission validation |

## Configure hosted checks

From `bevve-backend/`, copy the example **only if `.env` does not already exist**:

```sh
cp .env.example .env
```

Edit the existing file when already configured. Set:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_KEY=sb_publishable_YOUR_KEY
TEST_EMAIL=your-confirmed-test-account@example.com
TEST_PASSWORD=your-test-account-password
```

Use the Supabase base project URL without a service path and the same project's
publishable key. The test account must exist and be confirmed when email
confirmation is enabled. Keep `.env` out of Git. Test credentials stay in this
package; do not copy them into `mobile/.env.local` or give them an `EXPO_PUBLIC_`
prefix. A service-role key bypasses access policies and is unsuitable for these
user-access checks or the mobile app.

The npm check scripts load `.env` through Node's `--env-file` option. The service
library itself takes configuration explicitly and does not load an environment file.

## Validation

Run commands from `bevve-backend/`.

| Command or script | Environment and effect |
| --- | --- |
| `npm run check` | Local TypeScript check; no hosted calls |
| `npm test` | Local logic/service tests and isolated PostgreSQL tests; no hosted calls |
| `npm run check:connection` | Uses `.env`; signs in and performs read-only application-data checks against the hosted project |
| `npm run check:impressions` | Uses `.env`; writes a sample impression, reloads it through a second session and edits it |
| `supabase/tests/*.sql` | Run complete files as administrator in SQL Editor; fixtures roll back on success/failure |

### Local checks

```sh
npm run check
npm test
```

The database tests use PGlite with a small Supabase Auth table/role shim. They
apply all nine migrations and the seed, exercise ownership and retry behavior,
check rollback, deliberately break policies to verify failures, and test pagination.
Turkish coverage includes submission/replay, cross-account pending display and
moderator approval. This validates PostgreSQL behavior locally, not the deployed
schema or the actual GoTrue/PostgREST services.

### Hosted connection check

```sh
npm run check:connection
```

With at least two venues and a drink, expect **27 passing checks**. The unchanged
seed supplies three venues and two drinks; a real populated project can have more.
The script reads profiles, catalogs, summaries, rankings and incident projections,
and verifies signed-out denial. It prints check labels/counts rather than account
records or credentials. Sign-out is local to the check client's session.

If it fails, first check `.env` names, the base URL, publishable key, account
confirmation, nonempty catalogs and the required migrations. A passing connection
check does not verify every feature's writes or moderation.

### Hosted impression write check

```sh
npm run check:impressions
```

Use a test account and an existing sample venue. The script saves an impression,
reloads it through another sign-in and edits the same row. It restores a previous
impression value if one existed; that restore is another write and does not restore
the original update timestamp. If there was no prior impression, it leaves one
sample impression on the test account. Other device sessions are not revoked.

### Hosted SQL checks

After applying the relevant migrations, open each file below in SQL Editor and
run the **entire file** as administrator. Their fixtures roll back; saving a
copy in the dashboard is optional. The repository files remain the source.

| File in `supabase/tests/` | Main coverage |
| --- | --- |
| [access.sql](supabase/tests/access.sql) | Ownership, protected columns, aggregates, moderation and anonymous restrictions |
| [catalog-impressions.sql](supabase/tests/catalog-impressions.sql) | Impression privacy/upserts, eligibility, catalog and exact-serving price contracts |
| [personal-comparisons.sql](supabase/tests/personal-comparisons.sql) | Required impressions, immutable votes, server identity/time and safe retries |
| [venue-contributions.sql](supabase/tests/venue-contributions.sql) | Crowd/price history, bathroom edits, currencies, servings and private reads |
| [language-suggestions.sql](supabase/tests/language-suggestions.sql) | Private suggestion history, duplicate requests, review and permissions |
| [account-safety.sql](supabase/tests/account-safety.sql) | Private reports, reviewed summaries and retry/ownership rules |
| [saved-bars.sql](supabase/tests/saved-bars.sql) | Bookmark ownership, uniqueness, removal and rating independence |

See [database scenarios](docs/database-checks.md) for account A/B/moderator checks
and [frontend device checks](../mobile/README.md#device-checklist) for native flows.
The historical notes record hosted read-only/impression checks on 22 November
2026 and owner-confirmed language/safety checks on 23 November. Rerun relevant
checks against the project you are using; those records are not a fresh audit.

## Use the service library

The exported factory name remains `createBarHopClient` for compatibility. Example
from a Node/TypeScript entry point in this directory, with environment values
already loaded:

```ts
import { createBarHopClient, authService, barsService } from './src/index.ts';

const client = createBarHopClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_KEY!,
  { auth: { persistSession: false } }
);

await authService(client).signIn(
  process.env.TEST_EMAIL!,
  process.env.TEST_PASSWORD!
);
const bars = await barsService(client).listBars();
```

Use a client scoped to the current user. A future HTTP server should create
separate authenticated clients per request. The mobile app already has its own
Supabase client, native session storage and refresh lifecycle in `mobile/src/lib/`
and `mobile/src/features/auth/`.

### Comparisons and contributions

`rankingsService(client).submitComparison(winnerBarId, loserBarId, requestId)`
requires saved impressions for both venues. Generate a UUID once for an explicit
choice and reuse it for retries. Confirmed votes are immutable; a new request ID
represents a new vote. Impressions and skipped comparisons do not affect Elo.

`submit_crowd_report(requestId, barId, level)` and
`submit_drink_price(requestId, barId, drinkId, priceCents)` derive the owner from
Auth. Repeated identical requests return the confirmed row; conflicting reuse
fails. Prices accept EUR values from 50 to 10000 cents and exact catalog serving
IDs. Corrections append observations. `get_my_drink_prices(offset)` returns only
the caller's EUR history in stable 500-row pages; raw price-table reads remain denied.
Bathroom edits upsert the owner's existing review and retain its row identity.

### Venue-language suggestions (migration 005)

`languagesService(client)` exposes `getMySuggestions()`,
`submitSuggestion({ id, barId, code })`, `getModerationQueue()` and
`moderateSuggestion(id, decision)`. Generate and retain each request UUID for
retries. With migration 009, the shared catalog supports English, Italian,
Spanish, French, German, Portuguese, Arabic, Japanese and Turkish.

Duplicate pending suggestions from the same account/bar/language coalesce.
Private receipts preserve request IDs even after review. Approval adds a language
with community evidence without overwriting an existing association. Rejection
publishes no association. Identical review retries succeed; conflicting decisions
fail. New requests after rejection keep earlier history.

Migration 008 adds distinct `pending_languages` to the venue catalog. These appear
as **Not verified** across accounts, separately from approved `languages`.
Approved associations suppress duplicate pending tags. Contributor identities,
suggestion IDs and review history remain private to the author and moderators.
Venue languages describe staff and bar goers and do not change the app interface.

### Private incidents and public summaries

`safetyService(client)` exposes retry-safe incident submission, own history,
moderation queues, review and published-summary reads. A report request contains
`{ id, barId, input: { category, description, occurred_at } }`. Retain the ID and
payload for retries; owner and timestamps come from the server.

Approval requires a separately supplied public summary; rejection requires no
public summary. Public projections omit reporter identity, private description
and original report ID. Retrying an identical review creates no extra publication;
conflicting decisions or summaries fail. Moderator own-history reads still filter
by reporter, while the queue is separate. Reports and reviews affect no rankings.

### Password changes and recovery

`authService(client).resetPassword({ currentPassword, newPassword, confirmPassword })`
verifies the current password before updating the signed-in user's password.
The shared validator requires at least six characters, matching confirmation and
a different password; Supabase enforces its configured policy.

`requestPasswordRecovery(email, redirectTo)` sends an email without disclosing
whether the account exists. `completePasswordRecovery({ newPassword, confirmPassword })`
uses the account authenticated by the verified recovery link. It accepts no
caller-supplied account identity. Configure redirects as described in the
[frontend guide](../mobile/README.md#authentication-and-password-recovery).
Neither flow needs a new SQL migration.

## Moderator setup

After an account has signed up and been confirmed, a project administrator can
add its Auth user UUID in SQL Editor:

```sql
insert into private.moderators(user_id)
values ('YOUR_CONFIRMED_MODERATOR_AUTH_USER_UUID')
on conflict do nothing;
```

This allowlist controls language and incident review. Users cannot edit it from
the app. Moderators see separate queues in Settings; ordinary accounts retain
only their own private histories. Write public incident summaries without private
identifying details. The UI does not prefill a public summary from the report.

## Directory map and references

| Path | Purpose |
| --- | --- |
| `supabase/migrations/` | Ordered schema changes |
| `supabase/seed.sql` | Optional fictional catalog |
| `supabase/tests/` | Hosted SQL checks with fixture rollback |
| `src/services/` | Supabase service wrappers |
| `src/logic/` | Ranking and validation helpers |
| `src/lib/supabase.ts` | Client factory with explicit configuration |
| `tests/` | Local logic, mocked services and PostgreSQL tests |
| `connect.ts` | Hosted read-only application-data check |
| `check-impressions.ts` | Hosted sample-impression write check |
| [docs/architecture.md](docs/architecture.md) | Architecture and design details |
| [docs/database-checks.md](docs/database-checks.md) | Detailed integration scenarios |

Supabase references: [client initialization](https://supabase.com/docs/reference/javascript/initializing),
[row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
and [database functions](https://supabase.com/docs/guides/database/functions).
