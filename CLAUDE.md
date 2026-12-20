# Nodo CRM

Multi-company CRM. Each company operates on its own subdomain, with its logo,
its colours, its users and its profiles, and **never sees the others' data**.

## Where things live

A pnpm workspace. The Next app — and with it the database, the migrations, the
scripts and the messages — is `apps/web`, and **every path in this document is
relative to it** (`src/proxy.ts` is `apps/web/src/proxy.ts`). The mobile app
goes in `apps/mobile`, and code both of them use in `packages/*`.

The scripts run from the root as before (`pnpm dev -p 3100`, `pnpm test`,
`pnpm db:deploy`) and are passed to the app with `--filter web`. A one-off
script still runs from inside the app, because that is where `.env.local` is:
`cd apps/web && pnpm tsx --env-file=.env.local scripts/<name>.ts`. On Vercel the
project's *Root Directory* is `apps/web`.

**`packages/core`** (`@nodo/core/<path>`) holds what both apps need and touches
neither Next nor Prisma nor a DOM: permissions, zoned time, the intl options, the
brand colour maths, and the jobs rules both sides apply — who may touch what,
the file-type table, the calendar geometry, mention parsing. It ships TypeScript
source, not a build (`transpilePackages` in Next), and its tests run on their
own (`pnpm --filter @nodo/core test`). **`packages/messages`** is the two
message files, `@nodo/messages/<locale>.json`.

