import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const migration = readFileSync(new URL('../supabase/migrations/001_backend.sql', import.meta.url), 'utf8');
const seed = readFileSync(new URL('../supabase/seed.sql', import.meta.url), 'utf8');
const accessChecks = readFileSync(new URL('../supabase/tests/access.sql', import.meta.url), 'utf8');
const catalogMigration = readFileSync(new URL('../supabase/migrations/002_catalog_impressions.sql', import.meta.url), 'utf8');
const catalogChecks = readFileSync(new URL('../supabase/tests/catalog-impressions.sql', import.meta.url), 'utf8');
const comparisonMigration = readFileSync(new URL('../supabase/migrations/003_personal_comparisons.sql', import.meta.url), 'utf8');
const comparisonChecks = readFileSync(new URL('../supabase/tests/personal-comparisons.sql', import.meta.url), 'utf8');
const contributionMigration = readFileSync(new URL('../supabase/migrations/004_venue_contributions.sql', import.meta.url), 'utf8');
const contributionChecks = readFileSync(new URL('../supabase/tests/venue-contributions.sql', import.meta.url), 'utf8');
const languageMigration = readFileSync(new URL('../supabase/migrations/005_language_suggestions.sql', import.meta.url), 'utf8');
const languageChecks = readFileSync(new URL('../supabase/tests/language-suggestions.sql', import.meta.url), 'utf8');
const safetyMigration = readFileSync(new URL('../supabase/migrations/006_account_safety.sql', import.meta.url), 'utf8');
const safetyChecks = readFileSync(new URL('../supabase/tests/account-safety.sql', import.meta.url), 'utf8');

const savedBarsMigration = readFileSync(new URL('../supabase/migrations/007_saved_bars.sql', import.meta.url), 'utf8');
const savedBarsChecks = readFileSync(new URL('../supabase/tests/saved-bars.sql', import.meta.url), 'utf8');
const sharedLanguagesMigration = readFileSync(new URL('../supabase/migrations/008_shared_pending_languages.sql', import.meta.url), 'utf8');
const turkishLanguageMigration = readFileSync(new URL('../supabase/migrations/009_turkish_language.sql', import.meta.url), 'utf8');

