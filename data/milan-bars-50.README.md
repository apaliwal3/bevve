# Milan bar import

This directory contains **50 distinct real venues in Milano, Italy**, researched
on **25 November 2026**. Use the import CSV to populate bevve's Supabase catalog;
use the source CSV to inspect the research behind each row.

| File | Use |
| --- | --- |
| [milan-bars-50.csv](milan-bars-50.csv) | Import into `public.bars`; contains only database columns |
| [milan-bars-50.sources.csv](milan-bars-50.sources.csv) | Research and coordinate references; do not import directly into `bars` |

## Before importing

Set up Supabase using the [backend guide](../bevve-backend/README.md#supabase-setup).
The CSV's columns match the schema introduced by migrations 001–002; later
migrations add app features without changing this import format. A fresh project
should receive all current migrations, 001–009, for the full app.

Use a project administrator or another account with catalog-write privileges.
The mobile app's ordinary authenticated role can read bars but cannot import them.
This is an **initial insert**, not an upsert: IDs are generated on each import,
so importing the same file again can create duplicate venues.

## Import with Supabase Table Editor

1. Open the intended project's Table Editor and select **`public.bars`**.
2. Choose its CSV import action and upload **`milan-bars-50.csv`**.
3. Map headers to the same-named columns. Keep blank optional fields as SQL NULL.
   Do not add an ID column; PostgreSQL generates `id` and `created_at`.
4. Review and import the 50 rows once. Check that names, coordinates, NULL metadata
   and `is_demo = false` were stored as expected.
5. Sign in to the mobile app and pull down on Explore to refresh the catalog.
   Nearby requires permission and a device fix within 1 km of a real venue.

If you already imported this dataset, reconcile existing rows by their stable
IDs before applying changes. Do not deduplicate by address alone: MAG I Navigli
and Backdoor43 are separate venues at the same address; BOB and BOB - The Other
Side are separate adjacent venues.

## Import columns

The file is UTF-8 CSV with standard quoting, one header and 50 data rows:

```text
name,address,latitude,longitude,is_demo,area,city,vibe,image_url,opening_hours_label,is_popular
```

| Column | Contents |
| --- | --- |
| `name` | Public venue name, distinguishing branches |
| `address` | Published street address, postal code when established, city and country |
| `latitude`, `longitude` | Reviewed map coordinates in decimal degrees |
| `is_demo` | `false` for every venue |
| `area` | Map neighborhood/quarter for the reviewed location |
| `city` | Milano |
| `vibe`, `image_url`, `opening_hours_label` | Blank/NULL because these details were not consistently established |
| `is_popular` | `false`; research does not assign popularity |

Explore's Popular filter uses the current crowd average (3.0 or higher),
independently of this stored editorial flag. Quiet uses averages below 3.0.

Blank metadata means unavailable, not a claim that a venue lacks that attribute.
Optional photos, vibe and hours can be populated later by a catalog administrator.
The source file includes contact/category fields outside the app's schema.

## Coordinates and provenance

Coordinates were reviewed against venue names and researched addresses. The
selected points comprise 40 venue map points, six host-hotel points, three
verified address/entrance points (Deus Café Isola, Mio Lab and Morgan's Milano),
and one publisher pin for Bar Nico corroborated by another published coordinate.
Similar-name businesses, out-of-city results and street-center matches were rejected.

These points support approximate discovery distances, not surveyed GPS precision.
Hotel/entrance points identify a building; rooftop floors are not encoded.

OpenStreetMap coordinate data: **© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)**,
under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
The original Nominatim lookups used a single-threaded, cached, one-time process
below one request per second; see the [usage policy](https://operations.osmfoundation.org/policies/nominatim/).
Bar Nico's pin came from [TuttaMilano](https://www.tuttamilano.it/bar-nico-milano-49510)
and was corroborated by [The Direct Index](https://directindex.org/r/barnicomilano.com).

## Read the source file

Match import and reference rows by their unique `name` values. The source CSV
retains the original 15 research columns and adds coordinates, match type,
coordinate source/query URLs and coordinate research date. Additional source URLs
are separated by ` | `.

Forty-one rows use a venue/operator website as their primary source. Nine use a
tourism board, district guide, publisher, listing, event organizer or brand partner,
identified in `source_type`. Notes include hotel-bar access and entrance details.

The research date records consultation time, not publication time or a guarantee
of current operation. Known permanent closures found at research time were
excluded. Phone numbers and email addresses were not tested by contacting venues.
Blank reference cells indicate unavailable, unconfirmed or conflicting information.

## Recorded validation

The original dataset was imported into a temporary PostgreSQL database with
migrations 001–006. That check confirmed all 50 rows met constraints, generated
UUIDs/timestamps, kept blank optional metadata as NULL and passed the shared
mobile catalog decoder. That validation did not import data into hosted Supabase
or change application code. Refresh source details before treating them as current.
