# FN Squad V2 — Official Website

> **Sole official FN Squad website.** All four leaders agreed to use V2 as the current authoritative website, confirmed on 17 November 2026.
>
> **Official website:** https://fnsquadofficial.github.io/v2/
>
> The previous `fnsquadofficial/fnsquadofficial.github.io` website is superseded. The original-era `faizzzlol/freakyniggas` website is a historical archive. Future website development belongs in this repository.

This repository builds the project site at [fnsquadofficial.github.io/v2/](https://fnsquadofficial.github.io/v2/).

## How the repository is organised

| Path | What it holds | Edit it? |
| --- | --- | --- |
| `build.py` | Page templates (Home, FreakyNews, FN SMP, Community, About, Guide, Install, Help, Contact and the policies) and the build script | Yes |
| `content/reference.json` | Official links, FreakyNews stories, homepage Squad updates (the three newest show) and the seasonal homepage card | Yes |
| `static/` | Hand-written files copied as they are: `styles.css`, `app.js`, `theme.js`, `stats.js`, images and fonts in `assets/`, and one folder per FN Wrapped edition in `wrapped/` | Yes |
| `docs/` | The public transparency statement, published at `/v2/docs/` | Yes |
| `SECURITY.md` | How to report a security problem privately | Yes |
| `scripts/check_site.py` | Checks run on the build before every deploy and pull request | Yes |
| `scripts/make_fonts.py` | Makes the small font files. Only needed when a font changes | Yes |
| `scripts/make_news_cards.cjs` | Makes the FreakyNews link preview pictures. Only needed when a topic is added | Yes |
| `dist/` | The built site. Recreated from scratch on every build and not committed | No |

FN Grand Prix (`static/fngp/`) is a 2D race game in plain canvas and JavaScript, with no libraries. `track.js` and `scenery.js` are generated map data. `RECORDS` and `SRC` in `game.js` hold the real lap records and their sources; `CAR` in `physics.js` holds the car. `sounds.mp3` and `music.mp3` are cut from real recordings; two need the credit shown in the game (CC BY 4.0), so keep the "The sound" list. Like FN Wrapped it is kept out of search engines and has its own Content-Security-Policy. Settings, usernames and best laps are saved in the browser. The shared leaderboard (`board.js`) uses Google Firebase (project `fn-squad`, Firestore and anonymous sign-in). The project ID and web API key in `BOARD_CONFIG` are public by design, and emptying them turns the shared leaderboard off. `docs/fngp-leaderboard.rules` holds the access rules: change them there and publish them in the Firebase console. The privacy notice shows its leaderboard section only while the config is filled in. `names.js` refuses rude names, phone or ID numbers and staff-like names, and hides rude ones from other players. `malay.js` holds every line in Malay, keyed by the English, so add both when you change any wording. Laps at a slower game speed are practice and aren’t saved. To remove a player, delete their rows in `fngp_players` and `fngp_names` in the Firebase console. `/sepang/` was its first address and forwards here (`MOVED_PAGES` in `build.py`). The Malaysian flag (`FLAG` in `scene.js`) follows the government flag guide: keep it whole, in proportion and clear of text, cars and logos.

Each FN Wrapped edition (`static/wrapped/2026/index.html`) is a self-contained page. It uses the site's shared fonts and logos from `static/assets/`, is kept out of search engines on purpose (it names members next to their chat stats), and is not in the sitemap.

## FN Wrapped editions

| Address | What it opens |
| --- | --- |
| [/v2/wrapped/2026/](https://fnsquadofficial.github.io/v2/wrapped/2026/) | The 2025–2026 edition, for good |
| [/v2/wrapped/](https://fnsquadofficial.github.io/v2/wrapped/) | The latest edition. The address bar changes to that edition's own link |

The Share button, the summary card and visitor stats all use the edition's own link. Corrections, name removals and data refreshes for an edition are made in its own file.

To start the 2027 edition:

1. Copy `static/wrapped/2026/` to `static/wrapped/2027/` and leave the 2026 folder alone.
2. In the copy, change `/wrapped/2026` to `/wrapped/2027` (canonical and `og:url` tags, summary card), then the titles, dates, image file name, stats and songs.
3. Add `"2027"` to the end of `WRAPPED_EDITIONS` in `build.py`. When that reaches `main`, `/wrapped/` opens 2027 and 2026 stays where it is.

The build stops if an edition is missing, has the wrong canonical link, or uses a shared font, logo or script that no longer exists.

## FreakyNews

Add a story to `stories` in `content/reference.json` and update `updated`. The build then makes everything from that one entry:

- **The feed** (`/freakynews/`), newest first. `app.js` shows 12 stories at a time; without JavaScript they are all listed. Older links to a story inside the feed (`/freakynews/#story-id`) still work.
- **The story's own page** (`/freakynews/story-id/`, `story_page()` in `build.py`), with its source, what its label means, a WhatsApp share button and related stories. The address comes from `id`, so don't change an `id` after publishing, and don't delete old stories, or shared links break.
- **The homepage block** with the five newest stories, the sitemap, and the RSS feed (`/freakynews/feed.xml`, the 20 newest).

Link previews use one picture per topic, `static/assets/og-news-TOPIC.png`, picked by the story's first topic. To add a topic, add it to `TOPICS` in `build.py` and to `scripts/make_news_cards.cjs`, then run that script.

## Homepage hero

The hero shows three special edition logos as a stack of cards. To feature a new edition, change `HERO_EDITIONS` in `build.py` (the last one sits in front). Each needs its `-480.webp` and `-640.webp` copies in `static/assets/updates/`.

## Logos

Every FN logo is the same two letters: Inter Bold, `#d9d9d9` on `#000000`. A sub-brand adds one short word under them in the same font and colour, and changes nothing else (no other background or accent colour). `fn-smp-logo-*.webp`, `og-fn-smp.png` and `logo-*` in `static/assets/` follow this. `SPACE_LOGOS` in `build.py` picks the logo shown beside each Discord, WhatsApp group and channel link. The special edition artwork in `static/assets/updates/` is the only exception.

## Seasonal homepage card

`homeCard` in `content/reference.json` is a card under the homepage hero that shows and hides itself. It appears at midnight on `from` and disappears after `until` ends, both in Malaysian time, so it can be merged early. The three numbers are read from the FN Wrapped edition named in `wrappedYear`, so refreshing Wrapped refreshes the card. To see it before its date, set `from` to today in your local copy and rebuild. To remove it, delete `homeCard`.

## FN Wrapped launch

`gameLaunch` in `content/reference.json` is when FN Grand Prix is released (Malaysian time). Until then `theme.js` hides its homepage card, Squad update, footer link and guide, about and site map lines, and search leaves it out. An older update fills the gap. The privacy, legal and standards pages keep it, because they describe data the game already stores. It needs no deploy, and `/fngp/` stays open the whole time. To move it, change the time; after it has passed, the key can be deleted.

`wrappedLaunch` in `content/reference.json` holds the launch time (`at`, Malaysian time) and the teaser link. It needs no deploy at launch time, because each visitor's browser switches the homepage over by itself:

| When | Homepage |
| --- | --- |
| Before the launch | A launch card with a countdown and the teaser. A Squad update shows its `beforeLaunch` version |
| Seasonal card is up, but before the launch | The seasonal card, with the launch time and teaser in place of the numbers and the FN Wrapped button |
| After the launch | The seasonal card with its numbers, and the Squad update itself |

**The lock:** until the launch, `/wrapped/` and the latest edition's own link forward to `/launch/`, a countdown page that opens FN Wrapped when the time comes (`hold_until_launch()` and `launch_page()` in `build.py`). Older editions stay open. It goes by the visitor's own clock, and the results are still in the page's source and in this public repository, so it stops peeking, not digging. To see FN Wrapped before the launch, build locally with `at` set to a past time.

**The video button:** `teaserUrl` is the first video. `nextVideo` replaces it on the homepage and `/launch/` from its own `from` time, set five minutes after YouTube makes the video public so nobody lands on a private video.

**Link previews:** WhatsApp and other apps read a page's description without running the lock, so keep totals and names out of the descriptions in the edition's `<head>`.

To move the launch, change `at`, then the dates in the card and update text. Once people have stopped using `/launch/`, delete `wrappedLaunch`, `beforeLaunch` and the teaser picture. That removes the lock and the launch page too.

## Guide and install pages

- `/guide/` (`guide()` in `build.py`) explains which group is for what, how the website works and how to use FN Wrapped. Update it when a group, page or Wrapped control changes.
- `/install/` (`install()`) has the steps for adding the site to an iPhone, Android phone, Windows PC or Mac. `app.js` shows the visitor's own device first, and shows an **Install FN Squad** button where the browser offers one (Chrome, Edge, Samsung). Without JavaScript every device is listed. To link to one device, use `/install/#iphone`, `#android`, `#windows` or `#mac`.
- **Steps last checked 30 December 2026** against Google, Microsoft, Mozilla and Apple (Mac) help pages. The iPhone and Samsung steps come from other people's write-ups, so try them on a real phone. Recheck them each September, when new iOS versions move Safari's buttons, and change the Malay version too.
- The small button pictures are `static/assets/ui-*.svg`.
- `static/site.webmanifest` sets the installed name, icon and long-press shortcuts. Keep its `id` as `/v2/`: with `./` it matched the archived root site, so browsers could treat the two as one app.

## Standards, search and Malay

- `/standards/` (`standards()` in `build.py`) lists the rules and standards the site is checked against, Malaysian ones first. Only describe checks and guides. The handbook (Part 11) rules out claiming certification, compliance or approval. Recheck the rules, links and helplines each year and then change `STANDARDS_CHECKED`. Malaysian rules have their own date, `MALAYSIA_CHECKED`, because they change more often. When one of the plans under "What Malaysia is working on" becomes final, move it to the Malaysian list, in both languages.
- **Malaysian helplines** (999, 997, 15555, 15999, Befrienders) are in `community()` and `help_page()`, in both languages. Change every copy together.
- **Malay:** each main page has a Malay part with `id="bm"`. `layout()` then adds the "Baca dalam Bahasa Melayu" link at the top by itself. `check_site.py` fails if a page in the sitemap, other than a FreakyNews story, has none.
- **Search and site map** (`/sitemap/`): both are made from the pages at build time, so new pages and sections appear by themselves. The search data is `search.json`, downloaded when someone starts typing. The homepage is left out of it, because its hidden launch card holds FN Wrapped numbers.
- **`security.txt`** must sit at the root of the domain, so it lives in `fnsquadofficial/fnsquadofficial.github.io` under `.well-known/`. It has an expiry date and needs renewing every December.

## Design system

Since 21 December 2026 the whole site shares FN Wrapped's look, so moving between the site and Wrapped feels like one product:

- **Colours:** lime `#d8f478`, periwinkle `#c2c5ff` and mist `#e0e7ee` blocks with near-black `#151613` ink. Every page opens with a colour block (`intro()` in `build.py`, tone set in `TONES`), and the last word of its headline sits in a black highlight bar (`headline()`).
- **Story order:** pages in the main menu are numbered in menu order (`STORY`) and show a progress bar like Wrapped's slides. Sections on a page are numbered automatically by CSS.
- **Tokens:** colours, type sizes, a 4px spacing grid and radii are CSS variables at the top of `static/styles.css`. Change them there, not in components.
- **Cards:** flat surfaces with a 4px colour edge; no shadows or glass.
- **Dates and times:** FN Squad is based in Malaysia, so people read `29 December 2026` (`29 Dec 2026` where space is tight, `29 Disember 2026` in Malay) and `10:00 PM`, always in Malaysian time (UTC+8). Convert times from other countries before you publish them. Date fields in `content/reference.json` and `datetime` attributes stay `YYYY-MM-DD`, because the build and browsers read those: `show_date()` and `time_tag()` in `build.py` turn them into the Malaysian form. `scripts/check_site.py` fails if a page shows `2026-12-29` or `22:00`.
- **Language:** pages are tagged `en-MY` / `ms-MY`.
- **Accessibility and print:** colour pairs meet WCAG 2.2 AA contrast, text on the main pages also meets AAA (7:1), focus rings change colour on blocks and the dark header, and pages print cleanly on A4.
- **Wording:** describe formats only. Never say the site is ISO certified or compliant (handbook Part 11).

## FN Wrapped stories

Since 29 December 2026 the 2026 edition is one full-screen story per slide: an opening line, the reveal, then the buttons. It waits for the visitor and only moves by itself if they turn on Auto-play in the story list (the back arrow). Everything below lives in `static/wrapped/2026/index.html`.

- **A slide** is `<section class="slide">` with `data-tease` (opening lines, split by `|`), `data-art` (background: `flow`, `blocks`, `track`, `bars`, `vortex`, `ping`, `arcs`, `warp`, `burst` or `edge`), `data-hue` (`lime`, `peri`, `mist` or `coral`), `data-build` (milliseconds before the buttons appear) and `data-song`.
- **More** opens the slide's `<template data-t="Title">` in a drawer. Slides without one have no More button.
- **The background** is drawn by one WebGL shader and stays dark behind the text. Without WebGL the page is plain dark, and with reduced motion it is a still picture.
- **Big numbers** use Anybody (`static/assets/anybody.woff2`, licence beside it), cut to the characters the page needs. To add characters, change `scripts/make_fonts.py` and run it with the Anybody source font.
- **Fit:** each slide is scaled down until it fits the screen, so check a small phone and a phone on its side after adding text.
- **Months per person** in the drawers come from the `MONTHS` list. Refresh it together with `APPS`, and leave out anyone who asked to be removed.
- **The homepage card** reads `APPS`, `YEARS` and `SUM` from this page, so keep their names and format.

### Your own Wrapped

After the finale, visitors can type a name and get eight more screens: the search, their total, loudest month, power hour, signature words, sidekick, lore and a character card to save. The empty slides carry `data-mine`, and `fillMine()` fills them once someone is found.

- **The data** is the `MINE` and `ALIAS` lines between the `mine:start` and `mine:end` markers. A script outside this repository makes them from the chat exports, so refresh them together with `APPS` and `MONTHS`. Never edit them by hand, except to remove someone.
- **Who is in it:** members already named on the page, plus members who agreed. To remove someone, delete their entry from `MINE`, `ALIAS`, `LORE` and `OWN`, and from `APPS`, `MONTHS`, other people's `replies` and `LORE`, and the squad lore slide.
- **Lore** (`LORE`, and the slide “All apps: The lore”) is written by hand from FreakyHomie and the other squad groups. Never use private groups or one-to-one chats, and keep out anything about someone's health, family, religion or relationships.
- **The search** (`findName()`) reads names the way people type them: capitals, accents, extra letters, digits for letters, sound-alike spellings (Asyraf, Ashraf), one or two typos, and usernames. A strong match opens at once, a weaker one is offered as a guess. Usernames and nicknames are stored as hashes, so this repository doesn't list who is behind which account. That is tidiness, not security.
- **Too little data:** below 50 messages for the hour, 50 text messages for the words or 20 replies for the sidekick, the slide gives the reason instead of a number.

## Keeping it light

A first visit to most pages downloads about 40 KB. The homepage adds about 35 KB for the hero pictures, and loads the rest as you scroll. To keep it that way:

- **Fonts:** Manrope and Space Grotesk are cut to the weights and characters the design uses. Accents and rare symbols sit in the `-ext` files, which browsers fetch only when a page needs them. Manrope covers weights 500 to 800 and Space Grotesk is 700 only; to change that, run `scripts/make_fonts.py`.
- **Icons:** the build joins `static/assets/*.svg` into one `icons.svg`. A new icon must be `<svg xmlns viewBox fill>` with plain shapes inside.
- **Squad update pictures:** save an 800 × 500 WebP, plus optional `NAME-480.webp` and `NAME-640.webp` copies. The build offers phones the smaller ones automatically.
- **CSS and JavaScript:** comments and spare whitespace are removed from `dist/` by the build, so comment freely in `static/`.
- **FN Wrapped:** animate only `transform` and `opacity`, set changing CSS variables on the element that uses them (never on `<html>`), and stop timers when nothing is playing.

## Build and preview locally

Needs Python 3.10 or newer and nothing else.

```sh
python3 build.py --serve
```

Open [localhost:8000/v2/](http://localhost:8000/v2/). The preview uses the same `/v2/` path and 404 page as the hosted site. `python3 build.py` on its own builds `dist/` without serving it.

The build stops with a clear message if `content/reference.json` has a problem, such as a story without a source link or a `label` (Confirmed, Reported, Rumour or Opinion), a duplicate story ID or a Squad update image that doesn't exist.

To correct a published story, fix its text in `content/reference.json` and add `"corrections": [{"date": "YYYY-MM-DD", "note": "What was wrong and what it says now."}]` to it. The story then shows a dated correction note. Keep the note when you edit the story again.

## Checks

Every pull request runs **Check the site** in GitHub Actions. To run the same checks locally after building:

```sh
python3 scripts/check_secrets.py
python3 scripts/check_site.py
node --check dist/app.js
node --check dist/theme.js
node --check dist/stats.js
python3 scripts/check_wrapped_js.py
```

The checks cover missing local files and `#section` links, duplicate IDs, images without alt text or a set size, URLs outside `/v2/`, new-tab links without `rel="noopener"`, page titles, descriptions and canonical URLs, structured data, and whether the sitemap matches the indexable pages. `check_secrets.py` fails if a webhook, token or private key appears anywhere in the repository, and `check_wrapped_js.py` syntax-checks the inline script in every FN Wrapped edition. The deploy runs the same checks. `codeql.yml` also scans the code for security problems on every pull request and once a week. Workflows name each GitHub Action by its full commit, with the version in a comment, so a changed tag can't swap the code. Dependabot (`.github/dependabot.yml`) proposes updates monthly and changes both.

## Deploy

Deploys are automatic. Every push to `main` (including every merged pull request) runs `.github/workflows/pages.yml`, which builds the site, runs the checks and publishes `dist/`. If a check fails, nothing is published and the live site stays on the previous version. To redeploy without a new commit, open **Actions → Deploy to GitHub Pages → Run workflow** and pick `main`. The repository's **Settings → Pages → Source** must be set to **GitHub Actions**.

## Visitor stats

`static/stats.js` sends anonymous, cookie-free counts from every page and FN Wrapped to [Umami Cloud](https://cloud.umami.is/). The dashboard is private to the Umami account that owns the site. Keep Umami's **Share URL** off, or anyone with that link can see it.

- **Setup:** `statsWebsiteId` in `content/reference.json` is the Website ID from Umami. It is visible in the page source and is not a secret. The build stops without it, because the privacy notice says visits are counted.
- **Events:** `link-out`, `news-topic`, `news-search` (never the words), `question-open`, `theme`, `copy-address`, `leave` (time and reading depth), and in FN Wrapped `wrapped-start`, `wrapped-slide`, `wrapped-more`, `wrapped-finish`, `wrapped-song`, `wrapped-player`, `wrapped-save-card`, `wrapped-share`, `wrapped-own` (whether the name search found someone, never the name) and `wrapped-replay`.
- **Never counted:** the safety, reporting and support sections, links to helplines, local previews, and visitors who opted out or whose browser sends Global Privacy Control or Do Not Track.
- **Adding an event:** call `send()` in `stats.js`, or `stat()` in FN Wrapped, and add it to the privacy notice in both languages and to this list. Never send names, typed text or anything about reports.
- **Not counting yourself:** press "Don't count my visits" on the privacy page, once per browser.

## Security and privacy notes

- GitHub Pages can't send custom security headers, so each generated page carries a strict Content-Security-Policy in a `<meta>` tag. It blocks everything that isn't listed. The pages load nothing from other sites and connect only to `gateway.umami.is` for visit counts. Keep it that way, or update `CSP` in `build.py` when adding an embed or a new kind of file.
- FN Wrapped has its own Content-Security-Policy in each edition's `index.html`. It allows scripts only from the page and `itunes.apple.com` (the song search), and images, audio and connections only from Apple's preview hosts (`*.apple.com`, `*.mzstatic.com`). If song lookups move to another host, update that policy. In `static/` the policy says `'unsafe-inline'` for scripts; the build replaces that with a hash of each script, so only the page's own scripts can run. Don't use `onclick=""` attributes there, because the hashes block them.
- Each FN Wrapped slide has its own song: the slide's `data-song` matches an `id` in the `T` list in the edition's `index.html`. To swap a song, edit its line there. In your own Wrapped, the songs belong to the person: `OWN` gives each of them seven (a song in `T` and why it’s theirs), and nobody shares one. Songs only used there have `own:1`. They stay out of the soundtrack list, and Apple is asked for all of them at once from the name search on. Recheck the reasons when the data is refreshed.
- FN Wrapped has one chapter per app (WhatsApp, Instagram, TikTok, then Discord), then a chapter that combines them. Combined totals, talkers and yearly counts are added up from the `APPS` list in the page's script. To add an app, add its entry there and its slides above the combined chapter, then recheck the hand-written headlines and `SUM`.
- FN Wrapped requests song previews from Apple only after a visitor starts it with sound, turns sound on or picks a song. The privacy notice (`privacy()` in `build.py`) describes this and how members can ask to be removed. Update both together.

The domain-root `robots.txt` is managed in `fnsquadofficial/fnsquadofficial.github.io` and advertises the V2 sitemap. The copy under `/v2/robots.txt` is informational; crawlers use the host-root file.
