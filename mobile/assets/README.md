# bevve assets

The app bundles its fonts, Welcome photograph and platform icon files. Guest
venue photographs load from remote URLs. No separate asset download is needed
after installing the repository dependencies.

## Fonts

The theme loads DM Sans for body text and Manrope for headings/branding through
`expo-font`. The bundled files are:

- `fonts/DMSans-Regular.ttf` and `fonts/DMSans-Bold.ttf`.
- `fonts/Manrope-Bold.ttf` and `fonts/Manrope-ExtraBold.ttf`.

The recorded source is the [Expo Google Fonts collection](https://github.com/expo/google-fonts/tree/master/font-packages).
Keep the included SIL Open Font License 1.1 notices with redistributed files:
[DM Sans notice](fonts/DMSans-OFL.txt) and [Manrope notice](fonts/Manrope-OFL.txt).
Theme font names are defined in [`theme.ts`](../src/constants/theme.ts) and loaded
by the [root layout](../src/app/_layout.tsx).

## Photographs

The Welcome image is referenced by [`welcome.ts`](../src/fixtures/welcome.ts).
Guest venue URLs are in [`venues.ts`](../src/fixtures/venues.ts). These fictional
venue associations do not identify the photographed businesses or imply endorsement.

| Use | Storage | Recorded source |
| --- | --- | --- |
| Welcome | `images/welcome-nightlife.jpg`, 1200 × 1810 JPEG | [Unsplash CDN](https://images.unsplash.com/photo-1791485910633-65eb38133d34) |
| Luna Rossa | Remote | [Unsplash CDN](https://images.unsplash.com/photo-1546847596-b6c8086514d0) |
| Basso Club | Remote | [Unsplash CDN](https://images.unsplash.com/photo-1744928869793-3908b4649ad6) |
| Nottetempo | Remote | [Unsplash CDN](https://images.unsplash.com/photo-1707208097739-e3bdf439acb2) |
| Violet Room | Remote | [Unsplash CDN](https://images.unsplash.com/photo-1764270720089-63e2a918b51f) |

**Photo provenance and redistribution rights remain unverified for all five
images.** The repository records CDN URLs, but no confirmed photographer,
original photo page or asset-specific license grant. The bundled Welcome bytes
have not been independently matched to their recorded CDN source.

These remain provisional demo images. Before public distribution, record the
original page, creator, applicable license and any required permissions for each.
The [general Unsplash License](https://unsplash.com/license) does not establish
that an individual file is covered. Remote venue photographs need internet unless
cached; the Welcome image and fonts load locally. Signed-in venue photos come
from each database bar's optional `image_url`, separate from these guest fixtures.

## App branding and icon configuration

The in-app wordmark is rendered by [`logo.tsx`](../src/components/logo.tsx) with
bundled fonts. Platform icon files still contain starter artwork.

| Configuration in [app.json](../app.json) | Current asset |
| --- | --- |
| General `icon` | `images/icon.png` |
| `ios.icon` override | `expo.icon/` Icon Composer bundle |
| Android adaptive foreground/background | `images/android-icon-foreground.png` and `images/android-icon-background.png` |
| Android monochrome icon | `images/android-icon-monochrome.png` |
| Web favicon | `images/favicon.png` |

Approved branding still needs a square 1024 × 1024 opaque PNG master with no
baked-in rounded corners, or an approved Icon Composer `.icon` bundle for iOS,
plus Android adaptive/monochrome artwork and a web favicon. Update every relevant
platform override: changing the general PNG alone leaves the iOS override in place.

Restart Expo after changing app configuration. An installed development/release
app needs a new native build to update its native icon/name; opening the project
in Expo Go does not rename Expo Go itself. Follow the
[SDK 58 icon configuration](https://docs.expo.dev/versions/v58.0.0/config/app/#icon)
and the [frontend startup guide](../README.md#setup-and-run-on-a-phone).