**`packages/tokens`** (`@nodo/tokens/<path>`) is the design system both apps
draw with: the colours (same names as always — `--panel`, `--brand-ink`,
`--status-*-text`), the type scale by role (`callout`, `title-2`…), radii,
spacing, shadows, touch targets and springs, with the values of the MasterX
Figma kit the interface is drawn from (Public Sans, its cool greys, its violet
as Nodo's own colour where no company's applies). The web's `src/app/tokens.css` is
**generated** from it (`pnpm --filter web tokens`) and `globals.css` imports it;
`tokens-css.test.ts` fails when the file is behind the package or edited by
hand. The app gets the same values as hex (`palette`, `colorVars` for
NativeWind's `vars()`, `nativeTheme`), because React Native has no OKLCH. The
company's colour is `brandVars` for both — `BrandTheme` on the web, the root of
the app — so `--brand-ink` is worked out by one function against each scheme's
real card. A test measures every text token against the grounds it is written
on, in both schemes, and lists the shortfalls that exist today with their value
(light `muted-foreground` on `muted`): a new one fails, and a fixed one fails
until it comes off the list. A rule moves into core when the
second app needs it, not before; until then it stays in `apps/web`.

## The app

`apps/mobile` is Expo (SDK 58) with Expo Router, for the people on site. It
never touches the database: everything goes through `/api/m/v1` (see "The
app's sign-in" below), with the token in the Keychain/Keystore
(`expo-secure-store`).

- **Run it** with `pnpm mobile` and open it in Expo Go — every native module it
  uses ships there. Push is the exception: Expo Go stopped receiving it in
  SDK 53, so it needs a development build (`eas build --profile
  development`, profiles in `eas.json`; `development-simulator` for the
  Mac's iOS simulator, no Apple account needed) served by `pnpm --filter
  mobile start:dev`; `start` stays on Expo Go (`--go`). `app.config.ts` adds
  Firebase's `google-services.json` to the Android build only once that file
  is in `apps/mobile` — naming a missing one fails the build — and it is
  committed; the FCM service account key goes to `eas credentials` and is
  ignored by git. `apps/mobile/.env.local` sets
  `EXPO_PUBLIC_API_URL` to the laptop on the LAN (`http://<ip>:3100`): a phone
  can't reach `localhost`, and `/api` skips the subdomain proxy, so the bare IP
  is enough. Without it the app talks to production.
- **Nodo CRM's mark is one geometry** (`@nodo/tokens/mark`, shared with the web's favicon): the N drawn as four
  nodes and three edges, the last node in lilac, on Nodo's violet. The
  icons and the splash are rendered from it by `pnpm --filter mobile brand`
  (`scripts/brand.ts`, resvg) into `assets/brand/` — the store icon, iOS's
  dark and tinted ones, Android's adaptive foreground and monochrome, the
  splash — and the app draws it with the same numbers (`NodoMark`,
  `NodoLockup` on the sign-in screens). The way in (`components/launch.tsx`,
  one Skia canvas; timeline and network pure in `lib/launch.ts`) holds the
  system's splash until it has drawn the very same frame over it; a network
  rises behind the mark — three white nodes to one lilac, as in the mark —
  a pulse runs along the N into the lilac node, and once the session is read
  the app opens from the mark outwards, a circle cutting the violet, the
  network and the mark away together. With reduced motion it only fades.
  The icons and the system's splash show in a build of our own, not in
  Expo Go.
- **One stack per state of the session** (`Stack.Protected` in
  `app/_layout.tsx`): signed out, the emailed code, choosing a company, and
  the tabs. Nothing redirects by hand, so no screen can be reached in the
  wrong state. The company opened is the last one chosen while it still
  works there, the only one if there is just one, otherwise asked
  (`pickCompany`).
- **`/me` brands and words it.** Its company's colour goes through the same
  `brandVars` as the web, into NativeWind's `vars()` at the root; its
  `locale` picks the messages — `@nodo/messages` through use-intl, next-intl's
  own core, so an ICU `plural` reads the same on both sides (Hermes gets
  `Intl.PluralRules` from a polyfill that installs only where it's missing).
  Before sign-in the phone's language decides. use-intl is typed with the
  messages, so a key that doesn't exist fails `tsc`; arguments aren't checked.
- **Classes mean what they mean on the web.** `tailwind.config.ts` extends
  `nativeTheme` from packages/tokens, so `bg-card`, `text-callout` and
  `rounded-xl` are the same tokens, and a rem is 16 on both sides
  (`inlineRem` in `metro.config.js`). Metro reads that config once, when it
  starts: a colour or size new to the tokens draws as nothing — no error,
  the class is just dropped — until it is restarted with `--clear`.
- **Public Sans, one file per weight.** Loaded at start (`useFonts`,
  `lib/fonts.ts`); neither platform picks a runtime font's weight from
  `fontWeight` — Android fakes a bold — so `components/text.tsx`'s `Text` and
  `TextInput` turn the weight a class sets into the file that draws it, and
  nested text inherits its parent's face through a context. A lint rule keeps
  React Native's own `Text` out of every other file. Cards take the kit's
  shadow as React Native's `boxShadow` (`cardShadow`, `lib/surface.ts`):
  NativeWind reads only a `box-shadow`'s colour and blur.
  The web's soft badges are `components/badge.tsx`, its segmented control
  `components/segmented.tsx`, and an option chosen in the company's colour
  takes `brandWash` — NativeWind can't put an opacity on a colour that is a
  variable.
  Dialogs are the app's own (`components/dialog.tsx`, `useDialog`): `confirm`
  and `choose` are awaited as `Alert.alert` was, but drawn with the kit —
  the system's can't be styled and on Android ignore Profile's light or
  dark. They are drawn over the app in its own tree, not in a `Modal`: on
  Android a `Modal` is a window of its own, laid out first without the
  navigation bar, and a sheet on its bottom edge jumped by the bar's height.
  The answer comes once the dialog has gone, so the camera opened from it
  never meets it half closed.
- **A screen loads as the shape of what is coming** (`components/skeleton.tsx`):
  rows, cards, sections, a detail, a form, Docs' tiles, the chat — and the
  way into a job as the web's branded "Preparing your job". A screen whose
  buttons hang on the job's permissions (`canOn`) waits for the job too, so
  a "+", a menu or a tick never appears after the rest has drawn.
  Pull to refresh spins only for a pull (`usePullRefresh`): a screen drawn
  from the cache asks the server again behind it, and tied to
  `isRefetching` the spinner showed over content that was already there.
- **The phone answers in the hand, in a few words** (`lib/haptics.ts`):
  `tap` for a small change, `select` for one of several, `lift` for a row
  picked up, `success` for what counts (a punch, a to-do done, a post out,
  a form saved), `warning` before a delete, `error` for a refusal. A write
  names its own in `meta: { haptic }` and the query client plays it when the
  server takes it; any refused write buzzes `error` (`meta.quiet` to keep a
  background one silent) — so no screen has to remember either.
- **TanStack Query, kept on the phone.** Every key starts with the company's
  slug, so switching company can't show the last one's jobs; the cache is
  persisted, so what was opened yesterday opens without signal; a 401 from
  anything signs the phone out; signing out clears it all.
- **Light or dark is the phone's, unless Profile says otherwise**
  (`lib/appearance.ts`): the choice goes through `Appearance.setColorScheme`,
  so `useColorScheme` and everything drawn from it follow with no other
  code aware of it. Header titles that don't depend on data are set in the
  company layout, not by the screen, so a screen still loading shows its
  name rather than its route's file name.
- **Push opens what it is about** (`lib/push.ts`): the phone registers its
  token after sign-in and on every start, a notice arriving while the app
  is open still shows and refreshes the bell, and a tap marks it read and
  opens its screen — switching to its company first. The web's `href` is
  turned into the app's screen by `appHref` (pure, tested), which the bell
  uses too; a lead or a quote has none and stays in the bell. Outside a
  build of our own (Expo Go, a simulator, no EAS project id)
  `expo-notifications` isn't even loaded.
- **Tabs follow the profile**: Jobs with `jobs.read`, Clock with
  `timeclock.punch`, the bell and Profile for everybody.
- **The clock decides on the phone and keeps the punch** (`lib/clock.ts`,
  `lib/punches.ts`). `/timeclock` hands over the jobs with their circles, kept
  with the rest of the cache, so `geofenceVerdict` answers inside or not with
  no signal; the GPS runs only while the Clock screen is on show
  (`useFix`). A punch goes into a queue on the phone the moment it is pressed
  — its time, fix, battery and its own `clientId` — and is sent in order
  until the server has it: from the tabs layout too, and whenever the app
  comes back to the front. The queue is per company **and per person**, so a
  phone handed over never sends the last person's punches. A refusal takes
  the punch off (and a clock-out that depended on it) and is said on screen;
  no signal leaves it for the next try. What the screen shows is the
  server's open shift with the queue laid on top (`clockState`). Consent is
  asked once per company before anything else.
- **In the pocket, the system watches the circle** (`lib/tracking.ts`, only
  in a build of our own). While a shift or travel is open, the job's circle
  and the nearest others (twenty at most, `regionsFor`) go to the system's
  geofencing, and background location records the track at the pace
  `samplingFor` sets. The tasks wake with nothing in memory, so the screen
  writes down the stretch, the circles, the rules and the language whenever
  the clock changes (`syncTracking`).
  - Leaving queues `LEFT` and shows a notice with "Going to another job" and
    "Work errand" on it.
  - Coming back queues `RETURNED`.
  - Arriving at another job schedules "Start on B?" for `switchMinutes`
    later; leaving it again cancels that notice.

  What to do with each crossing is pure (`reactTo`, in `lib/movement.ts`). It
  acts only on a change of what it last believed, because the system also
  reports the state it finds when the circles are handed over.
  - **Positions cross circles too** (`crossingsAt`), dated when recorded.
    On Android the system's word arrived only when the app was opened, a
    quarter of an hour late; the track is never more than five minutes
    behind. The system watches a hundred metres at least, so for a smaller
    job its "left" counts and its "entered" doesn't (`systemCrossingCounts`):
    the next position says whether they're back.
  - **One queue.** Events, travel and switches go in the punch queue, in
    order: travel takes its start from the departure, so the departure has
    to arrive first.
  - **Positions wait.** They go up in batches once no punch is waiting
    (`lib/pings.ts`).
  - **The screen** counts down while away and offers the switch when the
    fix is inside another job.
  - **Without "all the time"** the clock still works. The screen says what is
    lost: nothing knows when they left.
  - **The token** is readable after the first unlock, so a locked phone can
    still send a departure.
- **A job opens on its own permissions**, the list `GET /jobs/<id>` returns —
  a finished job's with the writes already off — so the app offers nothing
  the server would refuse. Its timeline is worded by the web's own
  `describeJobActivity`, moved to `@nodo/core/jobs/timeline` for it (the web
  re-exports it; a test holds core's lists of `JobActivityType` and
  `JobStatus` to the database's).
- **To-dos tick on press** (`useSetDone`): the list and the to-do move at once
  (`tickInLists`, pure and tested), the server is sent the state wanted, and a
  refusal puts them back and says why. Notes and comments are drawn from the
  stored HTML by a small walker over the web's fixed tag set
  (`components/rich-text.tsx`); editing notes sends them only if they
  changed, and warns first when the web had formatted them.
- **Photos go up from the phone straight to the store** (`lib/uploads.ts`),
  as from the web: `POST /jobs/<id>/uploads` hands out a token for one file
  and the phone PUTs the bytes, streamed from disk by `expo-file-system`.
  `put()` from `@vercel/blob/client` is not used — it leans on Node modules
  React Native lacks — so `blobPut` (`lib/upload-rules.ts`, tested) writes
  out the same request: the store's API version, the store id read off the
  token, the type the server chose. A photo is drawn again only when it's
  large or a HEIC (2560 px, JPEG stays JPEG, PNG becomes WebP), with a 480 px
  JPEG beside it; a video goes as it is. Documents come from Files
  (`expo-document-picker`) and go up untouched, with no cover drawn — the
  server's table decides whether the job takes them — while a photo chosen
  there is still treated as a photo (`pickedKind`). Files start going up
  when picked, so Send only waits for the ones still on their way; on a
  to-do's form, the ones already on it come off only when it is saved.
  Where there is room — Docs, a to-do's form, a post — they show as a list
  (`UploadList`): the batch on one line with its bar (`uploadSummary`, pure),
  and a row per file with its name, weight and where it stands, retried or
  taken off on its own; beside a message box they stay small tiles.
- **The chat polls while it is on screen** (`useChat`, every 5 s, an
  infinite query paged with `?before=`) and is drawn upside down so the
  newest sits by the box. A sent message shows at once, faded, and a refusal
  puts the words back; the `@` list matches the name the server matches on
  (`mentionName`: the name, or the whole address). Long-press deletes what
  `canDelete` allows.
- **The schedule is an agenda** (`agendaDays`, pure and tested): four weeks
  from today, paged by four, only the days with something on them. An event
  is listed once, on the first day of it the window shows ("continues" when
  it began earlier), and to-dos falling due sit beside the events and open.
  An event opens on its own screen and is made, edited and deleted from the
  phone (`/jobs/<id>/events`, `/events/<id>`, through the web's
  `eventSchema` and service; the edit form gets its times on the company's
  clocks, and notes and people left out keep what they were).
- **Days and times are picked on the app's own sheets** (`pickDay`,
  `pickTime` in `components/pickers.tsx`, on the `Sheet` every
  non-question dialog uses), not the system's pickers: a month from Monday,
  hours in the company's way of writing them, five-minute steps.
- **Posts are written on the phone in Tiptap**, as on the web: TenTap
  (`components/post-editor.tsx`) runs it in a WebView, so the HTML is the
  web's and the server sanitises it with the board's `full` profile. The
  toolbar offers marks, the two headings, lists, a quote, a link, and colour
  and highlight from the palette the sanitiser allows
  (`@nodo/core/rich-text-palette`). A body with a table or alignment — the
  web's alone — isn't opened in the editor and isn't sent (`webOnly`), so
  the title, category and files change without losing it. Comments on
  a post, a list and a to-do are one component (`components/comments.tsx`),
  and editing one puts it back in the box below. Lists and to-dos are put
  in order on a screen of one-line rows dragged by a handle
  (`components/sortable.tsx`, fixed-height rows so the slot under a finger
  needs no measuring), with "move up"/"move down" for a screen reader;
  each drop is saved and shows before the server answers.
- `pnpm --filter mobile exec expo export` bundles both platforms, which is
  the check that Metro, NativeWind and the workspace packages resolve without
  a phone. pnpm keeps dependencies isolated, which is why
  `react-native-css-interop` is a direct dependency: NativeWind's Babel
  output imports it by name. `babel-preset-expo` is one for the same reason:
  `babel.config.js` names it, and a release build on EAS (`preview`,
  `production`) bundles the JS there and can't find it otherwise — a
  development build never bundles, so it never noticed. So is
  `@babel/plugin-transform-react-jsx`: NativeWind's preset names it without
  declaring it, and Babel resolves a preset's plugins from the config that
  named the preset — `apps/mobile` — not from the preset's own package.
  `eas.json` pins EAS to the same pnpm as `packageManager`.


| Piece | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Server Actions, Turbopack) |
| UI | shadcn/ui + Tailwind v4 |
| ORM | Prisma 7 with the `@prisma/adapter-pg` driver adapter |
| Database | Neon Postgres (Vercel integration) |
| Auth | Auth.js v5 (credentials + magic link via Resend) |
| Email | Resend |
| i18n | next-intl (British English and Spanish) |
| Files | Vercel Blob (logo, terms PDF, quote attachments) |
| Tests | Jest + React Testing Library |

## How each company is isolated

Three layers, from the outside in:

1. **`src/proxy.ts`** — resolves the company from the host (`acme.domain` →
   slug `acme`) and rewrites to `/s/acme/...`. The visible URL doesn't change.
2. **`src/lib/auth/session.ts`** — `requireCompanyContext()` demands a session
   *and* an active membership in that company. It is the only place that
   queries across companies.
3. **`src/lib/db/tenant.ts`** — `ctx.db` is an extended Prisma client that
   injects the company filter into **every** operation. If a query forgets
   `where: { companyId }`, it gets filtered anyway.

> Rule: in module code always use `ctx.db`, never `prisma` directly. `prisma` is
> reserved for registration, login and platform tasks, where crossing between
> companies is intentional and visible.

### When adding a model to the schema

**It has to be classified** in `tenant-scope.ts`: `DIRECT_TENANT_MODELS` if it
carries `companyId`, `RELATION_TENANT_MODELS` if it inherits one through a
relation, or `GLOBAL_MODELS` if it genuinely belongs to no company.

Forgetting breaks nothing visible: the queries keep working, they just return
rows from every company. It happened with ten models — reviews, ingest keys,
quote links — and one company got to see another's data. `tenant-coverage.test.ts`
reads the schema and fails if a model is left unclassified; that is what stops it
happening again.

### The `where` of unique operations

`findUnique`, `update`, `delete` and `upsert` require Prisma to see a unique
field **at the top level** of the `where`. That is why the company filter is
merged there (`{ id, companyId }`) instead of being wrapped in an `AND`: inside
an `AND` the id stops counting as unique and Prisma rejects the call. List
operations do use `AND`, which never clashes with what the caller wrote.

The pure logic of point 3 lives in `src/lib/db/tenant-scope.ts` and is covered by
tests (`applyTenantScope`).

## The code goes in English

Comments, test names, internal error messages, routes and the Prisma schema:
**all in English**, no matter which language the person reading works in. The
only thing in Spanish is `packages/messages/src/es.json`, which is interface translation, not
code.

Routes too: `/quotes`, `/reports`, `/settings`, `/leads/new`. A user with the
interface in Spanish sees "Cotizaciones" on screen and `/quotes` in the address
bar, which is the right thing.

## Light and dark

Switched by a `.dark` class on `<html>`, set by next-themes — already a
dependency, and `ui/sonner.tsx` had been calling `useTheme()` for a while with no
provider above it. The choice lives in `localStorage` and is applied by a
blocking script before first paint, which is why `<html>` carries
`suppressHydrationWarning`: the server cannot know the choice, so that attribute
is expected to differ.

The toggle picks its icon with CSS (`dark:hidden`), not React state, so the
button renders identically on both sides and needs no "wait until mounted" dance.

`--panel` is the surface behind the main pane and **only** behind it: `#f2f2f2`
in light, a shade above the chrome in dark. Cards, inputs and menus keep
`--card`/`--background`, so they read as sitting on top of the panel rather than
being tinted by it. The stack is the same in both themes — chrome, then panel,
then card.

> The company's colour still wins over the theme. `BrandTheme` writes
> `:root{--primary:…}` from a `<style>` after the stylesheet, so in dark mode the
> brand colour is used rather than the dark-tuned one. That is right for a brand,
> but a company whose colour is very dark would get a primary button that barely
> separates from the dark panel. Both companies on record sit at L≈0.55–0.61 and
> are fine; a lightness floor for dark mode is the fix if one ever isn't.

### The brand as a fill, and the brand as text

`--brand-ink` is the company's colour **as text**, and it is not the same value
as `--primary`. A brand colour is chosen to sit *under* white on a button, which
is a different problem from being the writing itself: PlasterPro's orange reads
4.18:1 on a white card and the default blue 2.87:1 on the dark one — both fine
as a fill, neither readable as an 11px label.

`inkOn` keeps the hue and the chroma, so it still reads as the brand, and moves
only the lightness until the contrast clears 4.5:1 — **against each ground
separately**, because a dark theme is not the light one inverted. It steps and
measures rather than computing a lightness directly: OKLCH lightness and WCAG
luminance are different models, and the honest way to know whether a colour
passes is to convert it and measure. A colour that already passes is returned
untouched, so a company whose brand reads fine sees its own value.

The same answer `--status-*-text` gives, for the same reason: colours chosen
against the ground they sit on, not the fill set lightened. The customer's quote
uses it for the field names — FROM, PHONE, GST NUMBER — which brands the document
without tinting a single figure anybody has to read.

## The company's images

Uploaded as a file, not pasted as an address. It is stored in Vercel Blob under
`companies/<id>/logo.<ext>` and its URL goes into the same `Company.logoUrl` that
the sidebar, the sign-in page and the customer's quote already read — so nothing
downstream knows or cares where the file came from.

- **Raster only** (PNG, JPEG, WebP), up to 2 MB. SVG is refused: it can carry a
  script, and this image is rendered for the end customer. Nothing about a logo
  needs a scriptable format.
- **The extension comes from the content type**, never from the uploaded
  filename, and the name in the store is fixed — there is only ever one logo.
- **A random suffix is what makes a new upload a new URL.** Without it the
  browser and the CDN would go on serving the old logo from cache.
- **The old file is deleted after the new one is saved**, not before: an orphan
  in the store costs kilobytes, a company with no logo shows on every page.
- **Only our own files are deleted.** A company that pointed `logoUrl` at its own
  CDN before uploads existed keeps working, and replacing it must not try to
  delete a file on somebody else's server (`isStoredLogo`).

With no logo, `CompanyLogo` falls back to the company's initials, which is also
what the settings screen previews — so what is shown there is literally what the
rest of the system renders.

### The watermark

The second image: stamped faintly in the bottom corner of the quote the customer
opens. Every rule above is shared with the logo — raster only, 2 MB, the
extension from the content type, the random suffix, the old file deleted after
the new one is in place — which is why they live in one module and one upload
action rather than as a copy with the word changed. Only the file's name in the
store differs, and a test holds the two side by side so a third image can't
arrive with a weaker set of checks.

**Behind the reviews, at 500px, and not fixed.** A watermark that followed the
reader would sit over the accept button. Behind the reviews it is large enough to
read as a mark rather than a stray thumbnail, while the only thing over it is
short text the customer has already been given in full elsewhere.

Two details hold that up. **Both the image and the reviews are positioned and the
image comes first**, so the reviews paint on top by document order — a negative
z-index would work until the first stacking context appeared above this, and then
slide the mark behind the page instead. And the box carries a `min-h`, because a
company with a watermark and no reviews yet has nothing for the image to float
inside, and it would escape upward over the message thread.

**It bleeds 125px past the document's right edge**, which is what stops it
reading as a picture placed in a corner. Those 125px also widen the page, and a
horizontal scrollbar on the customer's quote is not a trade worth making, so the
document sits inside a box that clips horizontally: the bleed shows wherever
there is room for it and is cut where there isn't. `overflow-x: clip` rather
than `hidden` — `hidden` would make that box a scroll container, and a scroll
container is how `position: sticky` inside it stops working.

It carries no `no-print`, on purpose: appearing on the printed quote is most of
what a watermark is for. And it is decoration as far as a screen reader is
concerned — the company is named all over the document already, so reading its
mark out again at the end says nothing.

> **The settings preview shows it at the opacity it is actually rendered at.** A
> mark that looks right at full strength and vanishes on the page is the mistake
> the preview exists to catch — the same reason the logo is previewed through the
> very `CompanyLogo` the rest of the system uses.

### The PDF's own logo

A third image, `pdfLogoUrl`, used **only** by the downloadable PDF, in place of
the logo in its header. A PDF header has room for the full lock-up — the mark
with the company's name beside it — where the sidebar and the portal want the
compact square; one image can't be right for both.

It is laid across **half the content width**, its height following from the
image's own proportions (`alignSelf: flex-start`, or the header row stretches
it to the height of the dates beside it). No box around it, unlike the logo: the
box exists to give a small square some presence. A square image at that width
is a quarter of an A4 page tall, which is why the hint asks for a wide one.

Without one the PDF falls back to `logoUrl`, then to the initials — exactly
what it did before this existed. The web portal never reads it. Same upload
rules as the other two, from the same module (`BRAND_IMAGES`), and the test
walks that list, so a fourth image is checked without being added by hand.

## Uploading a file

One `FilePicker` for the three places a file goes in — a quote's attachments,
the company's logo, the terms PDF. The same reason `RichText` is one component:
the third site is where they start to drift.

- **The native input is hidden rather than styled.** The browser draws its own
  "Choose File" chrome inside it, which reads as a text field with a word in it
  and not as something to press, and no stylesheet reaches it. A button that
  clicks the input is a real button, and the chosen name goes beside it, where a
  person can check it before sending.
- **Send sits beside the file it acts on.** Laid out as a row of fields it
  drifted to the far edge of the card, the width of the panel from the thing it
  was about to upload. It is also disabled until there is a file, so the only
  way to reach the error "choose a file" is to bypass the form.
- **Deleting asks, and the question names the thing.** "Delete this?" tells you
  nothing you can check. The document one also says the cost: a quote *links* its
  terms rather than copying them (`SetNull`), so deleting the PDF takes the terms
  off quotes the customer already has open.

> **`sr-only` is `position: absolute` with no offsets.** With no positioned
> ancestor it hangs off the document: the 1×1 input landed at the bottom of the
> page and gave the quote a few hundred pixels of empty scroll that nothing on
> screen explained — the sidebar scrolled away and there was no visible cause.
> The `relative` on the picker's own box is that ancestor, and a test asserts it,
> because jsdom computes no layout and the symptom can't be caught any other way.

### The hidden controls need somewhere to hang

Twice now the same shape: an input the user never sees, absolutely positioned,
with nothing positioned around it — so it answers to the document, lands at the
foot of the page, and gives the whole shell a scrollbar that nothing on screen
explains. It costs a DevTools hunt for a one-pixel element every time.

- **`sr-only`** is `position: absolute` with no offsets. That is the file input
  above, and the `sr-only` labels that name an icon button — which is why
  `Button` carries `relative`.
- **A checkbox posts through an input, not through the button you see.** Given a
  `name` inside a form, Radix renders a real `<input type="checkbox">` beside the
  control and styles it `position: absolute` with `translateX(-100%)` inline; its
  own comment says this "pulls it back to sit on top of the button", which is
  only true if something around the pair is positioned.

Both fixes live in the component rather than on the screens that use it — four
`relative` classes spread across settings is exactly how the fifth checkbox
arrives without one. The checkbox's wrapper cost one thing: `Label` dims from
`peer-disabled`, which needs the control to be its own previous sibling, and it
now sits inside that wrapper. The permission grid says it on the row instead,
through the `group-data-[disabled=true]` that `Label` already carries.

> jsdom computes no layout, so the tests assert the **cause** — the hidden input
> has a positioned parent — rather than the scrollbar. There is no other way to
> catch it, and no way to notice it by reading the screen.

## Notices: who gets what

`NotificationPreference` stores **only the opt-outs**: if there is no row, the
notice is sent. That way inviting someone doesn't force seeding four rows, and
adding a new notice type doesn't silently leave out the people who signed up
earlier.

Preferences are per company, because the same person can be an owner involved in
everything at one and an occasional viewer at another. They are edited at
`/settings/notifications` and require no permission: they are each person's own
email, not a company decision.

If someone turned a notice off and they were the lead's owner, **it is not passed
on to the rest of the team**: that would be an odd way of respecting their
choice.

### The bell

`Notification` stores a **kind and its parameters, never a sentence**: the same
notice has to read in whatever language its recipient works in, and that can
change after it was written. The text is rendered when it is asked for.

`dedupeKey` is what keeps a recurring condition from filling the bell — a task
overdue for a week nags once a day, not once per page view. It is unique per
person, so one event can notify several people once each.

**Every kind reaches both doorways.** Four of the nine once reached only email —
a lead arriving, a quote opened, a quote decided, a customer writing — because
the bell was built wiring `notify()` into whichever paths were open at the time.
The result was a bell silent for everything a customer does and loud only for
tasks and the nightly sweep. `bell-coverage.test.ts` reads the source and fails
if a kind has nobody raising it: the sibling test demanded every kind be
*turnable off* and none demanded that any be *turned on*.

> Parameters travel as tokens, never as words. `QUOTE_DECIDED` carries
> `decision: "accepted"` and each language picks its own word with an ICU
> `select`. A pre-translated word would freeze in the sender's language, which
> is the whole reason a notification stores a kind and its parameters.

**Overdue tasks become notices when somebody opens the app**, not by a scheduled
job (`syncDueTasks`, called from the bell's own endpoint). For a bell that is
exactly right: the notice exists the moment there is an eye to read it, and it
needs no infrastructure. Email for the same thing would need a scheduler, and
that is separate work.

The unread count is read on the server so the bell is right on the first paint;
the effect in the component only subscribes to updates from there.

The same opt-out governs both doorways: a kind somebody turned off stops
arriving by email **and** in the bell.

**Push is the third doorway, and it hangs off the bell.** `notify` queues a
push (`notifications/push.ts`, behind `after()`) for every notice it actually
raises, to every phone whose session still opens — so every kind that reaches
the bell reaches the phone, under the same opt-out, with no list of kinds to
keep in step, and a repeat or a turned-off kind buzzes nobody. It is worded
when it is sent, in the recipient's language, with the same
`notifications.inApp` message the bell renders, and carries the company's slug
and the notice's `href` for the app to open. A token Expo answers
`DeviceNotRegistered` for is forgotten; any other failure is left alone, and a
push that fails is a notice still in the bell. `EXPO_ACCESS_TOKEN` is only
needed once push security is switched on in the Expo project. A test asserts `NOTIFICATION_KINDS` covers
the whole enum — a notice you can receive and cannot turn off is not a setting.

### Whose task is it

"Mine" is **assigned to me, or unassigned and written by me** — not assignment
alone. A task added without an assignee used to belong to nobody, so it
disappeared from the only list its author was looking at: added, confirmed by a
snackbar, and nowhere. The rule is `taskWhere` in `tasks/scope.ts`, pure so it
can be checked without a database — which matters here because getting it wrong
is invisible. The row saves, the action reports success, and the list it should
have joined simply doesn't contain it.

The form's assignee also **starts on whoever is adding the task**. Somebody
typing something into their own list means it for themselves unless they say
otherwise; "nobody" stays available as a deliberate choice rather than as the
path of least resistance.

### The daily sweep

`/api/cron/daily` runs once a day and raises the three things nobody would
otherwise find out: a sent quote quietly running out, a web form that has been
refusing every enquiry since Tuesday, a task whose date passed while its owner
was away from the app.

It runs on the root domain and walks every company, so it goes through `prisma`
with an explicit `companyId` — the same shape as the ingest path, and for the
same reason: there is no session to bound it. Guarded by `CRON_SECRET` alone,
compared in constant time; **a missing secret returns 503 rather than running
unguarded**, because an unset variable is a configuration mistake, not
permission to skip the check.

Every notice carries a day-stamped key, so a retry after a failure is free and
running twice raises nothing twice. `notify` reports whether it actually created
a row, which is what keeps the matching email to exactly one.

"The form is broken" needs **both halves**: rejections piling up *and* nothing
getting through. A site taking a hundred leads and rejecting three is working; a
rate limit and a duplicate are defences doing their job and are not counted at
all.

The sweep also **closes what `validUntil` already decided**: a `SENT` quote
nobody answered before running out moves to `EXPIRED`, the same way
`changeQuoteStatus` would if a person did it — its own `Activity` row
(`QUOTE_DECIDED`, author "System"), and the lead moved along if nothing else is
still open. Nothing else in the app ever makes that move; without the sweep a
quote past its date just sits `SENT` forever, which is what made the Reports
`awaiting` figure read as an accumulator before `expired` existed as its own
measure (see `reports/stock-flow.ts`). `hasExpired` in `notifications/watch.ts`
is the one tested word for "already run out," the sibling of `isExpiring`'s "about
to."

### Addresses that aren't people

`Company.leadNotificationEmails` adds recipients to the "new lead" notice beyond
the team — a shared inbox, or an office manager with no account. Whoever does
have an account is never on this list; they choose for themselves above.

Added **one at a time and validated on the way in**, not as a comma-separated
box: a typo in the third address of a string is invisible until somebody notices
the notices stopped arriving. Anyone already receiving it as staff is dropped at
send time (`withoutStaff`), because the same lead arriving twice is how people
start ignoring the notice.

Unlike the preferences above it, this needs `settings.update`: who else in the
world receives the company's leads is not a personal choice.

## Language, money and tax

They are three different things and it is worth not mixing them:

| What | Whose | Where |
|---|---|---|
| Interface language | the user's | `User.language`, with the company as fallback |
| Number and date format | the company's | `Company.formatLocale` (e.g. `en-NZ`) |
| Currency | the company's, unless the quote says otherwise | `Company.currency` is where each quote starts; `Quote.currency` is what it kept |

The language **doesn't go in the URL**: it comes from a cookie that login
refreshes, so the subdomain proxy is left alone. A user working in Spanish sees
amounts in New Zealand format, which is the right thing.

What goes out to the customer (portal, quote emails, PDF) is in British English
and follows `Quote.language`. Internal emails to the team — "new lead received",
"your quote was opened" — do follow each user's own language.

### Picking the currency on a quote

The company's currency is a **starting value**, not a rule: a job invoiced to an
Australian customer is quoted in AUD without the company changing its own
setting. The picker sits in the totals card and the running figures beside it
follow it, so what is being typed and what it adds up to never disagree.

It is editable exactly as long as the rest of the quote is — `updateQuote`
refuses once the customer has decided or the quote has run out. Only then is the
currency the customer read frozen with everything else.

> **Amounts only add up inside one currency; counts add up across all of them.**
> "We sent eleven quotes" is true whatever they were priced in, but NZD plus AUD
> is a number that means nothing and looks exactly like one that does. So every
> report figure counts every quote and values only the ones in the company's own
> currency, and says when it left some out — a silently smaller total is the one
> kind of wrong nobody can spot. The rule is `foldByCurrency` in
> `reports/currency.ts`, kept pure so it can be checked without a database.

`Lead.currency` predates this and is still not consulted when the quote is
created: a lead that arrived marked AUD produces a quote in the company's
currency until somebody changes it on the quote. `leadPipelineSummary` also
still sums `estimatedValue` across currencies.

### Currency, format and timezone are closed lists

They were three text fields, which is how a company ends up with `NZ$` where
`NZD` belongs, or `Pacific/Aukland` with the letters swapped. Nothing complains:
the amount quietly stops formatting and every due date lands a day out.

`packages/core/src/intl/options.ts` is the single source, used both to **render** the
options and to **validate** what comes back — so a hand-crafted POST is checked
against exactly what the select offered, not merely for shape. `XYZ` is three
letters and passes a length check.

- **Currencies and timezones come from the platform** (`Intl.supportedValuesOf`),
  so they stay right as ICU updates and nobody maintains a list here. Currency
  labels lead with the code — typing in an open select jumps by the option's own
  text, and the three letters are what people already know.
- **Timezones are grouped by region**, because 418 in one flat list is not a
  choice anybody can make. The offset is deliberately not in the label: it moves
  with daylight saving, so half the year it would be a lie.
- **The number/date format is curated**, since there is no list to ask for —
  every language crossed with every region is valid and nearly all format alike.
  Each is labelled with a worked example (`31/01/2026 · 1,234.56`) rather than
  its tag: nobody recognises `en-NZ`, everybody recognises the date.

`components/ui/native-select.tsx` owns the one class string these share. The
shadcn `Select` next to it is Radix, carries no value in a plain form post, and
is used by nothing — which is why every screen had hand-rolled a `<select>`.

### How to add text

- Text lives in `packages/messages/src/en-GB.json` and `packages/messages/src/es.json`, never in the code.
- Validation schemas emit **keys**, not text (`validation.invalidEmail`); server
  actions translate them with `translateFieldErrors` before replying.
- Permission keys carry a dot (`leads.read`), and next-intl uses the dot as a
  namespace separator: in the messages they are written with an underscore
  (`permissions.leads_read`). Use `permissionMessageKey()`.
- A test fails if the two languages drift apart, if a text is left empty or if
  the interpolation placeholders don't match.

> **A missing argument fails silently, so a test reads the source for it.**
> next-intl handles a `FORMATTING_ERROR` by logging to the console and rendering
> the raw message, so the screen reads "Which emails you want from {company}"
> and the page is otherwise fine: nothing throws, the HTML carries no error, and
> the only trace is a line in a console nobody has open. It shipped on the
> settings index, where a card reused a subtitle the notifications page had
> always passed the company name to. `arguments-supplied.test.ts` pairs every
> `t("key")` with its namespace and fails if the message needs an argument the
> call doesn't give it. Checking that the two languages agree about the
> arguments never told anybody whether they were being passed.

### Tax

The type (`GST`, `HST`, `VAT`, `IVA`, `TAX`) and the rate are separate fields:
GST is 15% in New Zealand and 10% in Australia, so the type does not determine
the rate. The company proposes both and the quote keeps its own copy when issued.

## Leads: what arrived and what is done with it

`LeadSubmission` stores the form exactly as the customer sent it and is **never
edited**: the full payload plus the extracted standard fields. `Lead` is the work
on top — status, owner, notes, discard. Leads created by hand simply have no
submission.

Discarding doesn't delete: it marks `discardedAt` and keeps the reason. Every
action (assign, discard, restore, convert) is recorded in `Activity` with its
author and its time, and is translated from the type when displayed.

### The lead is the work, not the person

`Contact` is the person and persists; the lead is one piece of work and ends.
That is what lets a customer come back a year later: the new enquiry is a new
lead on the same contact, and the won one keeps its history.

Which is what lets a customer come back a year later: the new enquiry is a new
lead, and the won one keeps its history. `Contact` holds the person across all of
them. Every mature CRM draws this line — Salesforce's Opportunity, HubSpot's and
Pipedrive's Deal — because won and lost describe a piece of work and a person is
neither.

### The customer's own company

`ClientCompany` — neither `Company` nor `Account` was free: the first is the
tenant using this CRM, the second is Auth.js's OAuth link. Contacts and leads
both point at it, so a business that enquires through three different employees
over two years reads as one customer.

**It is matched on the name**, ignoring case and spacing, which is far weaker
than the email a person is matched on and is meant to be. "Scott Builders" and
"Scott Builders Ltd" stay two companies until somebody merges them: guessing
otherwise would fold two customers into one. Deleting it is `SetNull` on both
sides — deleting a grouping must not delete what was grouped.

A web enquiry finds its person on the way in (`attachContact`, inside the same
transaction as the lead). **Matching is on the email alone**: two "J. Smith"
enquiries are not evidence of the same person, and merging them would put one
customer's history on another's record. No address means no contact, and the
lead keeps the details it arrived with until somebody links it by hand.

A lead typed in by hand takes the same road (`resolveLeadLinks` in
`leads/service.ts`): with no contact picked in the form, its email finds or
creates one, and its company name finds or creates the `ClientCompany`. For a
while only the API did, so hand-made leads never produced a contact and the
asymmetry was invisible until somebody looked in `/contacts`. A contact that *is*
picked wins and nothing is created; an id that doesn't resolve is a stale one and
the lead goes without.

Deleting a contact is `SetNull` on the lead: the work stays, with the details it
came with. Losing the history along with the record would be a surprising thing
for a delete button to do.

### The activity log renders stored text

`Activity.content` is written by one version of the code and read by another,
sometimes years apart. Two rules keep that from taking a page down.

**One separator, `>`.** A status change stores `FROM>TO` and nothing else. Two
writers once used a human arrow instead, so the reader split on `>`, got the
whole string as one half, and asked next-intl for
`leads.status.QUALIFIED → PROPOSAL`. Every stored row was affected, so fixing
the writers meant repairing the history in the same migration.

**A status that isn't one is shown as written.** `leadStatusName` translates only
values that are actually `LeadStatus` and passes anything else through. A line
nobody can translate is worth showing raw; it is never worth crashing over.

> **A quote being answered is not the lead's status changing.** Recording it as
> `STATUS_CHANGE` put QuoteStatus values (`SENT`, `ACCEPTED`) into a line that
> renders them as lead statuses, asking for a key that could never exist.
> `QUOTE_DECIDED` is its own type for the same reason `QUOTE_SENT` is.

Three moves are automatic, in `nextLeadStatus`:

| What happened | Where the lead goes |
|---|---|
| A quote was sent | `PROPOSAL` |
| The customer accepted | `WON` |
| Nothing is left open and the last quote was turned down | `LOST` |

Two rules hold them together. The lead only moves **forward** — a revised quote
going out to a lead in negotiation must not drag it back to proposal — and **won
is the end**, because the reports are built on that history. Lost is not an end:
a quote sent to a lost lead is someone reviving it.

All three reach the lead through one function, `moveLeadAlong`
(`quotes/lead-sync.ts`), called by the team's `changeQuoteStatus`, by the
customer's accept and decline in the portal, and by the sweep that expires quotes.
The portal writes the quote directly, so it once moved nothing: accepted quotes
left their leads in `PROPOSAL`. `lead-sync.test.ts` reads those sources and fails
if a path that decides a quote stops calling it.

`NEGOTIATION` stays manual on purpose. It is the stage where a person knows
something the system doesn't — that the customer rang asking for a discount — and
the same is true in HubSpot and Pipedrive.

**Discarding does not mark a lead lost.** They are different things: discarding
is for spam and duplicates, and `leadPipelineSummary` leaves discarded leads out
of the funnel entirely. Folding them into `LOST` would put junk into the loss
rate.

## Quotes: two pricing modes

`ITEMIZED` breaks the work into lines with quantity and unit price, for jobs that
are measured. `SECTIONS` groups the work into blocks with a title, a long
description and their own amount, which is what a trade needs where the scope is
explained in prose. A single price is a one-section quote.

The mode **only decides where the sum comes from** — discount, tax and total run
through the same `calculateQuoteTotals` in both cases.

### Prices with or without tax

A plain `pricesIncludeTax` boolean could only say "already inside the price" or
"add it on top" — it had no way to say "quote it without tax at all" or "leave
tax out of the figure the customer is shown". `TaxDisplayMode` is four modes
instead, one `select` (`Item pricing is`) rather than a checkbox:

| Mode | What's typed | What the customer's total shows |
|---|---|---|
| `TAX_INCLUSIVE` | tax already inside | Subtotal, tax, **Total including** it |
| `TAX_EXCLUSIVE_INCLUSIVE_TOTAL` | tax excluded | Subtotal, tax, **Total including** it |
| `TAX_EXCLUSIVE` | tax excluded | just the **Total excluding** it — tax is handled elsewhere, off the quote |
| `NO_TAX` | — | just the **Total**, no tax mentioned |

`TAX_INCLUSIVE` and `TAX_EXCLUSIVE_INCLUSIVE_TOTAL` render **identically** to the
customer — Subtotal, tax, Total including it — because the only difference
between them is how the person quoting typed the numbers in, never something on
the document itself. In New Zealand the Fair Trading Act requires showing the
end consumer the price with GST included; between businesses `TAX_EXCLUSIVE`
(add it later) or `TAX_EXCLUSIVE_INCLUSIVE_TOTAL` (show it added) are both
customary.

When prices include it, the tax is obtained by **subtracting**
(`total − subtotal`) rather than by multiplying: that way the breakdown squares
with the total without a rounding leaving a stray cent. `taxIsInTotal(mode)` is
the one function both the portal and the team's own screens ask before showing
the tax row at all — a computed tax amount sitting above a total that doesn't
include it would read as a mistake, not as a choice.

`Company.taxDisplayMode` is a **starting value**, same as the currency: every
new quote is suggested the company's own setting, and the quote keeps its own
copy from there. It's editable for exactly as long as the rest of the quote is
— `DRAFT` or `SENT`, never once the customer has decided (see "Editing a quote
that has already gone out", above).

### Reusing a quote: two things, not one

Quotient bundles these into one "templates" list, and the result is a list whose
entries are named after the job they came from — `Estimate For: … 1A Irene
Avenue`. It grows without bound, nobody prunes it, and every entry carries one
job's address into the next quote. They are two different intentions:

- **Duplicate** (`duplicateQuote`) is *"quote this like that one"*. Ad hoc, from
  the quote itself, nothing to configure. It hands `createQuote` the values a
  person would have typed rather than copying rows, so the numbering, its retry
  on a clash and the customer snapshot stay in one place.
- **Templates** (`QuoteTemplate`) are *"this kind of work"*. Saved off a real
  quote — which is how people actually work — but the **name is asked for**, and
  that is the whole fix: "Rockcote full replaster", not an address.

A template keeps the work and the copy; it deliberately drops the customer, the
lead, the dates and the totals. It only ever supplies **starting values** to the
form, so nothing is written until the person saves.

Templates can't be authored from scratch, only saved off a quote. That is the
trade for not maintaining a second line editor, and it keeps a template honest:
it is something the company has actually sent.

### The price list

`CatalogueItem` holds the lines a company quotes often — a product, a service, a
coat of plaster — with a unit that is free text, because every trade counts its
own way: m², hour, each.

Picking one **copies** it onto the quote. Never a reference: the quote keeps its
own price, so editing the list next month can't rewrite what a customer already
has. Same rule as everything else below.

Items are **retired, not deleted**. A quote that used one keeps its own copy
either way, so a delete would lose nothing on the quote — but it would lose the
list the company built, and there is no way back from that. Retired lines drop
out of the picker and stay findable behind a toggle.

### The four texts, and the one that was missing a default

A quote carries four pieces of prose — introduction, notes, exclusions and terms
— and the company sets a starting value for each in `/settings/company`. Terms
didn't have one until now, and the gap was invisible because every *other* layer
already treated it like its three neighbours: the template stored it, duplicating
carried it, the portal printed it. Only `createQuote` differed, saying
`terms: values.terms ?? null` where the others said `?? ctx.company.quoteX` —
not something anybody spots reading either line on its own.
`company-copy.test.ts` pins all four together, so a fifth text can't arrive half
wired.

> **The terms text and the terms PDF are different things.** `Company.quoteTerms`
> is the short paragraph printed on the quote itself, which the customer reads
> without opening anything; `CompanyDocument` is the full legal document attached
> beside it, and the portal shows both. That both were configurable-looking is
> probably how the text came to have no setting at all.

### What gets frozen on issue

Creating a quote copies: the customer's details (from the lead), the company's
texts (introduction, notes, exclusions, terms), the currency, the language, the
tax type and rate, and whether prices include it. Editing the lead or the settings
afterwards cannot change what the customer already has in their inbox.

The dashboard's sections (All, Drafts, Waiting, Active, Closed) are views over
the statuses that already exist, not new statuses.

### Editing a quote that has already gone out

`isQuoteEditable` allows `DRAFT` and `SENT`. What makes the second one safe is a
decision made for a different reason: the customer's email never carried prices
or line items, only the share link, and the link is read live rather than copied
into the message. So fixing a figure or a typo after sending doesn't leave two
versions in the customer's inbox — there is only ever the one link, and it now
shows what was corrected.

`ACCEPTED` stays out of reach for good: what the customer agreed to is what
freezes. `REJECTED` stays locked too — it is the customer's answer. `EXPIRED`
is locked until it is reopened (below), which puts it back to `SENT` and so
editable again.

### Reopening an expired quote

Running out is still the clock's (the sweep, unattended), but the company can
decide afterwards to hold the price for longer — on the same quote. The
alternative was duplicating it, which left two quotes for one job in every
report: two sent, one expired, a 50% conversion where there was one sale.

"Extend validity" (`reopenQuote`, `quotes.send`) asks for a new date and moves
the quote back to `SENT`. It is not a send: `changeQuoteStatus` would stamp
`sentAt` again — counting it as sent twice and restarting the follow-ups'
clock — so `EXPIRED → SENT` is no longer a transition at all, and this is the
only door back.

- **The date has to be ahead** by the comparison that expires it
  (`reopenRefusal`, pure), or the sweep would close it again that night; and
  only a quote made here (`isNativeQuote`) — the sweep never looks at an
  imported one, so reopened it would sit `SENT` forever.
- **Nothing is undone.** The `QUOTE_DECIDED … EXPIRED` line stays on the lead;
  a `REOPENED` `QuoteEvent` carries the dates as a `validUntil` change, and
  `QUOTE_REOPENED` goes on the lead, which moves along as a send would (a lead
  the expiry left `LOST` goes back to `PROPOSAL`).
- **It moves the revision on**, so a customer with the expired page open gets
  the bar to see the new version, and the links already out open it again.
- **Telling the customer is a tick**, on by default: the `QUOTE_UPDATED` email,
  held only to the link being open (sending one issues a link, and issuing
  reopens a revoked share) — not to the save's twelve hours or "opened".
  Somebody changing the quote first, a further discount say, leaves it off and
  tells them on saving, with everything at once.
- **Reports count it as what it is now.** Expired is keyed on `validUntil`, so
  a reopened quote leaves the expired figure of the month it first ran out in
  and reads as awaiting at its close.

**The lead is the exception: it changes only on a draft** (`canChangeLead`).
The customer's details are copied from the lead, so re-pointing a sent quote
would show the new customer's name and address to whoever holds the old link.
On a draft, changing the lead copies the details again (`clientSnapshot`) —
before that it kept the first lead's, and a send went to the wrong address.

The edit itself leaves a line in the lead's activity (`QUOTE_EDITED`), the same
way sending and deciding do, so the history says a sent quote changed even
though the customer's link didn't.

**And the quote's own history says what changed** (`quotes/changes.ts`). A
save of a sent quote is compared with what was there, as the customer sees
it — the owner and the lead aren't changes — and one that changed something
writes an `UPDATED` `QuoteEvent` with the changes as tokens, worded when read
(`changes-text.ts`), and moves `Quote.revision` on by one. Short values keep
before and after; lines are matched by their description (they're replaced on
every save), sections by their row; long texts and a section's description
say only that they were edited — what the customer agreed to is frozen at
acceptance anyway. Three things hang off it:

- **The team hears of it once the customer has opened the quote**
  (`QUOTE_UPDATED`: Owners, Admins and the quote's owner, never whoever
  changed it), with the list of changes. Saves within half an hour of the one
  before are one notice; the history keeps each.
- **The customer is emailed only when the person saving ticks "Tell the
  customer"**, in the confirmation a sent quote already asks for — ticked by
  default, and offered only when the quote was opened, its link is open and
  the last such email went more than twelve hours ago (`customerNotice`).
  The email (`EmailTemplateKind.QUOTE_UPDATED`, editable, no switch: the tick
  is the switch) says only that the quote was updated, with a fresh link per
  recipient, as a follow-up does; the history marks the change as told.
- **A customer with it open is told on the page.** Each heartbeat answers
  with the revision, and a page drawn from an older one shows a bar to see
  the new version — never a reload by itself, since they may be signing.
  Accepting posts the revision it showed, and the acceptance is written only
  if the quote is still on it (`updateMany … where revision`), so nobody
  accepts a version that no longer exists.

### Sections the customer decides on

A section is normally `INDEPENDENT` — always in the total, the only behaviour
that existed before this did. Two more kinds let the company offer choice
instead of a fixed scope: `OPTIONAL` (a tick the customer can leave on or off,
pre-ticked or not by the company) and `MULTIPLE_CHOICE` (one winner across
every `MULTIPLE_CHOICE` section in the quote — picked by the customer, or
pre-selected by the company). All three can sit in the same quote.

One function decides which sections count and for how much —
`resolveSelectedSectionAmounts` in `modules/quotes/section-selection.ts` —
and nothing else reimplements it: the creator's live preview, the server on
save, the portal's own live recalculation as the customer ticks boxes, and the
freeze at acceptance all call it with a different `selection`, never a second
version of what "counts" means. For a quote where every section is
`INDEPENDENT` — the whole install base before this existed — it degenerates to
exactly `sum(section)`, byte for byte.

**The volume discount rewards bundling optionals, and a multiple-choice pick
counts toward it without being discounted by it.**
`Quote.optionalDiscountThreshold/Type/Value` is a single threshold: once the
customer has that many `OPTIONAL` sections selected, a discount applies — but
only to the sum of those `OPTIONAL` sections, never to an `INDEPENDENT` one or
to the `MULTIPLE_CHOICE` winner's own price. A multiple-choice pick still
counts as "one more selected" toward the threshold itself, because only one of
several could ever be chosen in the first place — picking one reads the same
as ticking an optional add-on.

### Sections keep their identity across an edit

Unlike items, still replaced wholesale on every save, a section's own database
row now survives one — `updateQuote` matches each incoming section against the
quote's existing rows by the id the form already carries (minted once per row
for drag reordering, previously never posted), updating in place rather than
deleting and recreating. Two things depend on that continuity: a section's own
attachments (below), which would otherwise cascade-delete on the next save
whether or not anything about that section actually changed; and the
customer's own `customerSelected` pick on a sent quote, which no longer resets
to undecided just because the company fixed a typo elsewhere in the quote.

A posted section id with no match among the quote's own existing rows is
simply created fresh — true for a brand new row, and the safe fallback for a
stray or forged one: `ctx.db` only guards the tenant boundary, not which quote
a row belongs to within it, so the match is checked explicitly against *this*
quote's own sections before anything is ever updated in place.

### A section's own attachments

`QuoteAttachment.sectionId` is optional — null for a file attached to the
quote as a whole, set for one attached to a single section. Same table, same
upload pipeline, same size and type checks as the quote-level ones, because
they are the same thing at a narrower scope, not a second system worth
building. Deleting a section cascades its attachments; editing the rest of the
quote does not, for the reason just above.

On the customer's own document, an image gets a small preview; anything else
(a PDF, a drawing) keeps the plain file badge the quote-level attachments
already use — one component, `modules/portal/section-attachments.tsx`, shared
by both the static section list and the interactive selector.

## Jobs: the work after the customer said yes

What used to happen in Basecamp once a quote was accepted. "Start job" on an
`ACCEPTED` quote creates a `Job` (`startJobFromQuote`), and a job can also stand
on its own — an office, paperwork — from `/jobs/new`.

**Where and what are two questions with two answers.** *Where* somebody may act
is membership of the job (`JobMember`) or `jobs.read.all`. *What* they may do
there is their profile's permissions, **per tool and per verb** — `todos.update`,
`schedule.delete`, `jobs.dates`. Being a member grants nothing by itself: an
outside collaborator on a job still can't move its dates. Four profiles carry the
work out (`PROJECT_LEAD`, `TEAM_LEAD`, `WORKER`, `COLLABORATOR`); none of them
reaches leads, quotes, contacts or reports, and `/` sends them to `/jobs`.

- **Ticking a to-do off is not editing it.** `todos.complete` is apart from
  `todos.update`, and on the server they are two actions — a hand-crafted POST
  carrying a due date can't come in through the "complete" door.
- **Own and somebody else's.** On authored content (posts, comments, chat,
  files) `*.update`/`*.delete` reach what the person wrote; anybody else's needs
  `jobs.moderate` too. `canTouch` in `@nodo/core/jobs/rules` is the one place that says so.
- **`requireJobContext(jobId, permission)`** is the guard every job page and
  action goes through: the job exists in this company, this person may be on it,
  and their profile holds the permission. `ctx.db` draws the line between
  companies; this draws the line between jobs. Something inside a job is acted on
  through the `jobId` read from its row, never the one the form sent.

**The name carries the quote's reference**: `<address or title> - COT-000123`,
written once and then the job's own text. A later change of `quotePrefix` doesn't
rename work under way, whose reference is the one on the customer's quote. That
is also why `Job` has no number of its own.

**A job made on its own can be tied to an accepted quote afterwards**
(`linkQuoteToJob`) — the case is a quote brought in from Quotient whose work
starts now, so nobody ever pressed "Start job" on it. The job ends up as if it
had been started from the quote — the scope copied, the lead set, the lead's
owner on it, `JOB_STARTED` on the lead — minus what the person already wrote:
the name stays theirs, and description and address are filled only where
empty. The picker offers accepted quotes with no job that this person may open
(`quotes.read`, and their own only without `quotes.read.all`). Unlinking is
allowed, because the wrong quote out of hundreds is an easy pick: it frees the
quote and takes the scope with it — lines edited or added on the job
included, which is the price of a link replacing the scope wholesale — and
leaves everything else as the job's own. Both leave a line on the timeline
(`QUOTE_LINKED`, `QUOTE_UNLINKED`).

**The scope of work is the quote's, and then the job's** (`JobScopeItem`,
`scope-edits.ts`). Copied on start or link — what was sold, never what it cost
— and from there changed on the job, because what gets agreed on site moves
it. Reading it is `scope.read`, changing it `scope.update`, a tool of its own
on the profiles grid. Every add, edit and delete writes a `JobScopeChange`
with what the line was and what it became, in the same transaction, and a
`SCOPE_CHANGED` line on the timeline; the scope page lists them under the
lines, and a deleted line keeps its history. Before the permissions existed
anybody on a job read the scope, so `scripts/grant-scope.ts` gives
`scope.read` to every profile holding `jobs.read` and `scope.update` to every
one holding `jobs.update`.

`JobActivity` is the timeline, and like `Notification` it stores a type and its
parameters, never a sentence. The day headings are drawn in the company's
timezone (`groupByDay`), and the silence between them is said out loud — "No
activity for 176 days" is information about a job.

**Trades** (Plaster, Painting…) sit on the membership, not the user: the same
person can plaster for one company and do the marketing for another.

> **Adding profiles reaches existing companies only through a script.**
> `db:seed` syncs the catalogue and never touches grants. After the
> `jobs_base` migration, `scripts/provision-job-roles.ts` creates the new
> profiles in every company and grants the existing ones their job
> permissions. It leaves alone any profile that already holds a job permission,
> so running it twice — or after a company trimmed a profile — changes nothing.

### Where a job is

What the clock measures a punch against: `latitude`/`longitude`, a
`geofenceRadiusM` (300 by default, one of `GEOFENCE_RADII_M`) and how the
place was set (`locationSource`). The rule for "at the job" is
`geofenceVerdict` in `@nodo/core/timeclock/geofence`, pure and shared, so the
phone and the server give one answer: inside when `distance − accuracy ≤
radius`, so a vague GPS on site isn't turned away, and "wait for a better
fix" when the phone's guess is wider than the circle. A job with no place
can't be clocked into.

- **Read from the address when the address changes**, never when it is read
  (`syncJobLocation` after creating, editing, starting from a quote or
  linking one). `geocodedAddress` is the address it was read from, which is
  what tells a changed address from the same one saved again, and an address
  that found nothing isn't asked about again until it changes. Google's
  Geocoding API, with the server key `GOOGLE_GEOCODING_API_KEY` and the
  company's country as the bias; without the key nothing is asked. A failure
  never fails the save.
- **A pin placed by hand stays where it was put** (`MANUAL`): a later change
  of address only says so on the job, with "Place from the address" beside
  it. Dragging the pin or pasting coordinates makes it manual; changing the
  radius alone doesn't.
- **The card on the job is `jobs.update`'s**, like the address; everybody
  else sees the placed site read only, and a tap on the map or "Open in
  Google Maps" (`googleMapsUrl` in `@nodo/core/maps-link`, by coordinates)
  opens it there — on a phone, the app with directions. The app's job screen
  has the same button, and its address opens it too (`site` in `GET
  /jobs/<id>`); it draws no map of its own. The map is
  Maps JavaScript (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, a browser key restricted
  by referrer — a different key from the server's), loaded only by the
  screen that draws one; without it a job is placed by pasting coordinates.
  A check in the migration holds the place whole: both halves and a source,
  or none.
- Jobs made before this have no place until saved again;
  `scripts/geocode-jobs.ts` asks once for each unfinished one (counts unless
  `--apply`).

### The clock

A shift (`TimeEntry`) is clocked in on site from the phone and clocked out
wherever the day ends; the positions in between are `LocationPing`s
(`modules/timeclock/`, `/api/m/v1/timeclock…`). The rules are pure, in
`@nodo/core/timeclock/punch`, so the phone asks them before it queues a punch
and the server again when it arrives.

- **Every punch is the phone's own**: the time the button was pressed, the
  fix, and a `clientId` made once per clock-in. Sent again it finds the
  shift the first one made, so a punch queued without signal is sent until it
  lands. The time is taken within limits — not more than five minutes ahead
  of the server, not older than a week — and `*ReceivedAt` says when it
  arrived, so the timesheet can call a punch late without refusing it.
- **Clocking in is refused away from the job** (`outside`, with how far), on a
  fix wider than the circle (`imprecise`), on a job with no place
  (`no_site`), before consent and with a shift already open. **Clocking out
  is taken anywhere** — somebody who forgot and drove home must still end the
  day — and `clockOutInside` records where. It isn't behind the job's guard
  either: a job finished mid-shift can't trap the clock.
- **One open shift per person per company**, a partial unique index written
  by hand. Per company, so a refusal can't tell one company somebody is
  clocked in at another. `jobName` is frozen at clock-in and the job is
  `SetNull`: deleting a job doesn't take the hours worked on it.
- **Consent is per company** (`Membership.locationConsentAt`), asked before
  the first punch, and can't be withdrawn while a shift is open.
- **Positions belong to a shift**: a batch keeps only what was recorded
  between its clock-in and its end, and `(timeEntryId, recordedAt)` is
  unique, so a batch sent twice is stored once. A shift the clock ended for
  being away keeps them until the countdown ran out (`trackEnd`): where they
  went instead is what a supervisor opens it to see, and none of it counts
  as worked.
- `timeclock.punch` is everybody's who works on site; seeing and correcting
  other people's hours (`timeclock.read.all`, `timeclock.update`) is Admin,
  Manager and Project Lead's; exporting them is Owner's alone. That is what a
  new company starts with. Companies that already exist get them only on
  Owner and Admin, from `scripts/grant-timeclock.ts`, and hand them to their
  other profiles themselves.

### Leaving the job, errands and travel

What happens when somebody leaves the job's circle mid-shift
(`@nodo/core/timeclock/movement`, pure; `movement-service.ts`, `settle.ts`).
The phone sends what the system's geofencing reports — `LEFT`, `RETURNED` —
and the person's own `ERRAND`, as `TimeEntryEvent`s with their own
`clientId`; the shift's state is **folded from them in the order they
happened**, not the order they arrived, so a drive without signal tells the
same story as one with it.

- **Away too long ends the shift at the moment they left** — the time away
  wasn't on the job — when the company sets `siteReturnMinutes` (0, the
  default, never does). An errand stops the countdown until they're back; one
  declared after it ran out comes too late. They and whoever holds
  `timeclock.read.all` are told (`TIMECLOCK_AUTO_OUT`, once per shift).
- **Travel is its own stretch**, `TimeEntry.kind = TRAVEL`: on no job (a check
  in the migration), `jobName` the one it left, paid like a shift and counted
  in the day's breaks, a column of its own in the CSV. "Going to another job"
  ends the shift where they left and starts travel there (`startTravel`);
  arriving and taking the next job up ends whatever is open and starts it at
  the same instant (`switchSite`, held to a clock-in's refusals). Both are one
  transaction, so nobody is on two stretches, or none, in between. Travel that
  reaches no job ends at `travelMaxMinutes`. Travel can't be corrected, only
  deleted — the form would put a job on it.
- **What the clock closed, the clock may reopen.** A `RETURNED` dated in time
  that arrives after the clock ended the shift reopens it, unless anything
  started since or a supervisor touched it; a later departure moves its end.
  What a person ended (`endedBy: PUNCH`, `SWITCHED`) is never moved.
- **Settled whenever it is read** — the phone opening the clock, a punch, an
  event — and by `/api/cron/clock` and the daily sweep (`settleOpenEntries`),
  so a flat phone still ends its shift. `endedBy` says how each ended, on the
  timesheet and in the CSV's notes.
- Suggesting the switch after `siteSwitchMinutes` inside another job is the
  phone's: the server only hands it the setting, with the rest of the policy,
  in `GET /timeclock`.

### Old positions and forgotten shifts

- **Positions are kept for `Company.locationRetentionDays`** (180 by default,
  `/settings/timeclock`). The daily sweep then thins each closed shift past
  it (`thinOldTracks`): the positions become one simplified line on the shift
  (`TimeEntry.track`, an encoded polyline from `@nodo/core/timeclock/track`,
  Douglas–Peucker at 15 m) and are deleted in the same transaction. The
  shift's page draws that line, and says it's simplified. The punches are
  never deleted, since pay is worked out from them, and an open shift is
  never thinned.
- **A shift on a job still open after 14 hours** (`LEFT_OPEN_AFTER_MS` in
  `punch.ts`) raises `TIMECLOCK_LEFT_OPEN` to the person and to whoever
  holds `timeclock.read.all`, once per shift. The check runs in the daily
  sweep, after settling, and in `/api/cron/clock`. Travel isn't asked
  about, because it ends by itself.
- **How often the phone records a position** is
  `@nodo/core/timeclock/sampling`, pure and ready for background tracking:
  - Every 5 minutes still on the job — also how late a departure can be
    read from the track.
  - Every 2 minutes or 50 m on the move (2.5 m/s or more, so walking around
    the site doesn't count).
  - Every 5 minutes still away from the job.
  - Always at balanced precision.
  - Positions go up in batches: every 20 minutes, at 30 queued, and always
    at clock-out (`shouldFlush`).

### Hours and pay

`/timesheets` is everybody's week (`timeclock.read.all`), a person's shifts
under it (also one's own with `timeclock.punch`), and `/timesheets/export`
the CSV for payroll (`timeclock.export`). The rules are pure:
`@nodo/core/timeclock/pay` for the arithmetic, `modules/timeclock/timesheet.ts`
for laying shifts out, so the screen and the file add up identically.

- **To the minute, per day.** A shift is rounded to the nearest minute and
  belongs to the day it started on, on the company's calendar. A day's
  breaks come from all its shifts together — two jobs of three hours is a
  six-hour day — by the law's table (`breakAllowance`). Paid rest breaks are
  listed, never deducted; the unpaid meal break comes off any day over four
  hours. How long each lasts is the company's (`/settings/timeclock`,
  `Company.restBreakMinutes`/`mealBreakMinutes`; a meal break of 0 is a paid
  one), carried in `ctx.company.breakPolicy`.
- **An open shift counts nothing** until it ends, and says so: on the screen
  and as a note in the file, so a total is never read as complete when it
  isn't.
- **The hourly rate is the membership's** (`Membership.hourlyRate`), set in
  Settings → Team. Pay is `timeclock.export`'s: without it the rate is not
  read from the database at all and the column is absent, not blank — the
  same shape as `quotes.read.amounts`. The amount is worked out from the
  minutes, not from the rounded hours, so it is right to the cent.
- The file writes decimal hours (7.75, not 7:45), which is what payroll
  multiplies, one row per person and day or per person, at most a quarter at
  a time.
- **A supervisor corrects, and the correction is kept**
  (`timeclock.update`, `corrections-service.ts`): a shift entered by hand for
  a phone that failed, a shift put right — the forgotten clock-out, the wrong
  job — or deleted, and the meal break of one day (`TimesheetDay`, which
  replaces the company's for that day whatever its length: it is what was
  taken, not what was owed). Each writes a `TimesheetChange` in the same
  transaction, with what it was, what it became and a reason the form
  demands; a deleted shift keeps its line. A correction is held to what a
  punch is — nothing in the future, no two shifts at once (an open one runs
  until now), nothing over 24 hours — a shift that ended can't be reopened,
  and **nobody corrects their own hours**, on the server. The rules are pure
  (`corrections.ts`). A shift's page (`/timesheets/<user>/shifts/<id>`) shows
  it on the map with the track between the punches — solid in the company's
  colour inside the job's circle, dashed red outside it (`trackRuns`) — its
  history and the forms; a shift the clock ended says so where the
  clock-out's position would be. The CSV's notes say which figures were
  typed or adjusted.

### Files go straight to the store

A Vercel function's body stops at **4.5 MB**, whatever `bodySizeLimit` says, and
a phone photo is 5–12 MB, a site video hundreds. So a job's files never pass
through a function: the browser uploads to Blob directly (`upload()` from
`@vercel/blob/client`), and `/api/jobs/<id>/upload` only decides whether to hand
it a token — the same `jobAccess` questions as every job page, a path under
`companies/<companyId>/jobs/<jobId>/`, and the type and cap that
`@nodo/core/jobs/files` allows for that extension. Blob enforces the token: a different
path or content type is refused by the store, not by us.

- **The type comes from the extension**, from one table read on both sides.
  Browsers report nothing for a `.dwg` and something different for a `.mov` on
  each platform; the extension is the one thing every side agrees on.
- **Registering is a second, separate check.** `registerJobFilesAction` writes
  the rows afterwards and trusts nothing the browser reports: the path must be
  under the prefix, the URL must be the store's own for that path, and size and
  type are read back with `head()`. Blob's `onUploadCompleted` callback is not
  used — it can't reach localhost, and a check that only runs in production is
  a check nobody has seen run.
- **Photos are compressed in the browser** (`browser-image-compression`, loaded
  only when somebody uploads one): 2560 px on the long edge, JPEG stays JPEG and
  PNG becomes WebP so transparency survives. A 480 px WebP copy goes up beside
  it, and every gallery shows that — the originals are only fetched in the
  lightbox. Videos and documents go as they are. HEIC is refused by name: the
  `accept` lists the image types, which is what makes iOS hand over a JPEG.
- **A PDF's first page is drawn in the browser too** (`pdfjs-dist`, its worker
  bundled rather than fetched from a CDN) and goes up as the same kind of
  thumbnail, so a plan shows its cover sheet on the tile. A PDF that can't be
  drawn goes up without one — the picture is a courtesy, never a reason to
  refuse the file. Word, Excel and PowerPoint get no preview: nothing light
  draws them in a browser, and the free Office viewer would mean handing a
  customer's documents to Microsoft. They get a tile in their program's colour
  with the extension written on it instead.
- **One timeline line per batch** (`FILES_UPLOADED`, with a handful of
  `fileIds` for thumbnails), not one per photo.
- **Rows are deleted before the stored files**: a
  file left in the store costs kilobytes, a row pointing at a deleted file is a
  broken thumbnail. Deleting a folder takes its subtree; deleting the job clears
  its files from the store too.
- **A tool taken away takes its lines off the timeline.** `activityPermission`
  maps each `JobActivityType` to the permission that reads it, so a profile
  without `files.read` sees neither the files nor their thumbnails.

### The Message Board

Posts with a title, a body in the **full** editor, attachments and comments
(`modules/jobs/board/`). Basecamp's shape, because that is what the people
moving over already know.

- **A draft is its author's alone.** `publishedAt` null is a draft, and
  `visiblePosts` lets only its author see it — not a moderator either: a draft
  is somebody still deciding what to say. Publishing is what writes the
  timeline line and raises the notices, and only the first publish counts
  (`updateMany … where publishedAt is null`), so a double press is one line.
- **An edit is a correction, not news.** A published post that changes is
  marked `editedAt` and notifies nobody again.
- **Who hears about a post is the author's choice**: everybody following the
  job, only the people ticked, or nobody. A comment is heard about by whoever
  is already in the conversation — the post's author and everybody who
  commented — not the whole job. Either way the list is cut to people still
  on the job whose profile reads the board (`canRead`): a notice is a link,
  and a link that answers 404 is noise.
- **Attachments are `JobFile` rows** with `postId` or `commentId`, through the
  same pipeline as Docs (`useUploadQueue`, `verifyUploads`). They go up while
  the post is being written and travel with the form as JSON; the action
  checks them the way Docs registration does and, if one is refused, takes
  the half-made post back out. Docs & Files lists only what was filed there
  (`postId` and `commentId` null). A check in the migration holds a file to
  one home and a comment to one subject.
- **Deleting a post takes its lines off the timeline**, matched on
  `params.postId`. A line that leads to a 404 is worse than no line.
- **Categories are the company's** (`JobPostCategory`), the standard five
  stored by `key` and translated like a standard profile. The migration seeded
  them for every company already there; `createCompanyWithOwner` seeds each
  new one; a test holds the two lists together.

### The confidential board

The Message Board's twin, for what the office keeps from the crew — the
contract, the invoicing summary (`/jobs/<id>/confidential`). It is the same
`JobPost` with `board: CONFIDENTIAL`, so it has everything the board has —
drafts, categories, the full editor, files, comments, notices, moderation —
and the four screens are written once (`board/pages.tsx`) for both.

- **Its own four permissions**, `confidential.read/create/update/delete`,
  nobody's by default but `OWNER`'s: who reads it is somebody's decision.
  Existing companies' owners get them from
  `scripts/grant-owner-permissions.ts`. Being on the job grants nothing, as
  everywhere; `@nodo/core/jobs/boards` is the table of which permission
  opens which board, its path and its timeline lines.
- **The leak to guard against is a query that forgets the board** — it would
  show the contract on the Message Board and nothing would fail. Every read
  of `jobPost` lives in `board/service.ts` and names its board;
  `board-isolation.test.ts` reads the source and fails otherwise. A guard
  that finds a post by id (`findPost`) reads the board off the row and asks
  that board's permission, never the one the form or the app named.
- **Nothing reaches anybody else on the way out.** Its timeline lines are
  types of their own (`CONFIDENTIAL_POST_PUBLISHED`, `…_COMMENT_ADDED`)
  read with `confidential.read`; a comment on it is read with the post's
  board (`commentSubject`); notices and the "only the people I pick" list are
  cut to whoever reads it; its files are attachments, so Docs & Files never
  lists them.
- **The files are on the public store**, like every other file: the link
  doesn't guess, but it opens for whoever holds it, and keeps opening after
  a permission is taken away. A private store with a download route that
  checks the session is the step up if that ever matters.
- **The app reads it as it reads the board** — `GET /jobs/<id>/posts?board=
  confidential`, and `/posts/<id>` answering to the post's own board — and
  writes and comments on it the same way.

### To-dos

Lists of steps, each with people, days, notes, files and its own comments
(`modules/jobs/todos/`). A list is a stage of the work and the order of both
lists and to-dos is somebody's plan, so they are ordered by hand (`position`),
dragged with the same dnd-kit the quote's sections use.

- **Ticking off is its own door.** `setTodoCompletedAction` reaches only
  `completedAt`/`completedById`, behind `todos.complete`; everything else is
  `updateTodoAction`, behind `todos.update`. A Worker can say something is done
  without being able to move when it was due.
- **Each tick is history.** Completing and reopening each write a line, and only
  a real change counts (`updateMany … where completedAt is null`), so a double
  press is one line. Finishing a to-do tells whoever wrote it down.
- **People are the job's people.** Assignees are cut to `JobMember`s on the
  way in; only the newly assigned hear about it, so moving a date doesn't
  re-notify anybody.
- **A reorder is all or nothing.** `isPermutationOf` accepts the ids only as a
  rearrangement of exactly what is there — an id from another list, one
  missing, one twice is a stale screen or a forged post. Done to-dos sit below,
  most recently finished first, and keep their position for if they are
  reopened. The screen moves first (`useOptimistic`) and goes back by itself if
  the server says no.
- **Every to-do line carries `listId`**, so deleting a list takes all of its
  lines off the timeline with it; moving a to-do rewrites its lines' `listId`.

### The Schedule and the Lineup

Events on a job (`modules/jobs/schedule/`), and every job on one timeline
(`/lineup`).

- **An event is placed by its days, not its instants.** `startsOn`/`endsOn`
  are the days it covers on the company's own calendar, and every view lays it
  out by them; a timed event also keeps `startsAt`/`endsAt`. The form sends days
  and wall-clock times and the server turns them into instants in the company's
  timezone (`@nodo/core/zoned-time`, which asks `Intl` rather than doing offset
  arithmetic — the tests cross a daylight-saving change). A day is then the same
  day wherever the server runs, and the calendar never needs a timezone at all.
  Two checks in the migration hold the shape: the end isn't before the start,
  and a timed event has both instants while an all-day one has neither.
- **The geometry is pure** (`@nodo/core/jobs/schedule/calendar`): which weeks a view shows
  (weeks start on Monday), which row of a week each event takes so that
  something running several days is one bar rather than a copy per cell, where
  a job's bar sits in the Lineup's window, and what dragging an end does. Days
  are `YYYY-MM-DD` strings throughout.
- **The Schedule shows to-dos falling due** beside the events, read-only, for
  whoever reads to-dos: a due date is a date on the job's calendar.
- **A milestone is an event with a flag**, and it is what the Lineup draws over
  the job's bar.
- **The Lineup moves a job's dates by dragging**, through the very
  `setJobDatesAction` the job's own dates dialog uses — `jobs.dates`, checked on
  the server. The bar moves first (`useOptimistic`) and goes back if refused;
  the arrow keys do the same without a pointer. It sees what `jobVisibilityWhere`
  lets the person see, so a Worker gets the bars of their own jobs.
- **A job's colour is one of `JOB_COLOURS`** — chosen to carry white text — or,
  with none chosen, one derived from its id, so it is the same colour every time
  it is drawn. Anything else posted reads as none.

### The Chat

Quick talk on a job (`modules/jobs/chat/`), beside the Message Board's titled
posts. **Plain text** — line breaks and links, nothing else — because it is
typed in a hurry on a phone; files go through the same attachment pipeline as
everything else (`JobFile.chatMessageId`, a fifth home in `JobFile_one_home`).

- **Polling, not a socket.** The screen asks `/api/jobs/<id>/chat` every few
  seconds while its tab is visible, the same shape as the quote's thread. The
  route and the page draw through one `chatFeed`, so a message that arrives by
  poll reads exactly like one rendered. Older messages come a page at a time
  with `?before=<id>`.
- **Written and deleted, never edited** — the catalogue has no `chat.update`.
  Deleting is `canTouch`: own with `chat.delete`, anybody's with `jobs.moderate`
  too. Whether each message may be deleted is worked out on the server and sent
  as a flag, since a client component can't be handed the rule.
- **A mention is a fact, not a rendering.** `mentionedIn` finds `@Name` against
  the job's members when the message is sent and stores the ids
  (`mentionIds`); only those are drawn as mentions later. The longest name wins
  at each `@`, a name must end at a word boundary, and an `@` after a letter
  (an email address) is not one. **Only a mention rings the bell**
  (`JOB_CHAT_MENTION`) — a notice per message would be a bell nobody reads.
- **One timeline line per person per day** (`CHAT_MESSAGES`), not per message.
  Its count is recounted from the messages on every send and delete rather than
  incremented, so a deletion can't leave it wrong; the last message of the day
  going takes the line with it.
- **Enter sends, Shift + Enter is a new line** — except on a touch screen, which
  has no Shift + Enter, where Enter is a new line and the button sends.

### Comments, wherever they are

`JobComment` hangs off one thing — a post, a to-do, a list or an event — and a check in
the database holds it to exactly one. `comments/subject.ts` turns those keys
into the answers every caller needs: which tool's read permission it also takes
(a profile that doesn't read to-dos doesn't reach their comments through the
comment), and which page it lives on. Writing, editing and deleting one, and who
hears about a reply, are written once (`comments/service.ts`,
`comments/actions.ts`), and `CommentThread` draws every conversation. A test
reads the schema and the migrations and fails if another commentable thing is
added to one and not the other.

## The three security contexts

Everything built before answered a single question: "does this user belong to
this company?". Layers 4 and 5 brought two more actors on stage:

| Guard | Who | What it enables |
|---|---|---|
| `requireCompanyContext()` | the company's team | session + membership + profile permissions |
| `resolveShare(token)` | the end customer, with no account | view and reply to **one** quote |
| `authenticateKey(token, origin)` | the web form | create a lead, nothing else |
| `mobileRoute(…)` | the team, from the phone app | the same as the first, through a bearer token |

All three lead into the same `ctx.db` bounded by company. Isolation isn't
reinvented for the new actors: what changes is who comes in, not how it is
filtered.

## The app's sign-in

A phone has no subdomain and no cookie, so the app sends
`Authorization: Bearer nodo_mt_…` and names the company in `X-Nodo-Company:
<slug>` on every request, to `/api/m/v1/…` on the root domain. The token says
who; the header says where, and **membership is checked per request by the same
`buildCompanyContext` the web goes through** — so `session.ts` is still the one
place that works out which company somebody belongs to. One token reaches every
company the person is an active member of; `GET /companies` is what to choose from.

- **Every handler is built by `mobileRoute`, `mobileUserRoute` or
  `mobilePublicRoute`** (`modules/mobile/route.ts`), and `route-coverage.test.ts`
  reads `app/api/m` and fails on one written by hand: it would skip the bearer
  check and work perfectly in every test that sends a valid token.
- **Errors are codes, never sentences** — `{ error: "invalid_credentials" }`,
  `403 no_access`, `409 job_closed`, and field errors as the same `validation.*`
  keys the web's schemas emit. The app carries `@nodo/messages` and translates
  them; signing in, the server doesn't know the person's language yet.
- **A password, then a code by email**, unless this phone was trusted in the
  last 30 days. Six digits, ten minutes, five tries, three codes per quarter
  hour — Resend's free plan is 100 emails a day for everything. The code is an
  HMAC keyed by `AUTH_SECRET` and salted with the challenge, and is good only on
  the phone that asked for it. Locally it is also printed to the Next terminal,
  whether or not the email went out.
- **No session and no code without an active membership** in a company that is
  on. Wrong passwords are counted by email and by IP (`MobileLoginFailure`); an
  unknown email is compared against a decoy hash so it takes as long to refuse.
- **Only hashes are stored**, of the token and of the app's device id. A
  session lasts 90 days and slides forward at most once a day of use; signing
  out revokes this phone and no other.
- **A phone's push token hangs off its session** (`PushDevice`, `PUT
  /push-device`): signing out stops its notices, and a token is held by one
  session only, so a phone handed to somebody else stops getting the
  previous person's. No company — a notice from any of them reaches it. The
  app's bell is `GET /notifications` (kind and parameters, worded by the app)
  with `POST /notifications/<id>/read` and `/notifications/read-all`.
- The five tables belong to the person, not a company, so they are
  `GLOBAL_MODELS`.

### Jobs from the app

`/api/m/v1/jobs…`, `/todos/<id>…`, `/todo-lists/<id>/todos`, `/chat/<id>`,
`/posts/<id>…`: the list, a job, its timeline, its to-dos and their lists,
its chat, its schedule, its files and its Message Board. **Every
one calls the same services the web's actions do**, so the timeline lines,
the notices and the emails come out identical whichever side did it.

- **One guard for both sides.** `jobContextFor(ctx, jobId, permission)` in
  `jobs/access.ts` asks the three questions and returns null for a job this
  person can't see; `requireJobContext` turns that into the web's 404 page and
  `jobIn` (`mobile/jobs/guard.ts`) into the app's `404 not_found`. Something
  inside a job — a to-do, a message — is found first and the job read off its
  row, as on the web, and the tool's read permission is asked for too.
- **Data, not text.** Instants are ISO, days `YYYY-MM-DD`, a timeline line is
  its type and parameters, and nothing is formatted: the app has the
  company's format and the person's language from `/me`. Whatever depends on
  the reader's permissions comes as a flag (`canDelete`), and a job's own
  `permissions` are the context the guard settled on — a finished job's with
  the writes taken off.
- **The app writes plain text.** To-do notes and comments become HTML through
  the web's own schemas (`plainTextToHtml`, then `todoSchema`), and a `PATCH`
  changes only what it sends, so fixing a date from the phone keeps the notes
  somebody formatted on the web. Rich text comes back sanitised, for the app
  to render read-only.
- **The Message Board is written from the phone too.** `POST
  /jobs/<id>/posts` and `PATCH`/`DELETE /posts/<id>` go through the web's
  `createPost`/`updatePost`/`deletePost` under its `postGuard` (`mobile/jobs/
  posts.ts`): published or kept as a draft, who hears about it, files added
  and taken off; the body is HTML from the app's editor, sanitised by
  `postSchema`, and left out on an edit it stays. A draft opens for its
  author alone and takes no comments; the board's list brings the reader's
  drafts and the people "only the people I pick" picks from. Comments are
  plain text. Categories travel as stored — a standard one is its `key`,
  which the app translates.
- **The app does to to-dos what the web does.** Lists are made, renamed
  (`POST /jobs/<id>/todo-lists`, `PATCH /todo-lists/<id>`, field by field
  like a to-do), read on their own with their comments (`GET
  /todo-lists/<id>`, `POST …/comments`) and deleted; to-dos are deleted;
  and both are put in order with every id at once (`PUT
  /jobs/<id>/todo-lists/order`, `PUT /todo-lists/<id>/order`) — a stale
  order is `409 order_stale`, as the web's `orderStale`.
- **Docs is the web's Docs.** Folders are made (`POST /jobs/<id>/folders`),
  renamed and deleted (`/folders/<id>`); a filed file is renamed, moved or
  both (`PATCH /files/<id>`, `folderId` null for the top) and deleted —
  under the web's `folderGuard`/`fileGuard` (`mobile/jobs/docs.ts`), so
  somebody else's needs `jobs.moderate`. `GET …/files` says per folder and
  file whether it may be changed, and lists every folder by its path to
  move into. Names are asked in the app's own dialog (`ask`).
- **The job itself is managed from the phone**, each act behind the web's
  own permission and service: its fields (`PATCH /jobs/<id>`, `jobs.update`,
  what isn't sent kept), its dates (`PUT …/dates`, `jobs.dates`), its status
  short of finished (`PUT …/status`), finishing and reopening (`POST
  …/finish`, `…/reopen`), its people (`GET`/`POST …/members`, `DELETE
  …/members/<userId>`, `jobs.members`) and following it (`PUT …/following`,
  anybody who reads it). Trades stay in Settings: they are the company's.
- **The scope of work too** (`/jobs/<id>/scope`, `…/scope/<itemId>`):
  read with its history, each line copyable, and with `scope.update`
  added, changed and taken off through the web's `scope-edits` — the line
  looked for on the job in the address, a write-up left out of an edit kept.
  The write-up is edited in the app's Tiptap with the quote's `basic`
  toolbar. The line's schema is `scope-schema.ts`, apart from the database.
- **Notice switches from the phone** (`GET`/`PUT /notification-preferences`):
  the web's opt-outs, one switch for the email, the bell and the push,
  through the same `setPreference` the web's checkbox uses. They come
  grouped — jobs, the clock, sales — and only the groups the profile
  reaches (`preferenceGroupsFor`, pure; a test holds every kind to one
  group), so somebody on site isn't asked about leads.
- **A comment is edited or deleted at `/comments/<id>`**, wherever it is,
  under the web's `commentGuard`: the job, the author and the subject read
  off the row, the subject's read permission too, and somebody else's
  comment only with `jobs.moderate`.
- **Ticking off is `PUT …/completion` with the state wanted**, not a toggle: a
  retry after a dropped connection can't undo the first press, and `changed`
  says whether this one did anything.
- **Files go straight to the store, as from the web.** `POST
  /jobs/<id>/uploads` with a name and a size hands out a Blob client token
  for **one** file, at a path the server builds under the job's prefix — the
  app never names a path — and the app `put()`s to Blob with it. What came
  back then travels as `uploads` with the to-do, comment or message it
  belongs to, or to `POST /jobs/<id>/files` to file it in Docs, and is
  checked all over again by `verifyUploads`. The size is the one after the
  phone compressed it, so it is held to the stored cap (`uploadRefusal`)
  and a HEIC, a `.exe` or a 30 MB photo is refused before a byte goes up;
  the store holds the token to the same type, path and cap.

## Lead ingestion API

`POST /api/v1/leads` on the root domain. The key identifies the company, so the
snippet handed to each customer is identical except for their token.

- **Public key** (`nodo_pk_…`): travels in the HTML of an open site and **is not
  a secret**. It requires a domain list; the browser sends `Origin` and that
  cannot be faked from JavaScript.
- **Secret key** (`nodo_sk_…`): server to server, with no origin restriction.
- The **hash** is stored, never the token. It is shown once, when created.
- Defences: allowed domains, rate limit, honeypot field, 64 KB cap and an
  idempotency key. Rejections are mute: it is never confirmed whether a token
  exists.
- The per-IP limit is bounded **per company**: counting it globally would block
  different people behind the same NAT or mobile CGNAT against each other.

## Customer portal

`/q/<token>` on the company's subdomain, so the customer sees their branding.

- The page speaks the **quote's** language, not that of the customer's browser.
- "Viewing now" comes from a heartbeat every 20 s that updates a row; the
  dashboard polls every 10 s. No real-time infrastructure.
- **A closed tab says so, rather than being waited out.** A heartbeat gone
  quiet and a tab that closed on purpose looked identical for up to the whole
  45 s presence window — long enough that closing a customer's tab in a demo
  read as the "viewing now" dot lying. `QuoteShare.viewing` is the tab's own
  word for it: the heartbeat sets it true, and `pagehide` — the page actually
  being torn down — sends one last beacon that sets it false immediately,
  through `navigator.sendBeacon`, which a browser still delivers at that
  instant when a `fetch`, even `keepalive`, isn't guaranteed to survive it. The
  window still matters as the fallback for a tab that never gets to say
  anything — a crash, a killed process — so `isViewingNow` ANDs the flag with
  it rather than trusting either alone.
- **The first beat also records the opening**, and the page render does not. A
  render is not a visit: every action in the portal revalidates the page, so
  accepting a quote or sending a message logged an opening that never happened
  and bumped the counter the company reads — the one sitting beside "viewing
  now", which is real. A beat comes from a browser with the page in front of
  somebody. The trade is that a customer with JavaScript off stops being
  counted; they could never have accepted or replied either.
- **The thread keeps itself up to date** by polling while its tab is visible,
  on both sides: `GET /api/quotes/<id>/live` for the team and
  `GET /api/q/<token>/messages` for the customer. Both go through the same
  `formatThread`, so a message that arrives without a reload reads exactly like
  one that was there on first render. The customer's feed answers to the link
  and nothing else — revoking it stops the conversation, not just the page.
- **The team's panel asks once, not twice.** Presence and the thread were two
  polls side by side every 10 s; `QuoteLive` asks `/live` for both and the
  tracking card and the thread read from it. How often is the server's answer
  (`livePollSeconds`), returned with every poll: 15 s while the quote awaits a
  decision, 60 s once it is decided or run out, and **not at all once the link
  is revoked or expired**. A closed quote is not a closed conversation — the
  customer can still write while the link opens, and somebody who accepted and
  then asked a question is the last person to leave unanswered — but nothing
  can change behind a closed link.
- Sending refreshes the thread as **part of the action**, not in an effect
  watching the result: two sends in a row then behave like one.
- Acceptance is configured per company (simple statement or with a checkbox,
  drawn or typed signature, comments and purchase order) and **freezes the legal
  text** when accepted.

### The link, after it has gone out

Only the hash of the token is stored, so an issued link can never be read back.
Two consequences the panel has to live with:

- **Every send adds a link; it doesn't replace the one before.** Only the hash is
  stored, so an issued token can never be read back — keeping it would let anyone
  with a database dump accept a quote in the customer's name, and accepting is a
  commercial commitment, not a read. That used to mean each send *replaced* the
  single hash, so a follow-up asking somebody to look at a quote broke the email
  that first sent it to them. `QuoteShareToken` holds several hashes against one
  share, which keeps the property that matters — they are still hashes, a dump is
  still useless — while every link handed out goes on working.
- **What closes a link lives on the share**, so revoking shuts every door at
  once. That is what revoking was always meant to mean.
- **A link doesn't run out with the quote.** It used to carry `validUntil` as
  its own expiry, so a customer who came back a week late found a dead page —
  exactly the customer worth ringing. Now it opens until revoked, and a quote
  that ran out (`quoteRanOut`: `EXPIRED`, or still `SENT` past its date before
  the sweep gets to it) is shown with a banner, on the page and in the PDF,
  and nothing to accept, decline or sign; the thread stays open. Opening one
  tells the Owners, Admins and whoever wrote it, once a day
  (`QUOTE_EXPIRED_OPENED`, in place of the ordinary "opened"), and the team's
  Customer link card is left with only "View as customer".
- **A revoked token stays revoked**, even after a later send reopens the share.
  Sending again is somebody deliberately letting the customer back in; it must
  not also let back in whoever the link was taken away from. A company that
  revoked because the quote went to the wrong address would otherwise reopen the
  wrong person's door by fixing the address and sending again.
- **"View as customer" is a separate route** (`/quotes/<id>/preview`), not the
  customer's link. Opening the real one would beat presence, count as an opening
  and send "your quote was opened": the company would be watching itself.

Both routes render the same `QuoteDocument` from the same `companyDocumentSelect`
and `quoteDocumentInclude`, so the preview cannot drift from what the customer
opens. The preview passes `token: null`, and everything that would write —
heartbeat, acceptance, reply box — is left out rather than shown dead.

Revoking is reversible: sending again reopens the link, on purpose. The quote's
status is never touched by revoking — one whose link was closed is still a quote
that was sent.
- The four email notices go out with `after()`, outside the response. The open
  one only notifies the first time each day.

### The quote's page, once saved

Two tabs (`QuoteTabs`): **Quote** is what it says — the form or the read-only
document, then the attachments and the thread, with Totals floating beside all
of it — and **Activity** is what happened to it: tracking, the link, the
follow-ups and reusing it on the left, the acceptance and the logs on the
right. Both stay mounted and only the inactive one is hidden, or switching to
glance at the tracking would throw away an unsaved edit; the tab goes in the
address (`?tab=activity`) by replacing the entry, not by navigating. The
attachments and the thread post forms of their own, so they can't sit inside
the quote's `<form>`: `QuoteForm`'s `after` renders them outside it, with the
form `display: contents` so its columns and theirs share one grid. The
Activity tab carries the "viewing now" dot, from the same `QuoteLive` poll.

### Several people, one quote

A quote goes to a **primary** — the "For" on the document — and any number of
copies (`QuoteRecipient`). The primary starts as the lead's person; copies are
added on the quote, from the contacts or by typing an address, which creates
the contact when there isn't one (matched on the email alone, the same rule a
web enquiry uses). A copy can be made primary or taken off.

- **The primary is mirrored into `Quote.clientName/clientEmail/clientPhone`**,
  in the same transaction as any change to it. Everything that already read
  those — the document, the PDF, the lists — keeps reading them and knows
  nothing about recipients.
- **Each recipient gets their own email and their own link.** `to:` carries one
  address, never a Cc, and `{{customer}}` names all of them (`joinNames`, in the
  quote's language: "Ana, Bruno and Carla"). The follow-ups, the review request
  and the acceptance confirmation go to all of them the same way.
- **The token is who is reading.** `QuoteShareToken.recipientId` is what the
  portal signs an acceptance with and what the log names — "Opened by Bruno".
  The acceptance form asks for **no name and no email**: a typed name is
  whoever the person holding the link says they are, and the server ignores
  one if it is posted. A link issued before recipients existed belongs to the
  primary (`viewerFor`).
- **Taking somebody off revokes their links**, only theirs. Taking somebody off
  a quote has to mean they can no longer accept it.
- **The log freezes names, not ids** (`QuoteEvent.recipientName`,
  `QuoteMessage.authorName`): it must go on saying who opened it after that
  person is taken off the quote.
- **A decision the team records goes in the same log**, as `ACCEPTED` or
  `DECLINED` with `QuoteEvent.userName`. It once reached only the lead's
  activity, so the quote's own history couldn't say who declined it, and a
  quote with no lead kept no author at all.
  `scripts/backfill-quote-decision-authors.ts` wrote the older ones from
  those lead lines.
- **Declining from the company's side asks why**, because it isn't always
  the customer's answer: a quote replaced by another or sent by mistake is
  the company's own reason. One of `QuoteDeclineReason`, stored as a token
  and worded when read, so it can be counted one day; a note beside it, required
  with `OTHER`, where it is the reason (`teamDeclineSchema`, checked on the
  server). The history reads "Declined by María · Replaced by another
  quote". The customer's own decline still puts its reason in the thread.
- **Accepting from the company's side asks how, and for the customer's
  word.** One of `QuoteAcceptReason` (by email, by SMS or WhatsApp, on the
  phone, in person, the link didn't work, other) and at least one file —
  the screenshot, the email, the signed copy — because a button pressed in
  the office has neither the portal's signature nor its fingerprint. The
  files go from the browser straight to Blob, in the quote's own
  `evidence/` folder (`prepareAcceptanceEvidenceUploadAction`), and the
  decision names them; `decideQuoteAction` checks each against the store
  (`isEvidencePathOf`, `head()`, the attachment's types and size) and they
  become `QuoteEventFile` rows on the `ACCEPTED` event. They are the team's,
  listed under that line of the history, and never reach the customer; a
  decision that fails deletes them.
- **One primary per quote** is a partial unique index written by hand in the
  migration — Prisma can't declare one — so the swap clears before it sets.

The recipients card sits outside the quote's own `<form>` and acts
immediately; on `/quotes/new` it doesn't exist yet, and the primary comes from
the lead on the first save. "Viewing now" is still the share's, not a person's.

### Signing from a phone

Drawing a signature with a mouse is hard; with a finger it isn't. "Sign from a
touch device" shows a QR; the phone opens `/sign/<token>`, and each time a
finger lifts it posts **all** its strokes, replacing the last send — a retry
changes nothing and Clear is an empty send. The portal polls for a newer
`version` every 1.5 s while the QR or the mirroring is live, and redraws. One
way only, as in Quotient: drawing on the computer doesn't go back.

- **Polling, not a socket.** The phone only sends on lift, so a second of delay
  is invisible, and a WebSocket on Vercel would need a Redis behind it for the
  two ends to meet across instances. Same reasoning as presence and the thread.
- **The QR carries its own token, never the quote's link** (`SignatureHandoff`,
  hash only, 15 minutes). Whoever scans it can draw and nothing else; accepting
  happens on the screen holding the real link. It closes when the quote is
  decided or its link stops opening, and opens only on its company's subdomain.
- **Strokes live in a fixed 600×250 box** (`portal/signature.ts`), whatever the
  canvas — a signature drawn on a phone held sideways has to land in the same
  place on the computer. Older signatures were drawn in 600×130 and nothing
  converts them: a stored signature is always **framed by its own strokes**
  (`signatureViewBox`), so the box it came from doesn't matter where it is
  shown, and a small one fills its frame instead of hiding in a corner. The
  phone suggests turning sideways for the room; upright still works.
- **"Sign here" and the line are drawn behind the canvas** (`SignatureGuide`),
  never on it, so neither is ever part of what is stored or sent.
- **`isSignaturePath`** allows `M`/`L` and numbers only: the strokes end up in
  an SVG `d` on the team's screen, and the phone's endpoint can be hand-crafted.

### The acceptance's fingerprint

What backs an acceptance beyond the signature, shown folded under it on the
customer's page and the team's card (`AcceptanceFingerprint`, one component
for both). The PDF closes with the acceptance — who, the statement, the
signature and the same rows, open, in one card framed in the company's colour.
The rows come from `fingerprintRows`, which both read, so paper and screen
can't describe one acceptance differently. Time in UTC and
the company's zone, the address, IP, browser, and:

- **"Verified by email" only when it is true** — the accepting link belonged to
  a recipient, so that token only ever travelled in the email to that address.
  An older link with no recipient shows the address without the claim.
- **Signed on a touch device** only when the strokes accepted are exactly what
  the phone sent (`signatureDeviceFor`), checked against the handoff of *this*
  quote. Drawing over them on the computer makes it this device's signature.
- **Two SHA-256s.** The signature's, which changes with a single point; and a
  record seal over every field in a fixed order (`acceptanceDigest`), with the
  time fixed in the action rather than by the column default, so an edited row
  stops matching. Our strokes carry no timing, so nothing claims to replay how
  the signature was written — Quotient's "as it's written in time" would not
  be true here.

## The emails the customer gets

Sending a quote produces **two emails, to two audiences**.

The **customer** gets a notice: the company's logo, its own words, a button, the
slogan, the company's name, the validity date and the shared footer. **No prices and no
line items.** The old version embedded a copy of the figures frozen at send
time, so editing a quote and sending again left two emails in the inbox showing
different totals with nothing to say which was current. The link is now the only
source and it is never stale — and commercial figures stay out of something that
forwards in one click, where a link can at least be revoked.

The **company** gets what used to go to the customer: lines, quantities, total.
It goes to `Company.email`, or to whoever pressed Send when that is empty, so it
works before anything is configured.

> **The logo is sized twice and that is not belt and braces.** Outlook reads the
> `width` attribute and ignores the inline style; everything else does the
> reverse. `height:auto` is what keeps the proportions whichever of them wins,
> and `max-width:100%` is for the phone. A company that has uploaded no logo
> gets no image at all rather than a substitute: the initials `CompanyLogo`
> falls back to are a rendered box, and an email client is not a place to
> reproduce one.

> **The internal copy must not carry the customer's link.** The first person on
> the team to press that button counts as an opening, shows up as "the customer
> is viewing it right now" and fires the "your quote was opened" notice — the
> company watching itself. It points at `/quotes/<id>/preview`, the same document
> with nothing that writes.

Only the customer's send decides the result. The internal copy failing is a
missing archive copy, not a failed send, and a red banner over an email the
customer already has would be a lie.

### Templates: absent is the ordinary state

`EmailTemplate` is unique per `(companyId, kind)` and stores **only what a
company chose**. No row means the platform's own wording, which is translated
into every interface language while anything typed is not. That is the whole
rule for language: the company's text wins always, and empty falls back — per
field, each taken whole, never stitching half of one onto half of the other.

The reference is **appended to the subject**, so a company that configures
nothing still gets it — it is how a customer tells two of your quotes apart in
their inbox. But `{{reference}}` is also a field, and appending unconditionally
produced `New Quote: Paula Rivas - COT-000007 [COT-000007]` in a real inbox. It
is appended only when the subject doesn't already carry it.

> **Never prefill the field with the default.** It is tempting, because it shows
> what gets sent. But prefilling turns the platform's wording into that
> company's own text the moment they save, and from then on they sit out every
> improvement to it — in one language. The default goes in the `placeholder`,
> as help, never as content.

`enabled` is only meaningful for the optional ones: sending a quote *is*
emailing the customer, so `NEW_QUOTE` offers no switch. The three time-based
ones default to **off** — the first sweep after they ship would look at every
quote already sitting out there undecided, and on by default that is a night
where every customer with an old quote is chased at once by nobody's decision.

### The three that go on a calendar

Two follow-ups and a review request, carried by the nightly sweep — nobody is
going to remember to chase a quote on its third day. The company sets the three
waits; **both follow-ups count from the send**, not one from the other, so
turning the first off cannot silently move the second and the screen can say
when each goes out.

`QuoteEmail` is what makes them safe to run every night: one row per quote and
kind, with a unique key, so a retry after a failure is free and a second attempt
is impossible rather than unlikely. The quote's own send is logged there too,
which turns it into the answer to a question nobody could answer before — what
have we sent this customer, and when — shown on the quote beside the activity.

Four things stop a follow-up beyond the calendar, and each is a way of not being
the company that keeps talking after the conversation moved on: it already went,
the quote was answered, it ran out, or **the customer wrote**. Somebody who
replied "we're discussing it internally" and gets an automated reminder two days
later doesn't read diligence — they read that nobody looked at their message. A
revoked link stops it as well: chasing with a link that no longer opens is a dead
end with the company's name on it.

**They can also be sent by hand**, from the Follow-ups card on the quote's
Activity tab (`sendFollowUpAction`): the next one only (`nextFollowUp`), only
while the quote awaits an answer through a link that opens — a follow-up
issues a link, and issuing reopens a revoked one. It writes the same
`QuoteEmail` row, so the sweep never sends it again, and it goes out even
with the template's switch off: the switch is whether the scheduler chases on
its own, not whether a person may.

**The review request can be sent by hand too**, from its own card beside
the follow-ups (`sendReviewRequestAction`), only on an `ACCEPTED` quote and
only once (`reviewRequestState`): after that the card says when it went.
With no `ReviewLink` to leave a review on, the card says so and points at
`/settings/reviews` rather than offering a button `sendToCustomer` would
refuse.

> **A follow-up mints a fresh link, beside the one the first email carried.**
> There is no way around minting one — only the hash is stored, so an issued
> token can never be read back to put in a new email. The old one keeps working:
> the share holds every hash it handed out (`QuoteShareToken`), so whichever
> email the customer opens, it opens the same quote. A resend works the same
> way.

The review request asks nothing of the thread: somebody who accepted and then
asked a question is exactly who is worth asking. It does not go out at all when
the company has listed no `ReviewLink`, because an email that asks for a favour
and then doesn't say where wastes the goodwill it was sent to collect. The links
are a row per platform, added one at a time so each is checked on the way in.

### Two kinds of braces, and they must not meet

- `{name}` in `packages/messages/src/*.json` is **ICU**, interpolated by next-intl.
- `{{name}}` in a stored template is a **field**, substituted by `applyFields`.

Putting `{{name}}` in a message file throws `MALFORMED_ARGUMENT`: ICU reads `{`
as the start of an argument and there is no doubling escape. So the field list on
the settings screen builds its own braces in the component — a message key
holding `{{customer}}` would take down the page that explains fields.

Field names are English, like routes: a user working in Spanish sees "Nombre del
contacto" beside `{{customer}}`, and a template still reads the same after
somebody switches their interface language.

### Who the email is from

`SenderNameStyle` stores a **shape, not a name**. Quotient keeps the literal
"Rolando Reveco" because an account there is one person; a company here is a
team, and a stored name would sign María's quote as Rolando. The name is worked
out on every send, and anything a scheduler sends falls back to the company —
there is no person behind it. The combined form uses the first name only, as
Quotient does: "Rolando from PlasterPro Solution Limited" already runs long.

The address stays `hello@nodo.co.nz` until each company verifies its own
domain. Whatever the shape, the name goes through `formatAddress()` — a comma in
a name would split the header into two recipients.

> **Not `no-reply@`, and every customer email carries a `Reply-To`.** A sender that
> announces nobody reads the replies is something spam filters and the inbox's own
> hints (Resend's insights flag it) mark down, and a customer who answers it would
> reach nobody. The customer-facing sends set `Reply-To` to the company's own
> address — or to whoever pressed Send when it has none — and go out as
> multipart (HTML plus a plain-text part built from the same markup, so the two
> say the same thing), as a whole document with a doctype, a language and a title.
> Authentication was never the cause of the junk-folder reports: SPF, DKIM and
> DMARC all pass.

### The acceptance email has no button

The customer accepted from a share link whose token cannot be read back from its
hash, and the team's own route would land them on a login screen. They pressed
accept a second ago; a button that goes nowhere useful is worse than none. It
fires from both doors — the portal and the team recording a phone call — because
that is the same news either way.

## Exporting quotes

`/quotes/export` (a link in the list's header, only with `quotes.export`) offers a
CSV of **one calendar year** of quotes, `GET /api/quotes/export?year=2025`. It is
a screen of its own, not a button on the list, because it has to ask something
first: a company that brought in thousands of quotes shouldn't be one click from
reading all of them in a single request.

- **A year is required and there is no "all"** — the route answers 400 without
  one, and for one in the future. The year is the company's own: midnight to
  midnight in its timezone (`yearBounds`), by `createdAt`, so a quote made late on
  31 December in Auckland is that year's even while UTC is still the afternoon.
  An imported quote carries the date it had in the old tool.
- **Three guards.** `quotes.export` *and* `quotes.read`; only the quotes the
  profile could open on screen (`visibilityWhere`, through `ctx.db`); and without
  `quotes.read.amounts` the priced columns are **absent, not blank**, and not even
  selected from the database.
- **Cheap on the database.** Read in batches of 500 by keyset on the quote number
  (never `skip`), only the columns the file has, and written to the response as it
  goes, so a year of thousands costs a few index reads and no memory. Quote has an
  index on `(companyId, createdAt)` for it.
- **The year picker is cached for what doesn't move.** A quote is stamped when it
  is made, so a past year only gains one through an import: those years are cached
  a day per company and per visibility (`unstable_cache`, keyed on plain values —
  there is no session inside a cache, so it goes through `forCompany`), and the
  current year is asked live. `unstable_cache` and not `use cache`, which means
  turning on Cache Components for the whole app; that is a decision about every
  page and not about this list.
- **A cell that starts with `=`, `+`, `-` or `@` is written as text** (`csvCell`):
  titles and customer names come from web forms, and a spreadsheet would run them.
  UTF-8 with a BOM so Excel reads the accents; dates are `YYYY-MM-DD` in the
  company's zone; money is a plain number beside its `Currency` column.
- **A `Tax mode` column leads the priced ones.** `Tax` alone reads either way: in
  an inclusive quote it is already inside the total and in an exclusive one it is
  added on top, and nothing in the figures says which. It is stored on the quote
  (`taxDisplayMode`), so the file reads it, never works it out.
- **The button says when it is done.** The answer is a file, so the page gets no
  event when the download starts: `ExportForm` posts a token and the route echoes
  it in a cookie on the response that carries the file, and the form waits for it
  (with a two-minute fallback). The route reads the first batch *before*
  answering, so the cookie only exists once there is a file to hand over. The
  token avoids `crypto.randomUUID`, which doesn't exist over plain http outside
  localhost, and the hidden input has no `defaultValue` (React would reset it).
- **`quotes.export` is nobody's by default but `OWNER`'s**, which holds the whole
  catalogue and can't be edited on the profiles screen. For companies that already
  exist run `scripts/grant-owner-permissions.ts`: it syncs the catalogue itself
  (so production needs no `db:seed`, which also creates a demo user and company)
  and without it an owner could hand the feature to another profile and not use
  it themselves.

### The phone on quotes brought in from Quotient

A quote and a lead each keep their own copy of the customer's phone
(`Quote.clientPhone`, `Lead.contactPhone`). The importer used to save it on the
`Contact` only, so every migrated quote showed none — the export was where it was
noticed. It now writes all three, and `scripts/backfill-migrated-phones.ts` repaired
what was already there: PlasterPro (`plasterprosolution`, or `--company=<slug>`),
quotes numbered below 3000, only where the phone was empty. It counts unless given
`--apply`, prints the database it is talking to, and reads
`DATABASE_URL_UNPOOLED ?? DATABASE_URL` like the other data scripts.

## Reports

The period selector (`resolvePeriod`) is a pure function and is where the edge
cases hide: year end, leap February, the last day of a quarter. `previousPeriod`
steps back by the period's own span — the month before March is February, whatever
their lengths — and always ends exactly where the current one starts, so nothing
is counted twice or lost between the two.

### What each figure is counted on

- **Accepted and declined go by `decidedAt`**, not by when the quote was written:
  a quote sent in January and accepted in March belongs to March, which is what
  makes a monthly report square with what was actually closed that month.
- **Sent goes by `sentAt`.** It follows that sent and decided don't add up — they
  count different quotes — so they are shown as separate figures.
- **The donut holds all three**, and its percentage is accepted over all three —
  not over what was answered. That is what the reference panel does, and it keeps
  the number identical to the share of the ring the accepted segment occupies, so
  the centre can't contradict the drawing.
- **Awaiting is a stock, not a flow**: what was still open at the close of the
  period, whenever it went out. **For a period that hasn't ended, the close is
  today** (`closeOf`), not the period's end: a year in progress ends on 1 January,
  but a quote valid until November hasn't run out yet. Reading the stock as of next
  January counted every quote that expires before then as already expired, so the
  card showed zero while quotes were genuinely waiting — and the same quotes were
  counted in *Expired*. The expired figure stops at the same close, which is what
  keeps the two from overlapping.
- **The funnel is a cohort.** The leads counted at every step are the same ones.
  The alternative — this month's leads against this month's acceptances — mixes
  populations and can produce a "conversion" above 100%. The price is that a
  recent period looks worse than it will end up.
- **Times are medians.** One quote forgotten for eight months would drag a mean
  away from what the team actually experiences.
- **Growth from zero has no percentage.** `percentChange` returns null and the
  panel says so, because "+100%" there would be an invented fact.

### Each panel loads on its own

Every panel is an async component inside its own `Suspense` with a skeleton, and
the boundary's key is the query string. Changing a filter therefore shows the
skeleton again instead of leaving the previous period's figures on screen, and a
slow panel can't hold up the rest. `breakdownFor` is memoised per request —
keyed on the range as text, because React's cache compares arguments by identity
and two callers build different `Date` objects for the same instant.

### On a phone: columns that don't grow, charts drawn at their width

Two things made the panels run off the right edge of a phone, and the first is
easy to repeat anywhere.

- **A grid's implicit column is `auto`, and `auto` grows to the widest thing
  inside it.** The trend chart had a minimum width so its labels stayed readable,
  and inside a one-column grid that minimum became the *column's*, pushing the
  whole panel past the screen — the subtitle cut off, the legend's amounts gone.
  The grids say `grid-cols-1` (which is `minmax(0, 1fr)`) and their children
  `min-w-0`, so a wide child scrolls or shrinks inside its own card instead.
- **The trend chart is drawn at the width it has** (`useElementWidth`) rather than
  once at 720 and scaled. Scaled to a phone, its 10px labels came out under 5px,
  which is why it had a minimum width at all. Drawn at its real width the text
  keeps its size and nothing scrolls sideways.

The donut's legend has a width it won't go below (`flex-[1_1_14rem]`) in a row that
wraps, so where it doesn't fit beside the ring it drops underneath at full width.
That is intrinsic to the layout rather than a breakpoint, which is the point: the
card is a third of a desktop page and all of a phone's. It used to be `flex-1` —
a flex basis of zero — so it always "fit" and was squeezed until its labels
vanished, wrapping row or not. A container query (`@md:`) was tried first and did
not take effect in the browser; the wrap needs nothing from the stylesheet beyond
what was already there.

### Two palettes, because the encodings differ

The **badges** (`--status-draft`, `--status-sent`, `--status-accepted`,
`--status-declined`, `--status-expired`) carry a written label beside the fill,
so they can afford green and red — which are **1.4 ΔE apart under deuteranopia**
and would be indistinguishable if colour were doing the work alone. They are
fixed values: until now "accepted" used `bg-primary`, so its colour changed with
whatever brand colour a company had picked.

In dark mode only the two neutrals move: a near-black badge on a near-black row
is invisible (1.2:1), so "expired" inverts to a light fill with dark text and
"draft" lifts enough to separate from the row.

The **chart** colours below are a separate set, and must stay that way while a
segment is identified by colour rather than by a word next to it.

The status colours (`--quote-accepted`, `--quote-awaiting`, `--quote-declined`)
are **independent of the brand colour**: "accepted" can't change meaning because
a company picks a different primary. They are validated for colour blindness
(ΔE deutan 16.3, normal vision 20.0) in light and dark, and each segment also
carries a texture so as not to depend on colour alone.

> Chart components are client components and **cannot receive functions** from
> the server. They are passed the parameters (`display`, `currency`,
> `formatLocale`) and they build the formatter themselves. The same goes for any
> `"use client"` component.

## Tables

The primitive carried almost nothing — `w-full text-sm` and a line between rows —
so every one of the seven tables in the app looked the same, because they were
all the same. What was missing was never colour: **the design system is
colour-only**, 131 tokens of it, while type size, weight, density and rhythm live
as inline classes repeated across the screens. That is where the sameness comes
from, and why it is fixed in `table.tsx` rather than screen by screen.

Three things changed in the primitive, and they reach all seven at once:

- **The header stops competing.** Grey medium words over one line, as the
  MasterX kit draws it, against rows whose subject is dark and semibold. It
  used to be the same weight and colour as the data, so it read as one more
  row. (A tinted, uppercase band did the same job before the kit.)
- **Cells stop forcing one line**, which is what lets a row carry a subject with
  an attribute under it.
- **Rows answer the pointer**, because they can be opened. The hover lives
  *inside* the selector — `[&_tr:hover]`, not `hover:[&_tr]`. The second reads as
  "when the tbody is hovered, paint every row", which lit the whole grid from any
  cell. Tailwind accepts both and they mean opposite things.

> **`TableCard` for a card that is only a table.** `Card` pads itself
> vertically, which is right with a header and wrong when the table *is* the
> card: the four listings said `p-0` on the content and still got a 24px band
> above and below, because that padding was never the content's. It also clips
> the corners, which the header band would otherwise square off. A component
> rather than a class string — that string was already written four times, and
> the fifth is how they drift.

### The row has a subject

A quote's row is *about* its title; the reference, the customer, the dates and
the total are attributes of it. So the title carries the row and the reference
sits under it — which frees a whole column and gives the row two lines to
breathe. Everything else reads quieter.

> **Most quotes have no client company** — six of eight on record. The customer
> cell has to read well without one, because that is the ordinary case and not
> the exception.

### Status as a soft badge, and what that cost

A solid pill at every row is noise, so a list writes the status as the kit's
soft badge (`QUOTE_STATUS_SOFT_CLASS`): the status's colour as text on a faint
wash of itself — the same badge the phone's cards and the overview carry. The
colour still has the word beside it — it *is* the word — so the condition that
lets these afford green and red still holds. (Before the kit it was bare
coloured text.)

But it needed a **second set of tokens**. `--status-*` were chosen to sit *under*
white text, which is a different problem: as text on the dark surface all five
land between 1.1 and 3.1 against a 4.5 minimum. `--status-*-text` are chosen
against the ground they sit on — 5.8 to 10.6 in dark — and are not the light set
lightened.

### How long ago

`elapsed` in `@nodo/core/relative-time` returns a **descriptor**, not a string: the
words belong to whoever is reading and the date format to the company, and a
pure function that returned text would need both handed to it and would stop
being checkable without them. `elapsedLabel` does the phrasing.

It goes relative while that helps and **absolute after a week**. "3 days ago" is
understood without thinking; "4 weeks ago" makes the reader count backwards, and
at that distance the real date says more.

### What a row menu may do

Duplicate and view as customer, and nothing else. Duplicating is the one action
that genuinely belongs in a list — "quote this like that one" is decided while
looking down it. Sending, revoking and deleting reach a real customer or destroy
something, and in a list the row you think you are on is not always the row you
are on; those keep the quote's own page, where you can see what you are acting on.

### On a phone, a table that would scroll sideways becomes cards

A grid is the right shape for a desktop and the wrong one for 375 pixels. A table
with more columns than a phone is wide does one of two things: it hides the
rest behind a sideways swipe, which nobody discovers and which a sticky first
column only half fixes, or it squeezes every column into a few characters.
**Below 640px, such a table is a list of cards** — every value stays visible, each
row is one card, and nothing needs a gesture to be found.

This is a rule for the platform, not for one screen. It is a property of the table
primitive, so a screen opts in with one prop and labels its cells:

```tsx
<Table cards>
  …
  <TableCell primary>{row.name}</TableCell>                   {/* the card's title */}
  <TableCell label={t("leads")}>{row.leads}</TableCell>       {/* "Leads ........ 12" */}
```

- **`primary` is what the row is about**, shown as the card's title with no label;
  every other cell is a `label: value` line, the label being the column's header.
  A cell with neither is a number floating on a card, so
  `table-cards.test.tsx` reads every screen that uses `<Table cards>` and fails if
  one has a body cell with neither (a spanning `colSpan` "nothing here" cell is
  exempt).
- **Opt in when the table would scroll or crush on a phone** — in practice more
  than three columns, or any column that holds something long. A table of two short
  columns is fine as a table and stays one.
- **The rules live in `globals.css`, unlayered, keyed on `table[data-cards]`.**
  Unlayered on purpose: the primitives carry utilities (the row's bottom border,
  the cell's padding and top border, the body's last-row rule) that would win on
  specificity and leave a half-built card. The header is hidden but kept, so a
  screen reader still hears each value with its column; it is positioned, which is
  why the table is too — the same "needs something to hang off" lesson as
  `sr-only`.
- **`actions` marks the row's menu** (the `⋯`): it goes in the card's top corner
  and the title leaves room for it, instead of costing a line of its own.
- **A `TableCard` loses its own border, shadow and background on a phone** when it
  wraps a `cards` table (a `:has()` rule), so the cards sit on the page and not
  inside a second card. A table in an ordinary `Card` with a header — *By person* —
  keeps its frame, and its cards sit inside it.
- **A card's border is a real border.** A shadow ring was tried and is clipped on
  both sides by the table's `overflow-x-auto` wrapper, which is exactly as wide as
  the card.

**When a row deserves more than label–value lines, it gets its own card.** The quotes
list does not use `cards`: a quote is the thing people open, so on a phone it is a
`QuoteCard` (`modules/quotes/quote-card.tsx`) beside a table that shows from 640px.
One component with `variant="balanced" | "compact"` — the variant moves things and
changes spacing, never adds or drops a datum, and a test holds every datum in both.
The choice is a presentation preference kept in the browser under the user's id
(`useStoredChoice`), compact by default. The whole card opens the quote through the
title's link stretched over it (`after:absolute after:inset-0`), with the `⋯` menu
stacked above as its own control — a real anchor, so new-tab works, and no button
inside it. Status is a soft badge built from the `--status-*-text` tokens, never the
company's colour; the brand reaches the card only as the reference's text
(`--brand-ink`) and a faint wash behind the total in balanced.

The pieces are shared (`components/ui/record-card.tsx`: the surface, the stretched
link, the footer strip, and the density choice), so the leads list is `LeadCard` on
the same base and a third screen is a thin card of its own rather than a copy. The
choice is remembered per screen and per user (`leads.cardVariant:<userId>`).

Written first for *By person* in Reports and then the quotes list. The rest of the
app's tables are to be brought over screen by screen, each with its columns'
labels, rather than all at once without being looked at on a phone.

## The kit's components

The primitives in `components/ui` take their shape from the MasterX kit:
controls 40 high with a 10 radius (a button beside a field lines up with it),
cards at 16 with the kit's wide faint shadow (`shadow-card`) and the lightest
border, menus and dialogs on `shadow-raised`, tabs as underlined words in the
company's colour (`segmented` keeps the old pill row). A filled button glows in
its own colour on hover (`shadow-primary`, mixed from `--primary`, so it is
the company's). `Badge` adds the kit's soft tones — `success`, `warning`,
`info`, `danger`, `neutral` — on tokens of their own, chosen against their
fills because the kit's own 600s fall short there.

The shell follows the kit too: a 260 sidebar with the menu in titled groups
(`navSections` in `lib/navigation.ts`, pure — a group the profile sees none of
doesn't appear, so a worker's menu isn't headed "Sales"), the chosen item a
tab rounded on its left that runs to the sidebar's edge in the panel's grey,
and the top bar sitting on the panel rather than above it. The sidebar's edge
is an inset shadow so that tab can cover it. Page titles are `text-title-2`.

## Rich text

Each section's scope is written with **Tiptap** (MIT; what they charge for is
their cloud, which we don't use). The mark set is short on purpose — bold,
italic, lists and links — because that content goes out in an email and in print,
where tables, colours and images look broken.

**The Message Board has a second profile, `full`** (`sanitizeRichText(html,
"full")`, `RichTextEditor variant="full"`, `RichText profile="full"`): headings,
tables, alignment, colour and highlight — what a team writes for itself and
reads on a screen. `style` survives only as `text-align`, and as colours from
the one palette in `@nodo/core/rich-text-palette` that both toolbars (the
web's and the app's) and the
sanitiser read, in hex and in the `rgb()` a browser writes back. Images stay
out of the HTML there too; they are attachments. The quote's profile is
unchanged and a test pins it.

> **The HTML is sanitised on the server, always.** `sanitizeRichText()` runs on
> save and again on display. Sanitising in the browser protects nothing: the
> request can be hand-crafted, and a third party ends up seeing that content.

Everything that displays it goes through the `RichText` component. The three
render sites drifted once — the portal and the email rendered the markup while
the quote panel printed it as plain text, so the team read `<p>` tags where the
customer read a formatted scope of work. One component is what stops a fourth
site being added the wrong way.

Content written before the editor existed was plain text; `plainTextToHtml()`
converted it respecting the line breaks. The editor leaves the HTML in a hidden
field, so the form stays an ordinary form and server actions receive it without
JavaScript in between.

> **The hidden field is controlled by React, and that is not a detail.** It was
> uncontrolled once, written to imperatively by the editor. React restores an
> uncontrolled input to its `defaultValue` whenever the parent re-renders, and
> the editor fires no `update` because its own content hasn't changed — so
> writing a section's scope and *then* filling in the title emptied the field
> without touching what was on screen, and the save stored nothing. It read as a
> save that dropped the text. Anything that posts a value the user cannot see
> must hold that value where React owns it.

The editor's tests cover the scaffolding — which marks are offered, the hidden
field, the field name — but **not editing itself**: ProseMirror needs
`contenteditable` and real selections, and jsdom implements them halfway. What
is pinned instead is the failure above: the field still holds its value after
the form around it is typed into.

## The PDF is its own document, not a capture of one

Two earlier versions of this got tried and dropped. `window.print()` cost
nothing and matched the screen exactly, but handed the customer the browser's
own print dialog — "Save as PDF" is a decision in there, not a download. A
headless Chromium replaced it next, screenshotting the real page server-side —
still full fidelity, but launching a browser per download took 6–30 seconds,
and a download that slow read as broken in some browsers rather than merely
patient.

`api/q/<token>/pdf` (and the team's own `api/quotes/<id>/preview/pdf`, for
"view as customer") now builds the PDF directly with `@react-pdf/renderer`,
in `src/modules/portal/pdf/`. No browser, no page to navigate to — the route
reads the same `company`/`quote` shapes the portal itself reads
(`companyDocumentSelect`/`quoteDocumentInclude`) and lays them out with React
PDF's own primitives (`View`, `Text`, `Image`). Warm, it answers in little
over a second — most of that is the logo and watermark downloading from Blob
storage, not the PDF itself.

The trade is real and deliberate: this is a **second layout**, not a
screenshot of the first, so `quote-pdf.tsx` can drift from `quote-document.tsx`
in a way Chromium's approach structurally couldn't. What keeps the two
honest is sharing everything that isn't presentation — the same data shapes,
and the same `calculateQuoteTotals` / `resolveSelectedSectionAmounts` the
portal's own `SectionSelector` calls, so a quote's total is never computed a
third way just because it's headed for paper instead of a screen.

- **The font is embedded, not named.** The 14 standard PDF fonts (Helvetica and
  its siblings) aren't embedded — a PDF that names "Helvetica" is trusting
  whichever viewer opens it to supply something close, usually Arial. Close
  isn't identical: a two-line title overlapped the field below it because
  Arial's line metrics didn't match the ones React PDF laid the page out
  against. Shipping the real font file (`src/assets/fonts/public-sans/`, the
  project's static cuts — React PDF doesn't read a variable font — registered
  once in `pdf/fonts.ts` under `FONT_FAMILY`) fixed it, and reads as the same
  face as the rest of the app. (The Geist files beside it are the landing's
  share image's.)
- **Ligatures are off** (`fontFeatureSettings: { liga: false }`). The face draws
  "fi" as one glyph, and PDFKit's text layer didn't map it back to two
  characters — "waterproofing" came back "waterproofng". Turning the feature
  off keeps every letter its own glyph; nothing looks different, it just stops
  losing one.
- **The rich text has its own renderer**, `pdf/rich-text.tsx`: React PDF has
  no HTML parser of its own, so the sanitised HTML — the same fixed tag set
  `sanitizeRichText` allows, `p`, `strong`, `ul`, `a` and the rest — is walked
  by hand with `htmlparser2` and turned into `View`/`Text`/`Link` nodes. A
  symbol typed directly into the text (a company pasted `➢` instead of using
  the list button) can still fall outside what the font covers and come out as
  the wrong glyph; an actual bullet list renders correctly either way.
- **The filename is no longer theirs to pick.** `Content-Disposition` carries
  the quote's own reference (`COT-000007.pdf`), so a customer with three
  quotes open doesn't have to rename anything to tell them apart.
- **Nothing here needs a session cookie forwarded or a host header rebuilt.**
  Both routes read their data straight from the database, through the same
  guards the pages themselves use (`resolveShare(token)`, `requireCompanyContext()`)
  — there's no page being navigated to, so none of the problems that came with
  pointing a browser at one.
- **The watermark repeats on every page, not once.** On the web it sits at one
  spot in the document's own scroll, so a long quote shows it only where that
  spot happens to fall. The PDF's `<Image fixed>` is React PDF's own
  per-page overlay — placed at the same corner on every physical page the
  document paginates into, which is closer to what a watermark is for and was
  a welcome difference rather than a bug to chase down.

## Confetti, and who it is for

Two moments are marked: a quote goes out, and the customer says yes. The code is
`src/lib/celebrate.ts`, and three rules shape it.

**Nobody is celebrated over.** `prefers-reduced-motion: reduce` means no confetti
at all, not a gentler version — for someone who gets motion sickness a smaller
swarm of moving particles is still a swarm of moving particles. This is the first
place in the project that honours that preference.

**Once, not once per visit.** A customer who accepts and reopens the link next
week sees the same "accepted" screen; a party every time would be absurd.
Anything carrying a `key` fires once per browser and never again. The key is also
what stops a double celebration when the team records an acceptance by hand: the
button marks it, so the page revalidating into `ACCEPTED` finds it already spent.

> **The customer and the team need different keys.** The portal is on the
> company's own subdomain — that is the point, so the customer sees the branding
> — which makes it *the same origin as the dashboard*, sharing one
> `localStorage`. Under a single key, a customer accepting spent the team's
> celebration before anybody on the team had seen it. `acceptedKey.customer()`
> and `acceptedKey.staff()` exist so the two can't be merged again by retyping
> a string.

**The team is never watching when the customer accepts.** They find out by email
or the bell and open the quote later, so the celebration hangs on the *state*
rather than on an action — `<Celebrate>` fires on the first render that finds the
quote accepted. The same component serves the customer, whose acceptance panel
unmounts the moment they accept, leaving no callback to hang anything on.

> **The preview does not celebrate.** `QuoteDocument` renders for both the
> customer and the team's own "view as customer", so the confetti is gated on
> `token` — a company throwing confetti at itself for its own quote is not a
> celebration.

Sending gets a short burst from **the button that was pressed** — its position
is read on click, since by the time the action resolves the bar may have
re-rendered away — and accepting gets the full one. A quote goes out
several times a week; what is celebrated identically every time stops being a
celebration. **Resending does not fire** — it mints a new link for a quote that
already went out, and the milestone was the first time.

`startVelocity` is the one number that decides how far the full celebration
climbs; everything else changes how much there is, not how far it goes. The first
version used 55 and the confetti died about halfway up the screen, which read as
two polite puffs rather than a celebration.

The colours are read from the live CSS tokens when it fires, so it is the
company's brand colour rather than a party shop's, and `--quote-accepted` — the
green that already means accepted everywhere else — leads the acceptance one.

> **Converting those tokens needs `oklchToHex`, not a canvas.** The tokens are
> `oklch(…)` and the library only parses hex. Assigning the string to a canvas
> context's `fillStyle` and reading it back looks like a free conversion and
> isn't: for a CSS Color 4 colour the browser returns *the same string*. Every
> OKLCH token therefore resolved to its fallback and the confetti came out in
> default blue — while `--quote-accepted`, which is plain hex, worked. A palette
> that is partly right is how this survived being looked at.
`canvas-confetti` is imported inside the function, so its chunk is fetched only
by someone about to see it; the built page carries no script tag for it.

## Choosing a file, and destroying one

> **Anything `sr-only` needs a positioned ancestor.** `sr-only` is
> `position: absolute` with no offsets, so it hangs off the nearest positioned
> ancestor — and with none, off the document. The 1×1 file input landed at the
> very bottom of the page and gave the quote several hundred pixels of empty
> scroll that nothing on screen explained; it took a DevTools inspection to find
> a one-pixel element. `Button` carries `relative` for the same reason: the
> `sr-only` labels that name an icon button would otherwise do the same.

**A native file input is hidden, never styled.** Browsers draw their own
"Choose File" chrome inside it, which reads as a text box with a word in it
rather than as something to press, and it cannot be restyled. A `<label>` or a
button pointed at a `sr-only` input is a real button, and the chosen filename
goes beside it where it can be read — a hidden input cannot say what it holds.

The name is cleared on the form's own `reset` event, not from the effect that
raises the toast: React resets the form once the action settles, so the event
says the same thing at the same moment without setting state from an effect.
Deferred by a microtask, because `reset` fires before the controls are cleared.

**Destroying something inside a list asks first**, through `ConfirmButton`. The
row you mean is not always the row your pointer is on, and the cost of a wrong
click is a file somebody has to find and upload again.

> **The question names the thing.** "Delete this?" tells you nothing you can
> check. "Delete Informe Ley 20.575.pdf?" lets you notice it is the wrong one
> while there is still time.

## How an action says what happened

Every screen posts a form to a server action and gets back the same shape, so
there is one way of announcing the result: **a snackbar**, through
`useActionToast`. Seven screens used to write it inline instead — including the
quote form, the most-used one — so saving a quote and saving a price list told
you in two different ways.

The hook exists because the effect was copied into a dozen components, which is
how the odd one out gets written in the first place.

Two settings on the `<Toaster>` are deliberate. It sits **top centre**, not top
right, because the right is where the action buttons live — Send, Accept, Save —
so a snackbar there covered the very control that had just been pressed. And it
lasts **six seconds** rather than sonner's four: half again as long is the
difference between reading it and catching that something flashed.

> **An action that succeeds has to say so.** Returning `{}` is how a save that
> worked looks exactly like one that didn't — that is what saving a lead and
> assigning its owner both did. `LeadActionState` carries a `message` for the
> same reason every other action state does.

> **Field errors stay inline.** "The title is too short" belongs beside the
> title, where it can be read while the field is being fixed; a snackbar that
> fades takes the message away mid-correction. The snackbar carries what became
> of the *action* — saved, or refused — which is one fact about the whole form.

The customer's portal is deliberately not converted. The `<Toaster>` does reach
it, since it is mounted in the root layout, but somebody without an account
reading their quote is a different context and deserves its own decision rather
than inheriting an internal habit.

## A `<select>` loses its selection when the form resets

React resets the form on its own **every time a server action settles**. A
`<select>` keeps its selection as DOM state rather than as an attribute React
re-renders, so the browser falls back to the first option; React sees that
nothing changed on its side and re-renders nothing, and the control is left
showing a value nobody picked.

It reads as a save that didn't work, and it isn't: saving a quote in AUD stored
AUD and left the picker reading **AED** — first currency alphabetically. The
record was right the whole time; only the control lied about it.

`NativeSelect` restores the selection on the form's `reset` event, deferred by a
microtask because that event fires *before* the controls are cleared — restoring
inside the handler is undone a moment later. Uncontrolled selects get the same
treatment and return to their `defaultValue` instead of to the first option,
which is what a reset was supposed to mean anyway.

**Under a mouse its list is drawn by us**, like the comboboxes beside it — the
system's menu can't be styled, and on a Mac it was a grey sheet from another
app. The `<select>` stays the control: it keeps the focus, the label, the
browser's own "required", the posted value and the reset. Only the opening is
taken over (its mousedown and the keys that open it), and a pick is written
back with a real `change` event, so every `onChange` reads it as a pick in the
select. The list is read off the select's own `<option>`s when it opens, so
options passed as children work too. Under a finger (`pointer: fine` false)
nothing is taken over: the phone's picker is the better one. Its tests stand
the popover in with a plain one — Radix's popper re-measures forever in jsdom
once opened after mount, starving every timer, which is why no other test
opens a popover either.

> Every `<select>` in the app now goes through it — there are none written by
> hand. That is the argument for the component, more than the shared class
> string was: a hand-rolled one looks fine and carries this bug.

The component is `"use client"`, so the two filter selects on the list pages —
plain GET forms that never reset — now hydrate where they used to be static
markup. One shared control was worth that; the alternative was two components
that look identical and behave differently.

## Client components: never functions from the server

A `"use client"` component **cannot receive a function** from a Server Component.
It appears three times in this code and always with the same symptom: the whole
page fails with `__next_error__` and, if you only search the HTML for text, you
find the hydration dictionary's strings anyway and it looks like it works.

The ways out used here:

- **Formatting** → pass the parameters (`display`, `currency`, `formatLocale`)
  and let the client build the formatter, or send the text already formatted.
- **Render props** → a React context inside the client component.

When verifying a page over HTTP, check `__next_error__` before searching for any
text.

## The settings index

Cards rather than a list, and **the reason is the line of state**. A card has
room to say what is inside it; a row does not. "No lines yet" and "3 reviews"
tell somebody where there is work without opening nine screens, which is what
the old list made them do. Without that line it would be the same list with more
air, and ten tiles in a flat grid would be worse than ten rows.

**Empty is not a fault.** The states read as an invitation — italic and quiet —
because a company that signed up this morning has most of them empty and that is
normal, not a list of things it has done wrong.

**Four groups, because these are not ten peers**: the company itself, what it
quotes with, what reaches the customer, and what connects to the outside.

**The team is one of the ten, not a peer of the menu.** It had a door of its own
in the sidebar as well, from before this screen existed — which is the one thing
the index was rebuilt to stop needing. `/settings` is now the only `/settings`
route in `NAV_ITEMS`, and a test says so; on the team screen the menu lights
Settings, which is where it lives.

> **"My notifications" sits apart, and says so.** It is the only one of the ten
> that is not the company's decision but the reader's — the only one that needs
> no permission, because it is their own email. Among company settings it read
> as one more.

**Every settings screen carries the way back**, the kit's path under its
title: Settings › the screen, with a step between for one that hangs off
another (Settings › Profiles › Sales). They are all reached from the index and
none of them has anywhere else to go, but the only way back was the sidebar's
Settings — a link to the module rather than a return to the screen you came
from. Every page inside a job does the same through `JobHeader` (Jobs › the
job › the tool › …).

`SettingsHeader` owns the title, the subtitle and the path together. That header
was written out eleven times identically, which is how the twelfth screen would
have arrived without an arrow.

`settingsOverview` gathers the counts in one round trip. They are `count()` on
indexed columns, but ten of them in sequence to open a menu would still be ten.

## Profiles and permissions

Profiles are **standard** (`OWNER`, `ADMIN`, `MANAGER`, `SALES`, `VIEWER`), but
each company has its own `Role` row, so it can reassign features without
affecting the others.

- Feature catalogue: `packages/core/src/auth/permissions.ts` (source of truth).
- Initial templates per profile: `src/lib/auth/role-templates.ts`.
- When adding a permission: add it to the catalogue, translate it in both
  languages and run `pnpm db:seed`. **That syncs the catalogue only** —
  `syncPermissions` upserts `Permission` rows, it doesn't touch any existing
  company's `RolePermission` grants. Templates are applied exactly once, when
  `createCompanyWithOwner` runs; a permission added to a template afterwards
  reaches only companies created from then on. A permission meant to change
  what an existing profile can do everywhere (not just for new companies)
  needs a one-off backfill granting it to every existing `Role` that should
  have it, same shape as `createCompanyWithOwner`'s own grant.
- Standard profiles **don't store their name** in the database: it is null and
  translated from `key`. The field is only filled in if a company renames a
  profile.

To protect an action: `await requirePermission("quotes.send")`.

### Renaming and making profiles

A company can **rename** any profile, `OWNER` included (`Role.name`; empty goes
back to the translated standard name), and **make its own** at
`/settings/profiles`. A profile of its own has `key = null`, `isSystem = false`
and always a name — there is nothing to translate it from, so emptying the name
is refused. Postgres treats nulls as distinct in a unique index, so
`@@unique([companyId, key])` still allows one standard profile per key and any
number of custom ones, with no hand-written index.

- **The enum stays the nine standard profiles.** Anything that walks
  `RoleKey` — the templates, provisioning, the permissions tests — keeps meaning
  "the standard ones". A custom profile is invisible to them on purpose.
- **People and invitations point at a profile by id**, never by key: the invite
  form, "change profile", and the rules all take a `roleId`. The key is read
  back from the row only so `refuseMemberChange` can still tell whether somebody
  is an owner.
- **A new profile starts as a copy** of another's features (a snapshot, not a
  link) or from nothing, and the person lands on its feature grid. Names must be
  unique **as they appear on screen** (`isRoleNameTaken`): a custom
  "Administrator" can't sit beside the translated standard one.
- **Any profile can be deleted but `OWNER`**, and only once nobody holds it:
  members (suspended included) and pending invitations both refuse. Answered or
  revoked invitations are history and go with it. The owner profile is refused on
  the server, not just hidden — it is what undoes a mistake on this screen and
  what the "last owner" rules lean on. Nothing else reads a profile's `key`, so a
  company that doesn't want `Viewer` can drop it. `provision-job-roles.ts` would
  put a deleted standard profile back, but it only runs by hand.
- **The name is free text, not translated**: a user working in Spanish and one in
  English read the same words.

### A permission that hides a datum, not an action

Every permission above gives or takes something somebody can *do*. `quotes.read.amounts`
is different: without it, a quote a profile can otherwise open still shows —
title, status, customer, dates — but its priced figures don't. `HiddenAmount`
stands in wherever one would sit, so the cell reads as a deliberate choice
rather than as data that went missing.

It's enforced by simply not rendering the figure from a server component,
which is what makes it a real boundary and not a cosmetic one: the number
never reaches the browser to begin with, so there's nothing on the client a
curious person could inspect their way past. The edit form is untouched —
typing a price *is* seeing it, so the permission has nothing left to hide
there, and a company that wants a profile to neither see nor set prices
already has `quotes.update` for that.

Every standard profile is granted it by default, same as the feature already
implicitly was before this existed: hiding amounts is something a company
opts into for a specific profile, not something new profiles start without.

### Who may change whom

Permissions say what a profile can do; two more rules in `src/modules/team/rules.ts`
stop people locking themselves out, and both are enforced on the server rather
than only hidden in the screen.

- **Nobody edits their own membership.** An owner who demotes themselves by
  mistake loses the very screen they would undo it from. Leaving a company is a
  deliberate act and belongs elsewhere.
- **The last active owner stays one.** Suspending, removing or demoting them
  would leave a company nobody can administer, and no screen can recover from
  that.
- **The `OWNER` profile can't be trimmed**, for the same reason: it is what can
  undo a mistake made on the permission grid.

The grid submits the **whole** set of ticked features and the save replaces them
outright. A partial update would let what is stored drift from what was on
screen the moment two people edited the same profile.

### Invitations

`/join/<token>` on the company's subdomain, outside the authenticated area: the
person has no membership yet, so the token is the only thing vouching for them —
the same shape as the customer's quote link, and **only the hash is stored** for
the same reason. Re-inviting mints a new token and kills the previous link.

Accepting happens on a POST, never on the GET: a link that joined a company just
by being fetched would be accepted by the first mail scanner that previewed it.
The signed-in address has to match the invited one, or a forwarded email would
let whoever opened it walk in.

## Who gets in: sign-up, approval and demos

Anybody can sign a company up, so **signing up grants nothing**: the company is
created with `isActive: false` and a platform admin switches it on from `/admin`.
The register form says so instead of redirecting to a login that would lead
nowhere, and the admins are emailed (`PLATFORM_ADMIN_EMAILS`) that one is waiting.
A company that is off answers exactly like one that doesn't exist, on purpose, so
the 404 can't be used to find out which names are registered — which is also why
that page says "isn't open yet" and never names the company.

**`isActive` stays the one switch.** Login, session, magic link, ingest keys and
the sweep already stop at it, so nothing new had to learn about demos. The fields
beside it only say *why* it is on or off, and `companyStatus` (pure, in
`platform/status.ts`) turns them into the five words /admin shows:

| Status | How it reads |
|---|---|
| Pending | off, `approvedAt` null — signed up, never switched on |
| Active | on, not a demo |
| Demo | on, `isDemo`, with its days left |
| Demo ended | off, `demoEndedAt` set — the sweep ran it out |
| Suspended | off, `approvedAt` set — somebody turned it off |

`approvedAt` is the first switch-on only; later reactivations keep it. The
migration backfilled it with `createdAt` for every company that was already on,
so none of them reads as pending.

**A demo's clock starts when the admin switches the company on**, not at sign-up:
the wait for approval isn't the company's to spend. `demoEndsAt` is stored rather
than worked out, so the sweep asks for what has run out in one comparison;
changing the days rewrites it from `demoStartedAt`. Activating a demo that ran out
starts a fresh one, which is what "extend" means, and the dialog offers the
previous days back. Making the company a customer clears all of it.

**The nightly sweep ends demos** (`endExpiredDemos`) and does it **first**, so a
company that ends tonight is already off when the sweep reads who to chase.
It is idempotent through its own filter — the update only matches a demo that is
on and not yet ended — so a retry costs nothing and two runs can't both claim a
company, which is what keeps the email to one. Resolution is the sweep's: a demo
can run up to a day past its end, the price of needing no scheduler of its own.
`status.test.ts` reads the sweep's source for both facts, because forgetting
either leaves every demo running forever with nothing failing.

**The owners are told twice, as Nodo and not as their company**
(`platform/owner-notices.ts`): three days before the end and when it ends. These
are not company emails, so they have **no template and no screen to edit one** —
the wording is in `messages` (`platform.ownerDemo`), changed in code like any other
text, and each active owner gets it in their own language. They are not a
preference either (`NotificationPreference` doesn't cover them): they are about
the owner's access.

They invite the owner to **get in touch and take the platform up**, not to ask for
more time. When there are plans and online payment, this is the email whose action
becomes "choose a plan".

- **The warning is once per demo** (`demoWarnedAt`), claimed in the same single
  update that makes a retry safe, and cleared whenever the demo's days change so
  an extended demo is warned again before its new end. It is not sent for a demo no
  longer than the window itself: the night after it starts, "ends in two days"
  would tell nobody anything.
- **The address they are invited to write to is `PLATFORM_CONTACT_EMAIL`, never one
  of `PLATFORM_ADMIN_EMAILS`.** The admin addresses are the accounts that get into
  `/admin`, and a Reply-To on every owner's email would put one of them in front of
  every company. `contact.test.ts` checks the code never reads the allowlist. With
  it unset the email carries no Reply-To and the button points at the public site,
  rather than at a mailto that leads nowhere.

### The sweep and quotes brought in from another tool

A company that migrated keeps thousands of old quotes, some still `SENT`, that are
still worked in the tool they came from. The sweep must never touch them: not
chase their customers, not close them as `EXPIRED` (which also moves a lead along
on a history this platform never recorded), not warn the team about them.

The line is `Company.quoteNumberStart`: the importer numbers what it brings in
from 1 and the start is set above the last, so **a quote made here is numbered at
or above it** (`isNativeQuote` / `nativeQuoteWhere`, in `quotes/native.ts`). A
company that never migrated leaves it at 1 and the rule changes nothing for it.
`native.test.ts` reads the three sweeps' source and fails if a query on quotes
doesn't go through it — a fourth pass added later is exactly how it would be
forgotten.

Two things to know. Something made here *before* the start was set is numbered
below it and is treated as brought in; for PlasterPro those were two drafts.
And `scripts/count-cron-candidates.ts` is a read-only way to see, per company,
what the sweep would do tonight before switching it on.

## Commands

> Migrations are created with `prisma migrate diff --from-config-datasource
> --to-schema prisma/schema.prisma --script` and applied with `migrate deploy`:
> `migrate dev` needs an interactive terminal that isn't always there.

```bash
pnpm dev -p 3100        # development
pnpm test               # unit tests
pnpm typecheck          # tsc --noEmit
pnpm lint
pnpm db:migrate         # create/apply a migration
pnpm db:seed            # permissions + demo company
pnpm db:studio
```

Locally, come in through `http://acme.localhost:3100` (the subdomain works with
nothing to configure). Demo user: `demo@nodo-crm.test` / `demo1234`.

