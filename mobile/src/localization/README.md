# Interface copy, formatting and venue languages

bevve's running interface is **English-only**. The root `LanguageProvider`
provides English UI messages, number/date/currency formatters and app-owned
fixture-description formatting. It does not read saved interface-language state
or offer a language switch. Legacy `bevve.interface-language.v1` preferences,
including Italian, are ignored.

This directory also retains Italian dictionaries and pure language helpers for
compatibility/tests. They do not enable an Italian interface in the current app.
Native AsyncStorage is used separately for authentication sessions, not by the
active language provider.

## Use copy and formatters

In a React component:

```tsx
import { useTranslation } from '@/localization/language-provider';

const { t, format } = useTranslation();
const title = t('Profile');
const price = format.currency(650); // Input is integer cents: EUR 6.50.
const message = t('Back to {name}', { name: venue.name });
```

Keep names, neighborhoods and user-authored text unchanged. Translate surrounding
UI copy, and format stored numbers/dates at the presentation boundary. Only
app-owned fixture descriptions should use the fixture-description lookup.

## Add or change a UI message

1. Add the message key/value to [`en.ts`](en.ts). Translation keys and interpolation
   arguments are typed from this dictionary.
2. Add the matching key to [`it.ts`](it.ts), preserving placeholder names and plural
   variants. Both dictionaries must stay complete even with an English-only UI.
3. Use `t(...)` at the UI call site. If you rename a key, update every reference.
4. Run the typecheck and relevant localization tests from `mobile/`:

   ```sh
   npx tsc --noEmit
   node --experimental-strip-types --test tests/localization*.test.mjs tests/venue-localization.test.mjs tests/english-only.test.mjs
   ```

Use the [frontend setup guide](../../README.md) for Node/dependency installation
and `npx expo start --go --tunnel` to view changes on a phone.

## Venue spoken languages

Venue languages describe languages spoken by **staff and bar goers**. They are
venue data, independent of interface preferences. The supported suggestion list
is defined once in [`shared/language-contracts.ts`](../../../shared/language-contracts.ts)
and re-exported through [`contribution-catalog.ts`](../fixtures/contribution-catalog.ts).
It currently includes English, Italian, Spanish, French, German, Portuguese,
Arabic, Japanese and Turkish (`tr`).

[`venue-copy.ts`](venue-copy.ts) maps language codes to typed display labels.
To add another supported venue language:

1. Add its stable code/name to the shared catalog.
2. Add its display label to `venue-copy.ts` and both dictionaries.
3. Create a new backend migration extending the database suggestion constraint
   and submission RPC validation. Do not edit an already deployed migration.
4. Update affected tests and apply the migration to the target Supabase project
   before relying on signed-in submissions.

Turkish support uses [migration 009](../../../bevve-backend/supabase/migrations/009_turkish_language.sql).
The shared pending-language catalog uses migration 008. Suggestions display as
**Not verified** until approved; contributor history remains private. See the
[backend language guide](../../../bevve-backend/README.md#venue-language-suggestions-migration-005).