async function database() {
  const db = new PGlite();
  // Supabase supplies these roles, auth table, and JWT helper in hosted projects.
  // This minimal shim exercises PostgreSQL RLS and RPCs, not GoTrue/PostgREST.
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select (nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'sub')::uuid;
    $$;
    grant usage on schema auth to anon, authenticated;
  `);
  await db.exec(migration);
  await db.exec(catalogMigration);
  await db.exec(comparisonMigration);
  await db.exec(contributionMigration);
  await db.exec(languageMigration);
  await db.exec(safetyMigration);
  await db.exec(savedBarsMigration);
  await db.exec(sharedLanguagesMigration);
  await db.exec(turkishLanguageMigration);
  await db.exec(seed);
  return db;
}

test('private incident submission, own status history, safe review retries and public summaries roll back cleanly', async () => {
  const db = await database();
  try {
    for (let run = 0; run < 2; run++) {
      const results = await db.exec(safetyChecks);
      assert.deepEqual(results.at(-1)?.rows, [{ result: 'Account safety checks passed. All test data was rolled back.' }]);
      for (const table of ['auth.users', 'public.incident_reports', 'public.published_incidents', 'private.incident_publications']) {
        assert.deepEqual((await db.query(`select count(*)::int n from ${table}`)).rows, [{ n: 0 }]);
      }
    }
  } finally { await db.close(); }
});

test('safety checks detect a broken report privacy policy and roll back failed private fixtures', async () => {
  const db = await database();
  try {
    await db.exec('alter policy incidents_read on public.incident_reports using (true)');
    await assert.rejects(db.exec(safetyChecks), /FAIL: other accounts cannot read private incident history/);
    assert.deepEqual((await db.query('select count(*)::int n from auth.users')).rows, [{ n: 0 }]);
    assert.deepEqual((await db.query('select count(*)::int n from public.incident_reports')).rows, [{ n: 0 }]);
  } finally { await db.close(); }
});

test('language submission, private history, moderator approval and replay pass with fixture rollback', async () => {
  const db = await database();
  try {
    for (let run = 0; run < 2; run++) {
      const results = await db.exec(languageChecks);
      assert.deepEqual(results.at(-1)?.rows, [{ result: 'Language suggestion checks passed. All test data was rolled back.' }]);
      for (const table of ['public.language_suggestions', 'private.language_suggestion_requests', 'auth.users']) {
        assert.deepEqual((await db.query(`select count(*)::int n from ${table}`)).rows, [{ n: 0 }]);
      }
    }
  } finally { await db.close(); }
});

test('language checks detect a broken privacy policy and roll back failed fixtures', async () => {
  const db = await database();
  try {
    await db.exec('alter policy language_suggestions_read on public.language_suggestions using (true)');
    await assert.rejects(db.exec(languageChecks), /FAIL: suggestion history is private to its owner/);
    assert.deepEqual((await db.query('select count(*)::int n from auth.users')).rows, [{ n: 0 }]);
    assert.deepEqual((await db.query('select count(*)::int n from private.language_suggestion_requests')).rows, [{ n: 0 }]);
  } finally { await db.close(); }
});

test('Turkish suggestions cross accounts without exposing history and follow approval and rejection', async () => {
  const db = await database();
  const a = '10000000-0000-4000-8000-000000000001';
  const b = '10000000-0000-4000-8000-000000000002';
  const moderator = '10000000-0000-4000-8000-000000000003';
  const bar = '10000000-0000-4000-8000-000000000004';
  const turkish = '10000000-0000-4000-8000-000000000005';
  const french = '10000000-0000-4000-8000-000000000006';
  const signIn = (owner: string) => db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: owner })]);
  const catalog = async () => (await db.query<{ venue: { languages: { code: string }[]; pending_languages: { code: string }[] } }>(
    "select venue from public.get_venue_catalog() where venue->>'id' = $1", [bar])).rows[0].venue;
  try {
    await db.exec(`
      insert into auth.users(id,email,raw_user_meta_data) values
        ('${a}','language-a@example.invalid','{}'),
        ('${b}','language-b@example.invalid','{}'),
        ('${moderator}','language-m@example.invalid','{}');
      insert into private.moderators(user_id) values ('${moderator}');
      insert into public.bars(id,name,address,latitude,longitude) values ('${bar}','Shared languages','Test address',0,0);
      set role authenticated;
    `);
    await signIn(a);
    await db.query('select public.submit_language_suggestion($1,$2,$3)', [turkish, bar, 'tr']);
    await db.query('select public.submit_language_suggestion($1,$2,$3)', [turkish, bar, 'tr']);
    await db.query('select public.submit_language_suggestion($1,$2,$3)', [french, bar, 'fr']);
    await signIn(b);
    assert.deepEqual((await db.query('select id from public.language_suggestions')).rows, []);
    let shared = await catalog();
    assert.deepEqual(shared.languages, []);
    assert.deepEqual(shared.pending_languages, [{ code: 'fr' }, { code: 'tr' }]);
    // A second contributor's matching suggestion must not create another tag.
    await db.query('select public.submit_language_suggestion(gen_random_uuid(),$1,$2)', [bar, 'tr']);
    assert.deepEqual((await catalog()).pending_languages, shared.pending_languages);
    await signIn(moderator);
    await db.query('select public.moderate_language_suggestion($1,$2)', [turkish, 'approved']);
    await db.query('select public.moderate_language_suggestion($1,$2)', [french, 'rejected']);
    await signIn(b);
    shared = await catalog();
    assert.deepEqual(shared.languages, [{ code: 'tr' }]);
    assert.deepEqual(shared.pending_languages, []);
    // Another account's still-pending Turkish history stays private and cannot
    // make the approved language appear twice or remain marked unverified.
    assert.deepEqual((await db.query('select language_code,status from public.language_suggestions')).rows,
      [{ language_code: 'tr', status: 'pending' }]);
    await db.exec('set role anon');
    await assert.rejects(db.query('select * from public.get_venue_catalog()'), /permission denied/);
  } finally { await db.close(); }
});

test('crowd, bathroom and price writes preserve ownership, history, serving identity and rollback', async () => {
  const db=await database();
  try {
    for(let run=0;run<2;run++){
      const results=await db.exec(contributionChecks);
      assert.deepEqual(results.at(-1)?.rows,[{result:'Venue contribution checks passed. All test data was rolled back.'}]);
      assert.deepEqual((await db.query('select count(*)::int n from public.crowd_reports')).rows,[{n:0}]);
      assert.deepEqual((await db.query('select count(*)::int n from public.bathroom_reviews')).rows,[{n:0}]);
      assert.deepEqual((await db.query('select count(*)::int n from auth.users')).rows,[{n:0}]);
    }
  } finally {await db.close();}
});

test('own-price history pages beyond 500 and excludes foreign owners and other currencies', async () => {
  const db=await database();
  try {
    await db.exec(`
      insert into auth.users(id,email,raw_user_meta_data) values
        ('10000000-0000-4000-8000-000000000001','history-a@example.invalid','{"username":"History A"}'),
        ('10000000-0000-4000-8000-000000000002','history-b@example.invalid','{"username":"History B"}');
      insert into public.drink_prices(bar_id,drink_id,price_cents,currency,submitted_by)
        select (select id from public.bars limit 1),(select id from public.drinks limit 1),650,'EUR',
          '10000000-0000-4000-8000-000000000001' from generate_series(1,501);
      insert into public.drink_prices(bar_id,drink_id,price_cents,currency,submitted_by)
        select (select id from public.bars limit 1),(select id from public.drinks limit 1),650,'EUR','10000000-0000-4000-8000-000000000002';
      insert into public.drink_prices(bar_id,drink_id,price_cents,currency,submitted_by)
        select (select id from public.bars limit 1),(select id from public.drinks limit 1),650,'USD','10000000-0000-4000-8000-000000000001';
      set role authenticated;
      select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001"}',false);
    `);
    const first=await db.query<{id:string;submitted_by:string;currency:string}>('select * from public.get_my_drink_prices(0)');
    const second=await db.query<{id:string;submitted_by:string;currency:string}>('select * from public.get_my_drink_prices(500)');
    assert.equal(first.rows.length,500);assert.equal(second.rows.length,1);
    assert.equal(new Set([...first.rows,...second.rows].map(row=>row.id)).size,501);
    assert.ok([...first.rows,...second.rows].every(row=>row.submitted_by==='10000000-0000-4000-8000-000000000001'&&row.currency==='EUR'));
    assert.deepEqual((await db.query('select * from public.get_my_drink_prices(0)')).rows,first.rows);
  } finally {await db.close();}
});

test('personal comparison requests are private, immutable and retry-safe, with rollback on repeat checks', async () => {
  const db = await database();
  try {
    for (let run = 0; run < 2; run++) {
      const results = await db.exec(comparisonChecks);
      assert.deepEqual(results.at(-1)?.rows, [{ result: 'Personal comparison checks passed. All test data was rolled back.' }]);
      assert.deepEqual((await db.query('select count(*)::int n from public.bar_comparisons')).rows, [{ n: 0 }]);
      assert.deepEqual((await db.query('select count(*)::int n from auth.users')).rows, [{ n: 0 }]);
    }
  } finally { await db.close(); }
});

test('the database migration, seed, and access checks run repeatedly without leaving test data', async () => {
  const db = await database();
  try {
    const before = await db.query('select count(*)::int n from public.bars');
    for (let run = 0; run < 2; run++) {
      const results = await db.exec(accessChecks);
      assert.deepEqual(results.at(-1)?.rows, [{ result: 'All access checks passed. Temporary users, records, and helpers were rolled back.' }]);
      assert.deepEqual((await db.query('select count(*)::int n from public.bars')).rows, before.rows);
      assert.deepEqual((await db.query('select count(*)::int n from auth.users')).rows, [{ n: 0 }]);
      assert.deepEqual((await db.query('select count(*)::int n from public.incident_reports')).rows, [{ n: 0 }]);
      assert.deepEqual((await db.query('select count(*)::int n from public.published_incidents')).rows, [{ n: 0 }]);
    }
  } finally { await db.close(); }
});

test('catalog and impression permissions, edits, aggregation and serving identity pass without retained fixtures', async () => {
  const db = await database();
  try {
    for (let run=0; run<2; run++) {
      const results = await db.exec(catalogChecks);
      assert.deepEqual(results.at(-1)?.rows,[{ result: 'Catalog and impression checks passed. All test data was rolled back.' }]);
      assert.deepEqual((await db.query('select count(*)::int n from public.venue_impressions')).rows,[{ n: 0 }]);
      assert.deepEqual((await db.query('select count(*)::int n from auth.users')).rows,[{ n: 0 }]);
    }
  } finally { await db.close(); }
});

test('catalog pages cover more than fifty venues without duplicates and keep a stable order', async () => {
  const db=await database();
  try {
    await db.exec("insert into public.bars(name,address,latitude,longitude,is_demo) select 'Page venue '||n,'Test address',0,0,true from generate_series(1,55) n; set role authenticated;");
    const first=await db.query<{venue:{id:string}}>('select * from public.get_venue_catalog(0)');
    const second=await db.query<{venue:{id:string}}>('select * from public.get_venue_catalog(50)');
    assert.equal(first.rows.length,50);assert.equal(second.rows.length,8);
    assert.equal(new Set([...first.rows,...second.rows].map(row=>row.venue.id)).size,58);
    assert.deepEqual((await db.query('select * from public.get_venue_catalog(0)')).rows,first.rows);
    assert.deepEqual((await db.query('select * from public.get_venue_catalog(100)')).rows,[]);
  } finally {await db.close();}
});

test('the access check detects a broken ownership policy and rolls back failed fixtures too', async () => {
  const db = await database();
  try {
    await db.exec('alter policy profile_read on public.profiles using (true)');
    await assert.rejects(db.exec(accessChecks), /FAIL: other profiles are private/);
    assert.deepEqual((await db.query('select count(*)::int n from auth.users')).rows, [{ n: 0 }]);
  } finally { await db.close(); }
});


test('saved bars enforce ownership, prevent duplicates, keep ratings separate and roll back fixtures',async()=>{
  const db=await database();
  try {
    for(let run=0;run<2;run++){
      const results=await db.exec(savedBarsChecks);
      assert.deepEqual(results.at(-1)?.rows,[{result:'Saved bar checks passed. All test data was rolled back.'}]);
      assert.deepEqual((await db.query('select count(*)::int n from public.saved_bars')).rows,[{n:0}]);
    }
    await db.exec('alter policy saved_bars_read_own on public.saved_bars using (true)');
    await assert.rejects(db.exec(savedBarsChecks),/FAIL: saved bars are private to their owner/);
    assert.deepEqual((await db.query('select count(*)::int n from public.saved_bars')).rows,[{n:0}]);
  } finally {await db.close();}
});