## Domains and email

| Environment | Root domain | Company |
|---|---|---|
| Local | `localhost:3100` | `acme.localhost:3100` |
| Production | `crm.nodo.co.nz` | `acme.crm.nodo.co.nz` |

The DNS for `nodo.co.nz` is at 1stdomains.net.nz. Two records are needed:
`CNAME crm → b29c698a597c6c9f.vercel-dns-017.com.` and `A *.crm → 76.76.21.21`.

Email goes out through Resend from `hello@nodo.co.nz` (verified domain), with
each company's name as the visible sender: "Acme Ltd
\<hello@nodo.co.nz\>". That name is written by the customer at registration,
so it passes through `formatAddress()` before entering the header — without that,
a comma splits it into two addresses and an `<other@domain>` injects a foreign
sender.

Resend's free plan allows 3,000 emails a month and **100 a day**.

## Structure

Inside `apps/web`:

```
src/
  app/
    page.tsx                  public site (root domain)
    register/                 company + owner user sign-up
    sign-in/                  entry point from the root domain
    api/
      v1/leads/               public lead ingestion API
      q/[token]/ping/         portal heartbeat
      quotes/[id]/live/       "viewing now" + the thread, for the team's panel
    s/[slug]/                 a company's subdomain
      layout.tsx              applies logo and colours
      login/  no-access/
      q/[token]/              the quote as the end customer sees it
      (app)/                  everything authenticated
        page.tsx              overview
        leads/  quotes/  reports/
        settings/             company, api, documents, notifications, reviews
  lib/
    auth/                     permissions, profiles, session
    db/                       Prisma client and isolation
    tenant/                   host resolution, company sign-up
    theme/                    brand colour → OKLCH tokens
    email/                    sending and RFC 5322 addresses
  modules/
    leads/                    schemas, service, actions, UI
    quotes/
    documents/                terms PDF, on Vercel Blob
    ingest/                   public lead API: keys, origins, limits
    portal/                   the quote as the end customer sees it
    notifications/            the four email notices
    reports/                  periods, series and charts
    settings/  team/
  i18n/                       language configuration and cookie
(the messages are in packages/messages)
```

Every module follows the same pattern: `schemas.ts` (validation), `service.ts`
(data, takes `ctx`), `actions.ts` (server actions with `requirePermission`), and
its components.
