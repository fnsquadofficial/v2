"""Build the FN Squad V2 site into dist/ using only the Python standard library.

Pages are rendered from the templates below and content/reference.json. Hand-written files
(CSS, JavaScript, images, fonts and the FN Wrapped editions) live in static/ and are copied as is.
dist/ is generated output: it is rebuilt from scratch on every run and is not committed.

    python3 build.py            # build dist/ for https://fnsquadofficial.github.io/v2/
    python3 build.py --serve    # build, then preview at http://localhost:8000/v2/
"""
import argparse
import html
import json
import re
import shutil
from base64 import b64encode
from datetime import date, datetime, timedelta
from hashlib import sha256
from email.utils import format_datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, urlsplit

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
STATIC = ROOT / "static"
BUILD_MARKER = ".fn-squad-build"
DATA = json.loads((ROOT / "content/reference.json").read_text(encoding="utf-8"))
CONFIG = DATA["links"]
EMAIL = "fnsquadofficial@gmail.com"
DISCORD = CONFIG["discordInviteUrl"]
HOME = "/"
PAGES_BASE_PATH = "/v2"
PAGES_URL = f"https://fnsquadofficial.github.io{PAGES_BASE_PATH}"
SITE_NAME = "FN Squad"
TAGLINE = "Independent creator and gaming community in Malaysia."
# Pages are static and load nothing from other sites, so they can use a strict policy.
# GitHub Pages cannot send custom headers; a <meta> policy covers everything except frame-ancestors.
STATS_ID = DATA.get("statsWebsiteId", "")
# Everything is blocked unless it is listed here. A new kind of file (video, say) needs its own entry.
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; manifest-src 'self'; "
       "connect-src 'self' https://gateway.umami.is; base-uri 'self'; form-action 'none'; upgrade-insecure-requests")
MOVED_SCRIPT = 'const target = document.getElementById("destination"); window.location.replace(target.href + window.location.search + window.location.hash);'
# Old folder: (current page, its title). Keep these so links people already shared still work.
MOVED_PAGES = {"sepang": ("/fngp/", "FN Grand Prix")}
# FN Wrapped editions, oldest first. Each lives in static/wrapped/YEAR/ and keeps that address for good.
# /wrapped/ always opens the last one, so a new edition goes live when its year is added here.
WRAPPED_EDITIONS = ("2026",)
FONTS = ("manrope.woff2", "space-grotesk.woff2")
ROOT_LINK = re.compile(r'(\b(?:href|src)=")(/(?!/)[^"]*)')
ROOT_SRCSET = re.compile(r'\bsrcset="[^"]*"')
NAV = {"Home": HOME, "FreakyNews": "/freakynews/", "FN SMP": "/fn-smp/", "Community": "/community/", "Wrapped": "/wrapped/", "About": "/about/"}
SUPPORT = {"How to use FN Squad": "/guide/", "Install the web app": "/install/", "Help centre": "/help/", "Contact": "/contact/", "Policies": "/legal/", "Privacy": "/privacy/"}
SITE_INFO = {"Terms of use": "/terms/", "Editorial standards": "/editorial/", "Standards we follow": "/standards/", "Accessibility": "/legal/#accessibility", "Search and site map": "/sitemap/"}
GROUP_NOTE = "Other group members can see your phone number."
GITHUB_PRIVACY = "https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages"
MY_PRIVACY = "https://www.pdp.gov.my/en/akta709/"
MY_SCOPE = "https://www.pdp.gov.my/en/akta/application-and-non-application-of-the-act/"
MY_COMPLAINT = "https://www.pdp.gov.my/en/public/"
MCMC_COMPLAINTS = "https://aduan.mcmc.gov.my/"
GAME_ACCESS = "https://gameaccessibilityguidelines.com/full-list/"
ISO_SECURITY = "https://www.iso.org/standard/27001"
ISO_PRIVACY = "https://www.iso.org/standard/27701"
BEFRIENDERS = "https://www.befrienders.org.my/"
TALIAN_KASIH = "https://www.malaysia.gov.my/en/topics/talian-kasih-15999"
W3C = "https://www.w3.org/TR/WCAG22/"
# Malaysian rules, helplines and references (checked 31 December 2026). Recheck them yearly, with standards().
NSRC = "https://www.malaysia.gov.my/en/topics/nsrc-997-hotline"
AGE_CHECKS = "https://www.bernama.com/en/general/news.php?id=2651534"
YOUTUBE_AGE = "https://support.google.com/youtube/answer/18307200"
CYBER_ACT = "https://world.medianama.com/malaysia-sets-1-january-2027-start-for-cybercrime-law-with-provider-duties-and-data-access-powers/"
CYBER_ACT_TEXT = "https://lom.agc.gov.my/ilims/upload/portal/akta/outputaktap/3865388_BI/Act%20889%20BI.pdf"
BULLY_TRIBUNAL = "https://tab.bheuu.gov.my/cara-mengadu"
GAMING_CODE = "https://contentforum.my/wp-content/uploads/2026/11/Public-Consultation-Report-for-Proposed-Gaming-Subcode.pdf"
AI_BILL = "https://newmalaysiatimes.com/artificial-intelligence-governance-bill-set-for-early-2027-parliamentary-tabling/"
COPYRIGHT_REVIEW = "https://hhq.com.my/posts/proposed-amendments-to-malaysias-copyright-act-1987-8-key-takeaways/"
CONTENT_CODE = "https://contentforum.my/wp-content/uploads/2022/08/Content-Code-2022.pdf"
SUICIDE_GUIDE = "https://asianews.network/in-malaysia-mainstream-and-social-media-urged-to-observe-ethical-reporting-in-suicide-cases/"
MEDIA_COUNCIL = "https://majlismedia.my/"
GOV_WEBSITES = "https://www.uthm.edu.my/ms/download/portal-webpage-guidelines/5-pengurusan-laman-web-agensi-sektor-awam/file"
WHATSAPP_PRIVACY = "https://www.whatsapp.com/legal/privacy-policy"
WHATSAPP_CHANNELS = "https://faq.whatsapp.com/1318001139066835"
WHATSAPP_GROUPS = "https://faq.whatsapp.com/3307102709559968/"
DISCORD_PRIVACY = "https://discord.com/privacy"
APPLE_PRIVACY = "https://www.apple.com/legal/privacy/"
# The game's shared leaderboard is on once board.js holds a Firebase project; the privacy notice follows it.
GAME_BOARD = "project:''" not in (ROOT / "static/fngp/board.js").read_text(encoding="utf-8")
FIREBASE_PRIVACY = "https://firebase.google.com/support/privacy"
UMAMI_PRIVACY = "https://umami.is/privacy"
DISCORD_AGE = "https://support.discord.com/hc/en-us/articles/360040724612-Why-is-Discord-asking-for-my-birthday"
PUBLIC_POLICY = "https://github.com/fnsquadofficial/v2/blob/main/docs/fn-squad-public-transparency-policy.md"
ARCHIVE = "https://faizzzlol.github.io/freakyniggas/"
ARCHIVE_HISTORY = "https://github.com/faizzzlol/freakyniggas/commits/"
PUBLIC_SOURCE = "https://github.com/fnsquadofficial/v2"
PUBLIC_HISTORY = "https://github.com/fnsquadofficial/v2/commits/main/"
PREVIOUS_SOURCE = "https://github.com/fnsquadofficial/fnsquadofficial.github.io"
PRIVACY_UPDATED = "2026-12-31"
STANDARDS_CHECKED = "2026-12-31"
MALAYSIA_CHECKED = "2027-01-01"
# Wording set by the FN Squad operations handbook (Part 11.10). Keep it word for word.
JURISDICTION_NOTE = ("FN Squad is based in Malaysia. Our privacy approach is informed by Malaysian law and international privacy "
                     "and security good practices. The applicability of overseas laws depends on our activities and your "
                     "jurisdiction. No regulatory endorsement or ISO certification is claimed.")
JURISDICTION_NOTE_MS = ("FN Squad berpangkalan di Malaysia. Pendekatan privasi kami berpandukan undang-undang Malaysia dan amalan "
                        "baik privasi serta keselamatan antarabangsa. Pemakaian undang-undang luar negara bergantung pada aktiviti "
                        "kami dan bidang kuasa anda. Tiada pengiktirafan pengawal selia atau pensijilan ISO dituntut.")
# Short forms for the FreakyNews feed intro.
LABEL_SHORT = {"Confirmed": "an official source", "Reported": "a news outlet says it", "Rumour": "unverified", "Opinion": "a view, not a report"}
NEWS_LABELS = {
    "Confirmed": "Confirmed by an official source or the company involved.",
    "Reported": "A reputable outlet reports it. We have not confirmed it independently.",
    "Rumour": "Unverified. Clearly marked and never presented as fact.",
    "Opinion": "A view, review or take, not a news report.",
}


def esc(value):
    return html.escape(str(value), quote=True)


WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
MONTHS = {
    "en": "January February March April May June July August September October November December".split(),
    "ms": "Januari Februari Mac April Mei Jun Julai Ogos September Oktober November Disember".split(),
}


def show_date(value, lang="en", short=False):
    """A stored date the way Malaysia writes it: 2026-12-29 is 29 December 2026 (29 Disember 2026 in Malay), 2026-12 is December 2026.

    short=True writes 29 Dec 2026, for tight spaces.
    """
    year, month, *day = map(int, value.split("-"))
    name = MONTHS[lang][month - 1]
    return " ".join([*map(str, day), name[:3] if short else name, str(year)])


def time_tag(value, lang="en", short=False):
    """A date on the page. People read the Malaysian form; browsers and search engines read the stored one."""
    return f'<time datetime="{value}">{show_date(value, lang, short)}</time>'


def icon(name):
    """A platform mark from icons.svg, one small file that every page shares (see write_icons)."""
    return f'<svg class="platform-icon" width="22" height="22" aria-hidden="true"><use href="/assets/icons.svg#{name}"/></svg>'


def link(label, url, *, cls="", mark="", arrow=False):
    is_external = url.startswith("https://")
    # Screen readers read the hidden #new-tab text (in the footer) after the link's own name.
    attrs = ' target="_blank" rel="noopener noreferrer" aria-describedby="new-tab"' if is_external else ""
    style = f' class="{cls}"' if cls else ""
    decoration = icon(mark) if mark else ""
    indicator = f'<span class="arrow {"arrow-up" if is_external or url.startswith("mailto:") else "arrow-right"}" aria-hidden="true"></span>' if arrow else ""
    return f'<a href="{esc(url)}"{attrs}{style}>{decoration}{esc(label)}{indicator}</a>'


def button(label, url, variant="plain", mark=""):
    return link(label, url, cls=f"button button-{variant}", mark=mark, arrow=not mark)


def email(subject=""):
    return f"mailto:{EMAIL}" + ("?subject=" + quote("FN Squad | " + subject) if subject else "")


def platform_links(kind):
    return {
        "discord": DISCORD,
        "main": CONFIG["whatsappGroupUrl"],
        "news": CONFIG["whatsappChannelUrl"],
        "updates": CONFIG["updatesChannelUrl"],
        "smp": CONFIG["minecraftWhatsappUrl"],
    }[kind]


def brand():
    return '<a class="brand" href="/" aria-label="FN Squad home"><img src="/assets/fn-mark-128.webp" alt="" width="38" height="38" decoding="async"><span>FN Squad</span></a>'


def navigation(routes, current=""):
    """Menu links. A FreakyNews story lights up FreakyNews, as the section it is in rather than the page itself."""
    def mark(url):
        if url == current:
            return ' aria-current="page"'
        return ' aria-current="true"' if url == "/freakynews/" and current.startswith(url) else ""
    return "".join(f'<a href="{url}"{mark(url)}>{title}</a>' for title, url in routes.items())


def footer_socials():
    accounts = {item["name"]: item["url"] for item in CONFIG["socialLinks"]}
    featured = ("Instagram", "TikTok", "YouTube", "Facebook")
    return "".join(link(name, accounts[name], cls="footer-social-link", mark=name.lower()) for name in featured)


def structured_data(route, name, description, extra=()):
    """JSON-LD for search engines. Data blocks are not executed, so the CSP does not apply to them."""
    page = {"@type": "WebPage", "@id": f"{PAGES_URL}{route}", "url": f"{PAGES_URL}{route}", "name": name,
            "description": description, "inLanguage": "en-MY", "isPartOf": {"@id": f"{PAGES_URL}/#website"}}
    graph = [page, *extra]
    if route == "/":
        graph += [
            {"@type": "Organization", "@id": f"{PAGES_URL}/#organization", "name": SITE_NAME, "url": f"{PAGES_URL}/",
             "logo": f"{PAGES_URL}/assets/fn-icon-512.png", "email": EMAIL, "description": TAGLINE,
             "publishingPrinciples": f"{PAGES_URL}/editorial/",
             "sameAs": [item["url"] for item in CONFIG["socialLinks"]]},
            {"@type": "WebSite", "@id": f"{PAGES_URL}/#website", "url": f"{PAGES_URL}/", "name": SITE_NAME,
             "inLanguage": "en-MY", "publisher": {"@id": f"{PAGES_URL}/#organization"}},
        ]
    data = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, separators=(",", ":"))
    return '<script type="application/ld+json">' + data.replace("</", "<\\/") + "</script>"


def layout(route, title, description, body, *, error=False, share=None, extra=()):
    """One whole page. share is (picture, alt text) for link previews, and extra is more structured data."""
    name = title if route == "/" else f"{title} · {SITE_NAME}"
    og_image, og_alt = share or (("og-fn-smp.png", "FN SMP logo") if route == "/fn-smp/" else ("og-fn-squad.png", "FN Squad logo"))
    if error:
        indexing = '<meta name="robots" content="noindex">'
    else:
        indexing = (f'<link rel="canonical" href="{PAGES_URL}{route}">\n  <meta property="og:url" content="{PAGES_URL}{route}">'
                    f'\n  {structured_data(route, name, description, extra)}')
    if route.startswith("/freakynews/"):
        indexing += f'\n  <link rel="alternate" type="application/rss+xml" title="FreakyNews" href="{PAGES_URL}/freakynews/feed.xml">'
    preload = "".join(f'\n  <link rel="preload" href="/assets/{font}" as="font" type="font/woff2" crossorigin>' for font in FONTS)
    support_links = {**SUPPORT, **SITE_INFO}
    malay = '<p class="malay-link"><a href="#bm" lang="ms-MY">Baca dalam Bahasa Melayu</a></p>' if 'id="bm"' in body else ""
    return f"""<!doctype html>
<html lang="en-MY">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="{CSP}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{esc(name)}</title>
  <meta name="description" content="{esc(description)}">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  {indexing}
  <meta name="theme-color" content="#f4f5f1" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#111214" media="(prefers-color-scheme: dark)">
  <meta property="og:type" content="{'article' if extra else 'website'}">
  <meta property="og:site_name" content="{SITE_NAME}">
  <meta property="og:locale" content="en_MY">
  <meta property="og:title" content="{esc(name)}">
  <meta property="og:description" content="{esc(description)}">
  <meta property="og:image" content="{PAGES_URL}/assets/{og_image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="{og_alt}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/assets/fn-mark-128.webp" type="image/webp">
  <link rel="apple-touch-icon" href="/assets/fn-icon-192.png">
  <link rel="manifest" href="/site.webmanifest">{preload}
  <link rel="stylesheet" href="/styles.css">
  <script src="/theme.js"></script>
  <script defer src="/app.js"></script>
  <script defer src="/stats.js"></script>
</head>
<body>
  <header class="header">
    <a class="skip-link" href="#main">Skip to content</a>
    <div class="wrap header-row" id="top">
      {brand()}
      <nav id="navigation" class="navigation" aria-label="Main navigation">{navigation({**NAV, "Help": "/help/"}, route)}
        <div class="mobile-only">{navigation({title: url for title, url in SUPPORT.items() if url != "/help/"}, route)}</div>
      </nav>
      <div class="header-actions">
        <a class="icon-button" href="/sitemap/#search" aria-label="Search the website"><svg width="20" height="20" aria-hidden="true"><use href="/assets/icons.svg#ui-search"/></svg></a>
        <button class="icon-button" id="theme-button" type="button" hidden aria-label="Switch colour theme"><span class="theme-glyph" aria-hidden="true"></span></button>
        <button class="icon-button menu-button" id="menu-button" type="button" hidden aria-controls="navigation" aria-expanded="false" aria-label="Open navigation"><span aria-hidden="true"></span></button>
        <div class="header-join">{button("Join Discord", DISCORD, "discord", "discord")}</div>
      </div>
    </div>
  </header>
  <main id="main" class="wrap{' error-page' if error else ''}">{malay}{body}</main>
  <footer class="footer" id="footer"><div class="wrap">
    <div class="footer-top">
      <div>{brand()}<p>{TAGLINE}</p></div>
      <nav aria-label="Explore FN Squad"><h2>Explore</h2>{navigation(NAV)}<a{UNTIL_GAME} href="/fngp/">FN Grand Prix</a></nav>
      <nav aria-label="Support and policies"><h2>Support &amp; policies</h2>{navigation(support_links)}</nav>
      <nav aria-label="Community platforms"><h2>Connect</h2>{link("Discord", DISCORD, mark="discord")}{link("WhatsApp directory", "/community/#official-links", mark="whatsapp")}{link("Social accounts", "/community/#socials")}</nav>
    </div>
    <nav class="footer-socials" aria-label="Follow FN Squad"><h2>Follow FN Squad</h2><div class="footer-social-links">{footer_socials()}{link("All social accounts", "/community/#socials", cls="footer-social-more", arrow=True)}</div></nav>\n    <p class="footer-legal">{esc(JURISDICTION_NOTE)} <a href="/privacy/#standards">Privacy and laws</a></p>
    <p id="new-tab" hidden>Opens in a new tab</p>
    <div class="footer-bottom"><span>© {DATA["updated"][:4]} FN Squad</span><span>Times are in Malaysian time (MYT, UTC+8).</span><span>Platform names and marks identify their respective services.</span></div>
  </div></footer>
</body></html>"""


# Each page opens with a colour block, like a slide in FN Wrapped. Pages in the main menu are numbered
# in menu order and show a story-style progress bar; support and policy pages share the mist tone.
STORY = ["/", "/freakynews/", "/fn-smp/", "/community/", "/wrapped/", "/about/", "/help/"]
TONES = {"/": "lime", "/wrapped/": "peri", "/freakynews/": "peri", "/fn-smp/": "lime", "/community/": "peri", "/about/": "lime",
         "/help/": "peri", "/guide/": "peri", "/standards/": "lime", "/sitemap/": "peri", "/install/": "lime", "/contact/": "lime", "/404/": "peri"}


def headline(title):
    """Put the last word of a headline in a black highlight bar, the way FN Wrapped titles do."""
    if "<em>" in title:
        return title
    if title[-1] not in ".!?":
        title += "."
    first, _, last = title.rpartition(" ")
    return f"{first}<br><em>{last}</em>" if first else f"<em>{last}</em>"


def progress(route):
    if route not in STORY:
        return ""
    now = STORY.index(route)
    steps = "".join(f'<li class="{"now" if i == now else "done" if i < now else ""}"></li>' for i in range(len(STORY)))
    return f'<ol class="progress" aria-hidden="true">{steps}</ol>'


def intro(route, label, title, description, actions="", art=""):
    number = f"{STORY.index(route) + 1:02d} / " if route in STORY else ""
    copy = (f'<div><p class="index">{number}{label}</p><h1>{headline(title)}</h1><p class="lede">{description}</p>'
            f'{f"<div class=actions>{actions}</div>" if actions else ""}</div>')
    inner = f'<div class="block-grid">{copy}{art}</div>' if art else copy
    return f'<header class="page-intro block" data-tone="{TONES.get(route, "mist")}">{progress(route)}{inner}</header>'


def section_head(title, detail="", action=""):
    return f'<div class="section-heading"><div><h2>{title}</h2>{f"<p>{detail}</p>" if detail else ""}</div>{action}</div>'


def writing_section(anchor, title, body):
    return f'<section id="{anchor}"><h2>{title}</h2>{body}</section>'


def faq(items):
    return '<div class="faq">' + "".join(f'<details><summary>{question}</summary><div>{answer}</div></details>' for question, answer in items) + '</div>'


def document(route, title, description, entries, malay=""):
    toc = "".join(f'<a href="#{key}">{section_title}</a>' for key, section_title, _ in entries)
    if malay:
        toc += '<a href="#bm" lang="ms-MY">Bahasa Melayu</a>'
    return f'''{intro(route, "FN Squad policies", title, description)}
    <div class="document-layout"><nav class="toc" aria-label="On this page"><span>On this page</span>{toc}</nav>
    <div class="prose">{''.join(writing_section(*entry) for entry in entries)}{malay}</div></div>'''


CHAT_ART = f'<div class="chat-visual"><div>{icon("discord")}</div><div>{icon("whatsapp")}</div></div>'
# The special edition logos in the homepage hero, back to front. Each needs -480 and -640 copies in static/assets/updates/.
HERO_EDITIONS = ("fn-logo-vice-edition", "fn-logo-doomsday-edition", "fn-logo-battleworld-edition")


def edition_art():
    """The homepage hero picture: our own special edition logos as a loose stack of cards."""
    cards = "".join(f'<img src="/assets/updates/{name}-480.webp" srcset="/assets/updates/{name}-480.webp 480w, /assets/updates/{name}-640.webp 640w" '
                    # Phones have very dense screens, so a smaller hint is still sharp.
                    f'sizes="(max-width: 640px) 110px, 340px" width="480" height="300" alt="" decoding="async"{" fetchpriority=high" if name == HERO_EDITIONS[-1] else ""}>'
                    for name in HERO_EDITIONS)
    return f'<div class="editions" aria-hidden="true">{cards}</div>'


def home():
    projects = [
        ("smp", "Minecraft", "FN SMP", "Explore our Minecraft community, server rules and whitelist process.", "/fn-smp/"),
        ("community", "Chat & updates", "Community", "Find our WhatsApp groups, Discord server and announcement channels.", "/community/"),
        ("race", "Browser game", "FN Grand Prix", "Race the squad at Sepang and chase real lap records. Nothing to install.", "/fngp/"),
    ]
    art = {
        "smp": '<img src="/assets/fn-smp-logo-256.webp" alt="" width="100" height="100" loading="lazy" decoding="async">',
        "community": CHAT_ART,
        "race": '<img src="/assets/updates/fn-grand-prix-480.webp" alt="" width="480" height="300" loading="lazy" decoding="async">',
    }
    cards = "".join(f'''<a class="project-card{" after-game" if key == "race" and DATA.get("gameLaunch") else ""}" id="{"smp" if key == "smp" else url.strip("/")}" href="{url}"><div class="project-art art-{key}" aria-hidden="true">{art[key]}</div><div class="project-body"><span class="meta-label">{kind}</span><h3>{title}</h3><p>{desc}</p><span class="circle-arrow" aria-hidden="true"><span class="arrow arrow-right"></span></span></div></a>''' for key, kind, title, desc, url in projects)
    return f'''
    <section class="hero block" data-tone="lime" aria-labelledby="home-title">
      {progress("/")}
      <div class="block-grid">
        <div>
          <p class="index">01 / Malaysian creator community</p>
          <h1 id="home-title">Good games.<br><em>Good company.</em></h1>
          <p class="lede">Play Minecraft, catch up with FreakyNews, or find the squad on Discord and WhatsApp.</p>
          <div class="actions">{button("Join Discord", DISCORD, "discord", "discord")}{button("Find your group", "/community/#official-links")}</div>
        </div>
        {edition_art()}
      </div>
    </section>
    {launch_card()}
    {home_card()}
    <section id="official-links" class="section">{section_head("Start here", "Three taps and you’re in the loop.", link("View all official links", "/community/#official-links", cls="text-link", arrow=True))}
      <div class="shortcut-grid">
        {shortcut("FN Squad Discord", "Discord server · New here? Start with this one", DISCORD, "discord")}
        {shortcut("FreakyNews", "WhatsApp channel · News and culture updates", platform_links("news"), "whatsapp")}
        {shortcut("FN Squad Updates", "WhatsApp channel · Community announcements", platform_links("updates"), "whatsapp")}
      </div>
    </section>
    <section id="freakynews" class="section">{section_head("Latest from FreakyNews", "Gaming, tech, Malaysia and culture, each with its source.", link(f"Read all {len(DATA['stories'])} stories", "/freakynews/", cls="text-link", arrow=True))}{latest_news()}</section>
    <section id="projects" class="section projects">{section_head("Explore FN Squad")}<div class="project-grid">{cards}</div></section>
    {squad_updates()}
    <aside class="notice home-notice" aria-labelledby="need-a-hand"><div><h2 id="need-a-hand">Need a hand?</h2><p>See how everything works, put FN Squad on your phone like an app, or get help with a problem.</p></div><div class="actions">{button("How to use FN Squad", "/guide/")}{button("Install the web app", "/install/")}{button("Help centre", "/help/")}</div></aside>
    <section class="notice" id="bm" lang="ms-MY"><div><h2>Selamat datang ke FN Squad</h2><p>FN Squad ialah komuniti pencipta kandungan dan permainan video bebas di Malaysia. Sertai kami di <a href="/community/#bm">Discord atau WhatsApp</a>, baca berita di <a href="/freakynews/#bm">FreakyNews</a>, bermain Minecraft di <a href="/fn-smp/#bm">FN SMP</a>, atau lihat <a href="/guide/#bm">panduan laman ini</a>. Perlukan bantuan? Buka <a href="/help/#bm">pusat bantuan</a>.</p></div></section>'''


def wrapped_recap(year):
    """Totals for one year, read from that year's FN Wrapped edition, so a Wrapped refresh updates the homepage card too."""
    page = (STATIC / "wrapped" / year / "index.html").read_text(encoding="utf-8")
    apps = re.search(r"const APPS=\[(.*?)\];", page, re.S)
    names = re.search(r"\bYEARS=\[([^\]]*)\]", page)
    summary = re.search(r"const SUM=\{day:'(\d{4}-\d\d-\d\d)'.*?span:'[^']*?(\d{4}-\d\d-\d\d)'\}", page)
    labels = re.findall(r"\d{4}", names[1]) if names else []
    counts = [[int(n) for n in row.split(",")] for row in re.findall(r"years:\[([\d,\s]+)\]", apps[1])] if apps else []
    if not summary or not counts or year not in labels[1:] or any(len(row) != len(labels) for row in counts):
        raise SystemExit(f"static/wrapped/{year}/index.html: homeCard needs APPS (years), YEARS and SUM (day, span) in the page's script.")
    totals = dict(zip(labels, map(sum, zip(*counts))))
    if not summary[1].startswith(year):
        raise SystemExit(f"homeCard: the busiest day in FN Wrapped {year} ({summary[1]}) is not in {year}, so the card can't call it that year's.")
    return {"messages": totals[year], "before": totals[str(int(year) - 1)], "day": summary[1], "counted": summary[2],
            "apps": re.findall(r"\{name:'([^']+)'", apps[1])}


# Put on anything outside the policy pages that mentions the game: it stays hidden until gameLaunch.
UNTIL_GAME = ' class="after-game"' if DATA.get("gameLaunch") else ""


def wrapped_launch():
    """When FN Wrapped launches, as a datetime in Malaysian time, or None. theme.js uses it to switch the homepage over."""
    launch = DATA.get("wrappedLaunch")
    return datetime.fromisoformat(f'{launch["at"]}:00+08:00') if launch else None


def video_links(make):
    """The FN Wrapped video link. With nextVideo there are two, and theme.js shows the second from its time on.

    make(label, url, extra class) draws one link.
    """
    launch = DATA["wrappedLaunch"]
    later = launch.get("nextVideo")
    if not later:
        return make(launch["cta"], launch["teaserUrl"], "")
    return make(launch["cta"], launch["teaserUrl"], " video-first") + make(later["cta"], later["url"], " video-next")


def video_button():
    return video_links(lambda label, url, extra: button(label, url, "ink" + extra))


def launch_panel():
    """The dark box with the launch day, time and a countdown (app.js fills the countdown in)."""
    at = wrapped_launch()
    clock = f"{at.hour % 12 or 12}:{at.minute:02} {'AM' if at.hour < 12 else 'PM'}"
    day = at.date().isoformat()
    later = DATA["wrappedLaunch"].get("nextVideo")
    switch = f' data-next-video="{later["from"]}:00+08:00"' if later else ""
    rows = [
        (time_tag(day, short=True), f"{WEEKDAYS[at.weekday()]}, FN Wrapped launch day"),
        (f'<time datetime="{at.isoformat()}">{clock}</time>', "Malaysian time"),
        (f'<b data-countdown="{at.isoformat()}"{switch}>&nbsp;</b>', "to go"),
    ]
    return f'''<div class="recap before-launch"><ul role="list">{"".join(f"<li><strong>{value}</strong> <span>{label}</span></li>" for value, label in rows)}</ul></div>'''


def launch_card():
    """The FN Wrapped launch card under the homepage hero, until the launch or until the seasonal card takes over."""
    card = DATA.get("wrappedLaunch")
    if not card:
        return ""
    return f'''<section class="home-card launch-card block" data-tone="peri" aria-labelledby="launch-card-title"><div class="block-grid">
      <div><p class="index">{esc(card["label"])}</p><h2 id="launch-card-title">{esc(card["title"])}<br><em class="highlight">{esc(card["highlight"])}</em></h2><p class="lede">{esc(card["body"])}</p><div class="actions">{video_button()}</div></div>
      {launch_panel()}
    </div></section>'''


def launch_page():
    """What people see at the FN Wrapped links until it launches. app.js opens FN Wrapped when the countdown ends."""
    card = DATA["wrappedLaunch"]
    weekday = WEEKDAYS[wrapped_launch().weekday()]
    actions = (f'<span class="before-launch">{video_button()}</span>'
               f'<a class="button button-ink after-launch" id="open-wrapped" href="/wrapped/">Open FN Wrapped</a>{button("Back to FN Squad", "/")}')
    return intro("/wrapped/", "FN Wrapped 2025–26", f"Opens<br><em>{weekday}.</em>",
                 "No peeking. Our year in the group chats is ready, and everyone finds out together. Keep this page open and FN Wrapped starts here when the countdown ends.",
                 actions, launch_panel())


def home_card():
    """The seasonal card under the homepage hero. It is always in the page; theme.js shows it only between its dates.

    Until FN Wrapped launches, the launch time and teaser stand in for the numbers and the link to Wrapped.
    """
    card = DATA.get("homeCard")
    if not card:
        return ""
    year = card["wrappedYear"]
    recap = wrapped_recap(year)
    facts = [
        (f"{recap['messages']:,}", f"messages in {year}"),
        (f"{recap['messages'] / recap['before']:.1f}×", f"as many as in {int(year) - 1}"),
        (time_tag(recap["day"], short=True), "our busiest day"),
    ]
    apps = " and ".join(filter(None, [", ".join(recap["apps"][:-1]), recap["apps"][-1]]))
    rows = "".join(f"<li><strong>{value}</strong> <span>{label}</span></li>" for value, label in facts)
    launch = DATA.get("wrappedLaunch")
    action = button(card["cta"], f"/wrapped/{year}/", "ink")
    before = after = note = ""
    if launch:
        after = " after-launch"
        before = launch_panel()
        note = f' <span class="after-launch">{esc(card["afterLaunch"])}</span>' if card.get("afterLaunch") else ""
        action = f'<span class="after-launch">{action}</span><span class="before-launch">{video_button()}</span>'
    return f'''<section class="home-card season-card block" data-tone="peri" aria-labelledby="home-card-title"><div class="block-grid">
      <div><p class="index">{esc(card["label"])}</p><h2 id="home-card-title">{esc(card["title"])}<br><em class="highlight">{esc(card["highlight"])}</em></h2><p class="lede">{esc(card["body"])}{note}</p><div class="actions">{action}</div></div>
      {before}<div class="recap{after}"><ul role="list">{rows}</ul><p>{apps} group chats, counted to {time_tag(recap["counted"])}</p></div>
    </div></section>'''


def update_image(item):
    """An update picture. If smaller copies sit next to it (name-480.webp, name-640.webp), browsers pick the lightest that fits."""
    source = STATIC / item["image"].lstrip("/")
    base = item["image"].rsplit(".", 1)[0]
    sizes = [(f"{base}-{width}{source.suffix}", width) for width in (480, 640) if source.with_name(f"{source.stem}-{width}{source.suffix}").is_file()]
    responsive = ""
    if sizes:
        candidates = ", ".join(f"{esc(url)} {width}w" for url, width in [*sizes, (item["image"], 800)])
        # Phones have very dense screens, so half the card width in the hint is still sharp.
        responsive = f' srcset="{candidates}" sizes="(max-width: 640px) 50vw, (max-width: 900px) 46vw, 384px"'
    return f'<img src="{esc(item["image"])}"{responsive} alt="{esc(item["imageAlt"])}" width="800" height="500" loading="lazy" decoding="async">'


def update_card(item, extra=""):
    if item.get("image"):
        art = update_image(item)
    else:
        art = '<div class="wrapped-art" aria-hidden="true"><span>FN</span><strong>Wrapped</strong><small>2025–26</small></div>'
    action = link(item["cta"], item["url"], cls="text-link", arrow=True) if item.get("url") else ""
    if item.get("url") and item["url"] == DATA.get("wrappedLaunch", {}).get("teaserUrl"):
        action = video_links(lambda label, url, more: link(label, url, cls="text-link" + more, arrow=True))
    return f'<article class="update-card{extra}"><div class="update-art">{art}</div><div class="update-body">{time_tag(item["date"])}<h3>{esc(item["title"])}</h3><p>{esc(item["body"])}</p>{action}</div></article>'


def squad_updates():
    cards = []
    # The desktop grid has three columns, so the homepage shows the three newest updates.
    newest = sorted(DATA.get("squadUpdates", []), key=lambda entry: entry["date"], reverse=True)
    for item in newest[:3]:
        # An update with beforeLaunch is two cards in one place: that one until FN Wrapped launches, then the update itself.
        if item.get("beforeLaunch") and DATA.get("wrappedLaunch"):
            cards.append(update_card(item["beforeLaunch"], " before-launch"))
            cards.append(update_card(item, " after-launch"))
        elif item.get("url") == "/fngp/" and DATA.get("gameLaunch"):
            cards.append(update_card(item, " after-game"))
        else:
            cards.append(update_card(item))
    # Until the game is out its update is hidden, so the next older one keeps the row full.
    if DATA.get("gameLaunch") and any(item.get("url") == "/fngp/" for item in newest[:3]):
        cards += [update_card(item, " before-game") for item in newest[3:4]]
    if not cards:
        return ""
    return f'<section id="squad-updates" class="section">{section_head("Squad updates", "What’s new around FN Squad.", link("Get announcements", platform_links("updates"), cls="text-link", arrow=True))}<div class="update-grid">{"".join(cards)}</div></section>'


# The FN logo each Discord server, WhatsApp group and channel uses as its picture (README, "Logos").
SPACE_LOGOS = {
    "FN Squad Discord": "fn-mark-128",
    "FreakyNews": "logo-freakynews-144",
    "FN Squad Updates": "logo-fn-squad-updates-144",
    "FN SMP": "logo-fn-smp-144",
    "FreakyHomie": "logo-freakyhomie-144",
}


def space_logo(title):
    """A space's own logo. Decorative: its name is right beside it."""
    return f'<img class="space-logo" src="/assets/{SPACE_LOGOS[title]}.webp" alt="" width="52" height="52" loading="lazy" decoding="async">'


def app_badge(platform):
    """A small Discord or WhatsApp mark in front of the words that name the app."""
    return f'<span class="brand-chip app-badge {platform}">{icon(platform)}</span>'


def shortcut(title, desc, url, platform, note=""):
    return f'''<a class="shortcut" href="{esc(url)}" target="_blank" rel="noopener noreferrer">{space_logo(title)}<span><strong>{title}</strong><small>{app_badge(platform)}{desc}</small>{f'<small class="small-note">{note}</small>' if note else ''}</span><span class="arrow arrow-up" aria-hidden="true"></span></a>'''


def social_link(label, url):
    slug = label.lower()
    return (
        f'<a class="social-link" href="{esc(url)}" target="_blank" rel="noopener noreferrer">'
        f'<span class="social-mark {esc(slug)}">{icon(slug)}</span>'
        f'<span class="social-name">{esc(label)}</span>'
        '<span class="arrow arrow-up" aria-hidden="true"></span></a>'
    )


def channel_notice():
    """Public summary of the 18 Oct 2026 WhatsApp channel incident report (Transparency Reports, FN Squad Drive)."""
    return ('<aside class="notice channel-notice" id="channel-notice" aria-labelledby="channel-notice-title"><div>'
            '<h3 id="channel-notice-title">WhatsApp channel availability</h3>'
            '<p>Since <time datetime="2026-10-18">18 October 2026</time>, WhatsApp has closed the FN Squad WhatsApp channel in Belarus after a copyright claim. '
            'People with a Belarus (+375) phone number can’t see or follow it. Everywhere else it works as normal, and WhatsApp’s '
            'notice reported no change to our account or existing posts. The stated cause is a copyright claim, not a safety or behaviour issue.</p></div>'
            f'{button("Read the notice", "/legal/#notices")}</aside>')


def community():
    primary = [
        ("FN Squad Discord", "Discord server · New here? Start with this one. Chat and FN SMP applications", "discord", "discord", ""),
        ("FreakyNews", "WhatsApp channel · News and culture updates", "news", "whatsapp", ""),
        ("FN Squad Updates", "WhatsApp channel · Community announcements", "updates", "whatsapp", ""),
        ("FN SMP", "WhatsApp group · Minecraft community chat", "smp", "whatsapp", GROUP_NOTE),
        ("FreakyHomie", "WhatsApp group · Main WhatsApp chat", "main", "whatsapp", GROUP_NOTE),
    ]
    directory = "".join(shortcut(title, desc, platform_links(key), platform, note) for title, desc, key, platform, note in primary)
    socials = "".join(social_link(item["name"], item["url"]) for item in CONFIG["socialLinks"])
    return f'''{intro("/community/", "Community", "Find your<br><em>people.</em>", "Join the squad on Discord or WhatsApp, follow announcements, and see how to get help.", button("Official links", "#official-links", "ink") + button("Community rules", "#rules"), f'<div class="block-art stamp" aria-hidden="true">{CHAT_ART}</div>')}
    <section id="official-links" class="section inset">
      {section_head("Official links", "Groups are for conversation. Channels are for following updates.")}
      <div class="shortcut-grid community-grid">{directory}</div>
      <p class="subtle">{link("WhatsApp channel privacy", WHATSAPP_CHANNELS, arrow=True)} <span aria-hidden="true">·</span> {link("Discord age requirements", DISCORD_AGE, arrow=True)}</p>
      {channel_notice()}
    </section>
    <section class="section" id="socials">{section_head("Follow FN Squad elsewhere")}<div class="social-grid">{socials}</div></section>
    <div class="document-layout">
      <nav class="toc" aria-label="On this page"><span>Community guide</span><a href="#rules">House rules</a><a href="#age">Age and safety</a><a href="#report">Report an issue</a><a href="#consequences">Moderation &amp; appeals</a><a href="#support">Get support now</a><a href="#bm" lang="ms-MY">Bahasa Melayu</a></nav>
      <div class="prose">
        <section id="rules"><h2>House rules</h2><p>These rules apply in every FN Squad and FreakyNews space: WhatsApp, Discord, FN SMP and our Instagram and TikTok comments. English, Bahasa Melayu and Manglish are all welcome, and rules are applied by meaning, not wording. Staff follow the same rules, to a higher standard.</p><ul>
          <li>Respect other members. Harassment, hate, bullying, threats, pile-ons and doxxing are prohibited, and so are attacks on race, religion or royalty, even as a joke. Threats, harassment and sharing someone’s identity details to hurt them can also be crimes under Malaysia’s Penal Code (sections 507B to 507G).</li>
          <li>Keep banter mutual. If someone says stop, stop.</li>
          <li>No sexual or pornographic content, gore or shock content, and nothing that promotes self-harm, violence or illegal activity.</li>
          <li>Never share intimate pictures or videos of anyone, real, edited or made with AI, and never use fakes to trick, shame or threaten someone. Under the Cybercrimes Act 2026, sharing intimate images is a crime with up to five years in jail.</li>
          <li>No gambling, betting, loans, adult services or investment schemes. Scam links, phishing and fake giveaways are banned.</li>
          <li>Keep private information out of chats. Don’t share phone numbers, addresses, IC numbers, photos or chat screenshots without the person’s consent.</li>
          <li>Don’t post live locations in group chats, yours or anyone else’s. Never share a password, OTP or login code with anyone, and don’t ask for someone else’s. Staff will never ask for one.</li>
          <li>Don’t spread unverified rumours, especially about crime, disasters, health or politics.</li>
          <li>No spam, chain messages or flooding. Ask an admin before posting ads, invite links or self-promotion.</li>
          <li>No cheating tools, hacked clients or account trading. Don’t impersonate staff or other members, and don’t use alt accounts to dodge a punishment.</li>
          <li>Stay on topic and use the right group or channel.</li>
        </ul></section>
        <section id="age"><h2>Age and safety</h2><p><strong>In Malaysia, accounts on Facebook, Instagram, TikTok and YouTube are for people aged 16 and over.</strong> Since <time datetime="2027-01-01">1 January 2027</time>, under-16s can’t register new accounts there. Existing accounts are being checked in stages, and the target is to finish by <time datetime="2027-03-31">31 March 2027</time>. {link("Bernama’s report on the age checks", AGE_CHECKS)}.</p><ul>
          <li><strong>If you are under 16:</strong> please don’t open an account to follow us. You can read this website without one, and watch public videos without signing in where the app allows it. YouTube says it {link("switches off channels owned by under-16s in Malaysia", YOUTUBE_AGE)} and keeps the data until they turn 16.</li>
          <li><strong>If you are 16 or over:</strong> check that the birthday on your accounts is right. You only need to prove your age if the app itself asks you to.</li>
          <li><strong>Watch out for scams:</strong> open the app to look for the request. Don’t follow a link in a message, and never send your MyKad, passport or a selfie to anyone in our groups. We don’t check ages that way.</li></ul><p>Discord’s minimum age is 13 in most countries. The four-app rule doesn’t name WhatsApp or Discord, but we recommend members of our WhatsApp groups are 16 or older. Members under 18 get stricter protection: adults should only message minors privately for community reasons, and staff never ask for a minor’s personal details or photos.</p><p>Sexual or inappropriate messages to anyone who appears to be a minor lead to an instant ban and may be reported to the platform and the police. Never share personal details publicly, and never meet someone from the community alone.</p></section>
        <section id="report"><h2>Report an issue</h2><p>Send a brief description privately to an FN Squad admin or moderator. Include the channel, a message link if available, and the approximate time. Redact unrelated names and details from screenshots. Read the <a href="/privacy/#reports">reporting privacy notice</a> before sharing evidence.</p><p>Reports are confidential: we never tell the person you reported who made the report. Deliberately false reports count as a rule break.</p><div class="actions">{button("Open Discord", DISCORD, "discord", "discord")}{button("Other contact options", "/contact/#safety")}</div></section>
        <section id="consequences"><h2>Moderation &amp; appeals</h2><p>Small first mistakes may get a friendly reminder. After that, moderators follow a three-strike system:</p><ul>
          <li><strong>Strike 1:</strong> a written warning, with a mute of 24 to 72 hours where needed.</li>
          <li><strong>Strike 2:</strong> a suspension of 3 to 14 days, or loss of privileges such as FN SMP access. An admin approves it.</li>
          <li><strong>Strike 3:</strong> permanent removal, which may cover every FN Squad platform. Two admins approve it.</li>
        </ul><p>Hate speech, threats, doxxing, targeted harassment, anything sexual involving minors, sharing intimate images, scams, hacking, large-scale griefing and ban evasion skip straight to a ban. Strikes 1 and 2 expire after 90 days without further violations.</p><p>Appeal within 14 days and include your case number. A different admin reviews it within 7 days, and that decision is final.</p></section>
        <section id="support"><h2>Get support now</h2><p>If you or someone in the community is in danger, call <strong>999</strong>. You can also tell an admin privately at any time.</p><ul>
          <li>{link("Befrienders KL", BEFRIENDERS)}: free, confidential emotional support, 24 hours, at <a href="tel:+60376272929">03-7627 2929</a>.</li>
          <li>{link("Talian Kasih", TALIAN_KASIH)}: 24-hour help with abuse, neglect or harassment, especially for children, at <a href="tel:15999">15999</a> or WhatsApp 019-261 5999.</li>
          <li><strong>Talian HEAL</strong>: the Ministry of Health’s free mental health line, 8:00 AM to midnight every day, at <a href="tel:15555">15555</a>.</li>
          <li>{link("National Scam Response Centre", NSRC)}: if you have lost money to a scam, call <a href="tel:997">997</a> straight away, at any hour. The centre never calls you first, so hang up on anyone who says they are from it.</li>
          <li>{link("Anti-Bullying Tribunal", BULLY_TRIBUNAL)}: if you are under 18 and being bullied, online or offline, you or your parent or guardian can file a complaint. The page is in Malay.</li>
          <li>{link("MCMC complaints portal", MCMC_COMPLAINTS)}: for harmful content a platform won’t act on. Report it to the platform first.</li>
        </ul></section>
        <section id="bm" lang="ms-MY" data-private><h2>Peraturan dan keselamatan komuniti</h2>
          <p>Peraturan ini terpakai di semua ruang FN Squad dan FreakyNews: WhatsApp, Discord, FN SMP serta ruang komen Instagram dan TikTok kami. Kakitangan mengikut peraturan yang sama.</p>
          <h3>Peraturan</h3><ul>
          <li>Hormati ahli lain. Gangguan, kebencian, buli, ugutan, serangan beramai-ramai dan pendedahan maklumat peribadi (doxing) dilarang, begitu juga serangan terhadap kaum, agama atau institusi diraja, walaupun sebagai gurauan. Ugutan, gangguan dan penyebaran maklumat pengenalan seseorang untuk menyakitinya juga boleh menjadi jenayah di bawah Kanun Keseksaan (seksyen 507B hingga 507G).</li>
          <li>Gurauan mesti diterima kedua-dua pihak. Jika seseorang minta berhenti, berhenti.</li>
          <li>Tiada kandungan seksual atau lucah, kandungan ngeri, atau apa-apa yang menggalakkan cedera diri, keganasan atau kegiatan haram.</li>
          <li>Jangan sekali-kali kongsi gambar atau video intim sesiapa, sama ada asli, disunting atau dihasilkan dengan AI, dan jangan guna kandungan palsu untuk menipu, memalukan atau mengugut orang. Di bawah Akta Jenayah Siber 2026, perkongsian imej intim ialah jenayah dengan hukuman penjara sehingga lima tahun.</li>
          <li>Tiada perjudian, pertaruhan, pinjaman, khidmat dewasa atau skim pelaburan. Pautan penipuan, pancingan data dan hadiah palsu dilarang.</li>
          <li>Jangan kongsi nombor telefon, alamat, nombor kad pengenalan, gambar atau tangkapan skrin sembang tanpa izin orang itu.</li>
          <li>Jangan hantar lokasi langsung dalam kumpulan. Jangan beri kata laluan, OTP atau kod log masuk kepada sesiapa, dan jangan minta milik orang lain. Kakitangan tidak akan memintanya.</li>
          <li>Jangan sebarkan khabar angin yang belum disahkan, terutamanya tentang jenayah, bencana, kesihatan atau politik.</li>
          <li>Tiada spam atau mesej berantai. Minta izin pentadbir sebelum menghantar iklan, pautan jemputan atau promosi diri.</li>
          <li>Tiada alat menipu, klien godam atau jual beli akaun. Jangan menyamar sebagai kakitangan atau ahli lain, dan jangan guna akaun lain untuk mengelak hukuman.</li>
          <li>Kekal pada topik dan gunakan kumpulan atau saluran yang betul.</li></ul>
          <h3>Umur dan keselamatan</h3><p><strong>Di Malaysia, akaun Facebook, Instagram, TikTok dan YouTube adalah untuk mereka yang berumur 16 tahun ke atas.</strong> Sejak {time_tag("2027-01-01", "ms")}, mereka yang berumur bawah 16 tahun tidak boleh mendaftar akaun baharu di situ. Akaun sedia ada disemak secara berperingkat, dengan sasaran siap pada {time_tag("2027-03-31", "ms")}.</p>
          <ul><li><strong>Jika anda bawah 16 tahun:</strong> jangan buka akaun untuk mengikuti kami. Laman ini boleh dibaca tanpa akaun, dan video awam boleh ditonton tanpa log masuk jika aplikasi membenarkannya.</li>
          <li><strong>Jika anda 16 tahun ke atas:</strong> pastikan tarikh lahir pada akaun anda betul. Anda hanya perlu mengesahkan umur jika aplikasi itu sendiri memintanya.</li>
          <li><strong>Awas penipuan:</strong> buka aplikasi untuk melihat permintaan itu. Jangan ikut pautan dalam mesej, dan jangan hantar MyKad, pasport atau swafoto kepada sesiapa dalam kumpulan kami. Kami tidak menyemak umur dengan cara itu.</li></ul>
          <p>Umur minimum Discord ialah 13 tahun di kebanyakan negara. Peraturan empat aplikasi itu tidak menamakan WhatsApp atau Discord, tetapi kami mengesyorkan ahli kumpulan WhatsApp berumur 16 tahun ke atas. Orang dewasa hanya patut menghantar mesej peribadi kepada ahli bawah 18 tahun atas urusan komuniti. Mesej seksual atau tidak wajar kepada sesiapa yang kelihatan di bawah umur membawa kepada larangan serta-merta dan mungkin dilaporkan kepada platform dan polis. Jangan berjumpa seseorang daripada komuniti seorang diri.</p>
          <h3>Membuat laporan</h3><p>Hantar penerangan ringkas secara peribadi kepada pentadbir atau moderator. Sertakan saluran, pautan mesej jika ada dan anggaran masa. Padamkan nama dan butiran yang tidak berkaitan daripada tangkapan skrin. Laporan adalah sulit: kami tidak memberitahu orang yang dilaporkan siapa yang membuat laporan. Laporan palsu yang disengajakan melanggar peraturan.</p>
          <h3>Tindakan dan rayuan</h3><p>Kesilapan kecil kali pertama mungkin hanya ditegur. Selepas itu: teguran 1 ialah amaran bertulis, dengan senyap 24 hingga 72 jam jika perlu; teguran 2 ialah penggantungan 3 hingga 14 hari atau kehilangan keistimewaan; teguran 3 ialah penyingkiran kekal. Ucapan kebencian, ugutan, doxing, gangguan bersasar, apa-apa yang seksual melibatkan kanak-kanak, perkongsian imej intim, penipuan, penggodaman, kerosakan besar-besaran dan cubaan mengelak larangan terus membawa kepada larangan. Teguran 1 dan 2 luput selepas 90 hari tanpa kesalahan lain. Rayu dalam masa 14 hari dengan nombor kes anda. Pentadbir lain menyemaknya dalam masa 7 hari dan keputusan itu muktamad.</p>
          <h3>Dapatkan bantuan sekarang</h3><ul>
          <li>Kecemasan: <a href="tel:999">999</a>.</li>
          <li>Befrienders KL, sokongan emosi percuma dan sulit, 24 jam: <a href="tel:+60376272929">03-7627 2929</a>.</li>
          <li>Talian Kasih, penderaan, pengabaian atau gangguan, 24 jam: <a href="tel:15999">15999</a> atau WhatsApp 019-261 5999.</li>
          <li>Talian HEAL Kementerian Kesihatan, kesihatan mental, 8:00 AM hingga tengah malam setiap hari: <a href="tel:15555">15555</a>.</li>
          <li>Pusat Respons Scam Kebangsaan (NSRC), jika wang anda hilang akibat scam, 24 jam: <a href="tel:997">997</a>. NSRC tidak akan menghubungi anda dahulu.</li>
          <li>{link("Tribunal bagi Antibuli", BULLY_TRIBUNAL)}: jika anda bawah 18 tahun dan dibuli, dalam talian atau di luar talian, anda atau ibu bapa atau penjaga anda boleh membuat aduan.</li></ul></section>
      </div>
    </div>'''


def smp():
    address = CONFIG["minecraftServerAddress"]
    details = (
        f'<p>Address <code id="server-address">{esc(address)}</code> <button type="button" class="button button-plain" data-copy="{esc(address)}" hidden>Copy address</button></p><p>{esc(CONFIG["minecraftEdition"])} {esc(CONFIG["minecraftVersion"])}</p>'
        if address else '<p>Ask the team for the confirmed address, edition and version after your whitelist application is approved.</p>'
    )
    return f'''{intro("/fn-smp/", "Minecraft community", "Build with<br><em>FN SMP.</em>", "Build, explore and play Minecraft with the squad. Apply for the whitelist in Discord to get started.", button("Open Discord to apply", DISCORD, "discord", "discord") + button("How to join", "#join"), '<div class="block-art logo" aria-hidden="true"><img src="/assets/fn-smp-logo-512.webp" srcset="/assets/fn-smp-logo-256.webp 256w, /assets/fn-smp-logo-512.webp 512w" sizes="(max-width: 640px) 100px, 220px" width="170" height="170" alt=""></div>')}
    <section id="join" class="section">{section_head("How to join")}
      <ol class="steps"><li><h3>Join Discord</h3><p>Open the FN Squad server and read <code>#rules</code>. Check the {link("age requirements", DISCORD_AGE)} for your country.</p></li><li><h3>Apply for the whitelist</h3><p>Find <code>#whitelist-apply</code> and give real answers to the questions there.</p></li><li><h3>Wait for approval</h3><p>The team will follow up in Discord. Use the connection details they confirm.</p></li></ol>
    </section>
    <aside id="details" class="notice" aria-labelledby="details-title"><div><h2 id="details-title">Server details</h2>{details}<span class="status-copy" role="status"></span></div>{button("FN SMP WhatsApp group", platform_links("smp"), "plain", "whatsapp")}</aside>
    <p class="subtle">{GROUP_NOTE}</p>
    <section class="section" id="rules">{section_head("Server rules")}
      {faq([("Fair play", "<p>No hacked clients, x-ray, fly, kill aura, autoclickers or advantage macros. No exploits, dupes, lag machines or chunk-loading abuse. Report bugs to staff instead of using them.</p><p>Allowed client mods include OptiFine, Sodium, Iris and minimaps without entity or cave radar. Ask staff before using anything else.</p>"),
      ("Builds, claims and theft", "<p>No griefing, and no taking items from chests, farms or bases, even unlocked ones. Trades must be clear and agreed. Respect claims, and build at least 100 blocks from existing bases unless the owner agrees.</p><p>Keep spawn public and clean, replant trees and fill big holes. No offensive builds or signs.</p>"),
      ("PvP", "<p>Survival is PvE by default. PvP needs mutual consent or a designated arena. No trapping or spawn-killing. Killing without consent is treated as harassment.</p>"),
      ("Accounts and chat", "<p>One main account per person, and declare any alt to staff. Never share your password: staff will never ask for it. The community rules apply in game chat, and advertising other servers isn’t allowed.</p>"),
      ("Inactive players and claims", "<p>Players inactive for 60 days are marked inactive. Claims may be released after 90 days, with a warning in Discord first. Taking a break for exams or work? Ask staff to hold your claim. Released builds are protected or moved, not destroyed, wherever possible.</p>"),
      ("Reports and appeals", '<p>Send evidence to staff privately. Staff check logs and need at least two pieces of evidence before punishing griefing or cheating, and never act on rumours alone. You can appeal a ban within 14 days using the Discord appeal process; a different staff member reviews it. See the <a href="/community/#consequences">community moderation policy</a>.</p>')])}
    </section>
    <section class="section" id="faq">{section_head("FN SMP FAQ")}
      {faq([("Do I need mods?", "<p>Confirm the server mode and any required modpack with the team in Discord.</p>"), ("Is FN SMP pay-to-win?", "<p>No. Playing does not require a donation, and FN SMP never sells in-game items, currency, claims or rule exceptions. Any supporter perks are cosmetic only.</p>"), ("How do I find the server address?", '<p>Ask the team through Discord once they approve your whitelist application. See <a href="#details">server details</a>.</p>')])}
    </section>
    <section class="section prose compact-prose" id="bm" lang="ms-MY"><h2>Cara menyertai FN SMP</h2>
      <ol><li>Sertai {link("Discord FN Squad", DISCORD)} dan baca <code>#rules</code>. Semak {link("syarat umur Discord", DISCORD_AGE)}.</li><li>Mohon di <code>#whitelist-apply</code> dan jawab soalan dengan jujur.</li><li>Tunggu kelulusan. Pasukan kami akan memberikan butiran sambungan melalui Discord.</li></ol>
      <h3>Peraturan pelayan</h3><ul><li>Tiada klien godam, x-ray, autoclicker, exploit, dupe atau mesin lag. Laporkan pepijat kepada kakitangan. OptiFine, Sodium, Iris dan peta mini tanpa radar entiti atau gua dibenarkan.</li><li>Jangan rosakkan binaan atau ambil barang orang lain, walaupun tidak dikunci. Bina sekurang-kurangnya 100 blok dari pangkalan lain kecuali dengan izin pemiliknya.</li><li>PvP memerlukan persetujuan kedua-dua pihak atau arena khas.</li><li>Satu akaun utama bagi setiap orang. Maklumkan akaun lain kepada kakitangan dan jangan kongsi kata laluan.</li><li>Tuntutan tanah boleh dilepaskan selepas 90 hari tidak aktif, dengan amaran di Discord dahulu. Beritahu kakitangan jika anda berehat untuk peperiksaan atau kerja.</li><li>Hantar bukti kepada kakitangan secara peribadi. Larangan boleh dirayu dalam masa 14 hari.</li></ul>
      <p>Bermain adalah percuma. FN SMP tidak menjual barang, mata wang, tuntutan atau pengecualian peraturan. <a href="/community/#bm">Peraturan komuniti</a> juga terpakai dalam sembang permainan.</p>
    </section>'''


TOPICS = {"all": "All stories", "gaming": "Gaming", "tech": "Tech", "malaysia": "Malaysia", "entertainment": "Entertainment", "sports": "Sports"}


def correction_notes(story):
    """Dated notes for a story that was changed after it was published because something in it was wrong."""
    return "".join(f'<p class="story-correction"><strong>Corrected {time_tag(note["date"])}:</strong> {esc(note["note"])}</p>'
                   for note in story.get("corrections", []))


def newest_stories():
    return sorted(DATA["stories"], key=lambda story: story["date"], reverse=True)


def story_route(story):
    return f"/freakynews/{story['id']}/"


def story_topics(story):
    return [key for key in story["category"].split() if key in TOPICS]


def topic_names(story):
    return " · ".join(TOPICS[key] for key in story_topics(story))


def story_label(story):
    return f'<strong class="story-label">{esc(story["label"])}</strong>'


def story_card(item, heading="h3", anchor=False):
    """One story in the feed. The title opens the story's own page, and the link at the bottom opens the source."""
    where = f' id="{item["id"]}"' if anchor else ""
    return f'''<article class="story"{where} data-topics="{esc(" ".join(story_topics(item)))}" data-label="{esc(item["label"])}"><div class="story-meta"><span>{topic_names(item)}</span>{time_tag(item["date"])}</div><{heading}><a href="{story_route(item)}">{esc(item["title"])}</a></{heading}><p>{esc(item["body"])}</p>{correction_notes(item)}<div class="story-source">{link(item["source"], item["sourceUrl"], cls="text-link", arrow=True)}<small>{story_label(item)} · {esc(item["sourceType"])}</small></div></article>'''


def latest_news():
    """The homepage news block: the newest story in full, then the next four as headlines."""
    lead, *rest = newest_stories()[:5]
    rows = "".join(f'''<li><a href="{story_route(item)}"><span class="story-meta"><span>{topic_names(item)}</span>{time_tag(item["date"], short=True)}</span><strong>{esc(item["title"])}</strong></a></li>''' for item in rest)
    return f'''<div class="news-front"><a class="news-lead block" data-tone="peri" href="{story_route(lead)}"><span class="story-meta"><span>{topic_names(lead)}</span>{time_tag(lead["date"])}</span><h3>{esc(lead["title"])}</h3><p>{esc(lead["body"])}</p><span class="news-lead-end"><span>{story_label(lead)} {esc(lead["source"])}</span><span class="circle-arrow" aria-hidden="true"><span class="arrow arrow-right"></span></span></span></a><ul class="news-rows" role="list">{rows}</ul></div>'''


def news():
    stories = newest_stories()
    last_updated = time_tag(DATA["updated"])
    filters = "".join(f'<button class="chip" type="button" data-filter="{key}" aria-pressed="{str(key == "all").lower()}">{label}</button>' for key, label in TOPICS.items())
    used = [name for name in NEWS_LABELS if any(story["label"] == name for story in stories)]
    label_text = ", ".join(f"<strong>{name}</strong> ({LABEL_SHORT[name]})" for name in used)
    return f'''{intro("/freakynews/", "News and culture", "Freaky<br><em>News.</em>", "A community-curated feed about gaming, tech, Malaysia and culture. Each summary links to its source and says whether it is confirmed or reported.", button("Follow on WhatsApp", platform_links("news"), "whatsapp", "whatsapp") + button("Editorial standards", "/editorial/"), '<div class="block-art stamp" aria-hidden="true"><div class="news-stamp"><span>Freaky</span><strong>News</strong></div></div>')}
    <section class="section" id="feed"><div id="how-it-works">{section_head("The feed", f"Last curated on {last_updated}. Every story carries a label. Labels used here: {label_text}. See the <a href=\"/editorial/#labels\">labels</a>.")}</div>
      <div id="news-controls" hidden><div class="filters" role="group" aria-label="Filter news by topic">{filters}</div><div class="search-row"><label for="news-search">Search stories</label><input id="news-search" type="search" autocomplete="off" placeholder="Title, topic or source"><span id="story-count" role="status"></span></div></div>
      <div class="story-grid" id="stories">{"".join(story_card(item, anchor=True) for item in stories)}</div>
      <div class="more-row"><button class="button button-plain" id="more-stories" type="button" hidden>Show more stories</button></div>
      <aside class="notice" id="no-stories" aria-labelledby="no-stories-title" hidden><div><h3 id="no-stories-title">No stories found</h3><p>Try another search or clear your filters.</p></div><button class="button button-plain" id="clear-news" type="button">Clear filters</button></aside>
    </section>
    <aside class="notice" id="tips" aria-labelledby="tips-title"><div><h2 id="tips-title">Got a tip or spotted a mistake?</h2><p>Send the link or screenshot, when it happened, and whether you want credit. We check every tip before posting, and reply to correction requests within 24 hours. You can also follow FreakyNews in a feed reader with our <a href="/freakynews/feed.xml">RSS feed</a>.</p></div><div class="actions">{button("Send a tip", "/contact/#tips")}{button("Request a correction", "/contact/#editorial")}</div></aside>
    <section class="section compact-prose" id="bm" lang="ms-MY"><h2>Tentang FreakyNews</h2><p>FreakyNews ialah suapan berita komuniti tentang permainan video, teknologi, Malaysia, hiburan dan sukan. Ringkasan berita ditulis dalam bahasa Inggeris, dan setiap satu mempunyai pautan ke sumber asalnya. Label <strong>Confirmed</strong> bermaksud disahkan oleh sumber rasmi, manakala <strong>Reported</strong> bermaksud dilaporkan oleh media tetapi belum kami sahkan sendiri.</p><p>Ada maklumat berita atau ternampak kesilapan? Gunakan <a href="/contact/#bm">saluran hubungan kami</a>. Editor membalas permintaan pembetulan dalam masa 24 jam. Lihat juga <a href="/editorial/#bm">piawaian editorial</a>.</p></section>'''


def related_stories(story, count=3):
    """The newest other stories that share a topic, topped up with the newest of the rest."""
    others = [item for item in newest_stories() if item is not story]
    topics = set(story_topics(story))
    return sorted(others, key=lambda item: not topics & set(story_topics(item)))[:count]


def story_page(story):
    """A story at its own address, so it can be sent to a group chat and opens with its own preview."""
    address = f"{PAGES_URL}{story_route(story)}"
    share = "https://wa.me/?text=" + quote(f"{story['title']}\n{address}", safe="")
    corrections = f'<div class="article-notes">{correction_notes(story)}</div>' if story.get("corrections") else ""
    return f'''<article data-label="{esc(story["label"])}">
      <header class="page-intro story-intro block" data-tone="peri"><p class="index"><a href="/freakynews/">FreakyNews</a> / {topic_names(story)}</p><h1>{esc(story["title"])}</h1><p class="story-line">{story_label(story)} {time_tag(story["date"])}</p></header>
      <div class="article-layout">
        <div class="article-body"><p>{esc(story["body"])}</p>{corrections}<div class="actions">{button(f"Read it at {story['source']}", story["sourceUrl"], "ink")}</div></div>
        <aside class="article-side" aria-label="About this story"><h2>{esc(story["label"])}</h2><p>{esc(NEWS_LABELS[story["label"]])}</p><p>Source: {esc(story["source"])}. {esc(story["sourceType"])}. This is our own short summary. <a href="/editorial/">How we work</a></p><p>Something wrong? <a href="/contact/#editorial">Request a correction</a>.</p></aside>
      </div>
    </article>
    <section class="notice" id="share" aria-labelledby="share-title"><div><h2 id="share-title">Send it to the group chat</h2><p>The link opens this story, not the whole feed.</p><span class="status-copy" role="status"></span></div><div class="actions">{button("Share on WhatsApp", share, "whatsapp", "whatsapp")}<button type="button" class="button button-plain" data-copy="{address}" hidden>Copy link</button></div></section>
    <section class="section">{section_head("More FreakyNews", "", link("All stories", "/freakynews/", cls="text-link", arrow=True))}<div class="story-grid">{"".join(story_card(item) for item in related_stories(story))}</div></section>'''


def story_summary(story, limit=155):
    """The first sentences of a story that fit in a search result or link preview."""
    if len(story["body"]) <= limit:
        return story["body"]
    return story["body"][:limit].rsplit(" ", 1)[0].rstrip(",;:. ") + "…"


def story_data(story):
    """Structured data: who published the summary, and the report it is based on."""
    organization = {"@type": "Organization", "@id": f"{PAGES_URL}/#organization", "name": SITE_NAME, "url": f"{PAGES_URL}/"}
    route = story_route(story)
    data = {"@type": "NewsArticle", "@id": f"{PAGES_URL}{route}#story", "headline": story["title"], "datePublished": story["date"],
            "description": story_summary(story), "image": f"{PAGES_URL}/assets/{story_picture(story)[0]}", "inLanguage": "en-MY",
            "articleSection": [TOPICS[key] for key in story_topics(story)], "mainEntityOfPage": {"@id": f"{PAGES_URL}{route}"},
            "author": organization, "publisher": organization,
            "isBasedOn": {"@type": "CreativeWork", "url": story["sourceUrl"], "publisher": {"@type": "Organization", "name": story["source"]}}}
    if story.get("corrections"):
        data["dateModified"] = story_changed(story)
    return data


def story_changed(story):
    return max([story["date"], *(note["date"] for note in story.get("corrections", []))])


def story_picture(story):
    """The link preview picture for the story's first topic, made by scripts/make_news_cards.cjs."""
    topic = story_topics(story)[0]
    return f"og-news-{topic}.png", f"FreakyNews, {TOPICS[topic]}"


def news_feed():
    """FreakyNews as RSS, for feed readers and apps that repost new stories."""
    items = "".join(f'''  <item><title>{esc(item["title"])}</title><link>{PAGES_URL}{story_route(item)}</link><guid>{PAGES_URL}{story_route(item)}</guid><pubDate>{format_datetime(datetime.fromisoformat(item["date"] + "T00:00:00+08:00"))}</pubDate><description>{esc(f"{item['body']} ({item['label']}. Source: {item['source']})")}</description></item>\n''' for item in newest_stories()[:20])
    return f'''<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
  <title>FreakyNews</title><link>{PAGES_URL}/freakynews/</link><description>Gaming, tech, Malaysia, sports and culture, from FN Squad.</description><language>en-MY</language>
  <atom:link href="{PAGES_URL}/freakynews/feed.xml" rel="self" type="application/rss+xml"/>
{items}</channel></rss>
'''


def help_page():
    topics = [
        ("Joining and updates", [
            ("I’m new. Where should I start?", f'<p>Start with the {link("FN Squad Discord", DISCORD, mark="discord")}. Read <code>#rules</code> first, then say hi. Your phone number isn’t shown to other members there. Check the {link("age requirements", DISCORD_AGE)} for your country.</p>'),
            ("Which WhatsApp group is the main one?", f'<p>{link("FreakyHomie", platform_links("main"), mark="whatsapp")} is the main FN Squad WhatsApp group. {GROUP_NOTE}</p>'),
            ("What is FN Wrapped?", '<p><a href="/wrapped/2026/">FN Wrapped 2025–26</a> is a look back at the squad’s year in our group chats, with stats, awards, squad lore and a soundtrack. After the last story you can look up your own Wrapped. Music previews load only if you turn sound on. See the <a href="/privacy/#wrapped-stats">privacy notice</a>.</p>'),
            ("Where do I follow announcements?", f'<p>Follow the {link("FreakyNews WhatsApp channel", platform_links("news"))} for news and {link("FN Squad Updates", platform_links("updates"))} for community announcements.</p>'),
            ("Why can’t I open the FN Squad WhatsApp channel?", '<p>Since <time datetime="2026-10-18">18 October 2026</time>, WhatsApp has closed the FN Squad channel for Belarus (+375) phone numbers after a copyright claim. It works everywhere else. If you are outside Belarus and still can’t open it, update WhatsApp and try the link again. See the <a href="/legal/#notices">service notice</a>.</p>'),
        ]),
        ("Website and app", [
            ("How do I use the website?", '<p>The <a href="/guide/">guide to FN Squad</a> shows what each group is for and what you can do on the website.</p>'),
            ("Can I install FN Squad on my phone or computer?", '<p>Yes. Your browser can add this website to your Home Screen, Start menu or Dock, so it opens like an app. Follow the <a href="/install/">install steps for your device</a>.</p>'),
        ]),
        ("Minecraft", [
            ("How do I join FN SMP?", '<p>Apply for the whitelist in Discord. The <a href="/fn-smp/#join">FN SMP joining guide</a> shows where to apply and where to get the connection details.</p>'),
        ]),
        ("FreakyNews", [
            ("How do I send FreakyNews a tip?", '<p>Use the <a href="/contact/#tips">tip contact</a> or message an editor. Say what happened, add a link or screenshot, say when it happened, and tell us whether you want credit or prefer to stay anonymous. Tips are checked before anything is posted.</p>'),
            ("How do I correct a FreakyNews story?", '<p>Use the <a href="/contact/#editorial">editorial contact</a> and include the story link, what needs correction and a source if available. Editors reply within 24 hours.</p>'),
            ("What do Confirmed and Reported mean?", '<p><strong>Confirmed</strong> means an official source or the company involved said it. <strong>Reported</strong> means a reputable outlet reports it and we have not confirmed it ourselves. See the <a href="/editorial/#labels">editorial labels</a>.</p>'),
        ]),
        ("Reports and privacy", [
            ("I’m under 16. Can I follow FN Squad?", '<p>You can read this website without an account. In Malaysia, Facebook, Instagram, TikTok and YouTube accounts are for people aged 16 and over, and under-16s can’t open new ones. See <a href="/community/#age">age and safety</a>.</p>'),
            ("An app or message asks me to prove my age. Is it real?", '<p>It might be. Facebook, Instagram, TikTok and YouTube are checking ages in Malaysia, with <time datetime="2027-03-31">31 March 2027</time> as the target finish. Open the app yourself and look for the request there. Don’t follow a link someone sent you, and never send your MyKad or a selfie to anyone in our groups. If the app hasn’t asked, you don’t need to do anything.</p>'),
            ("How do I report bullying, a scam or unsafe behaviour?", '<p>Contact a moderator privately. The <a href="/community/#report">reporting guide</a> explains what to include and what to redact. Reports are confidential.</p>'),
            ("I’ve been scammed. What do I do?", f'<p>Call the {link("National Scam Response Centre", NSRC)} on <a href="tel:997">997</a> straight away, at any hour, then your bank. Keep every message, receipt and account number. If it happened in one of our groups, tell an admin privately too.</p>'),
            ("I need help right now. Who can I contact?", f'<p>In an emergency, call <strong>999</strong>. For free, confidential emotional support at any hour, call {link("Befrienders KL", BEFRIENDERS)} on <a href="tel:+60376272929">03-7627 2929</a>. For abuse, neglect or harassment, call {link("Talian Kasih", TALIAN_KASIH)} on <a href="tel:15999">15999</a>. The Ministry of Health’s mental health line, Talian HEAL, is <a href="tel:15555">15555</a>, from 8:00 AM to midnight. You can also tell an admin privately.</p>'),
            ("How can I request access, correction or deletion of my data?", '<p>See <a href="/privacy/#choices">privacy requests</a> for the contact route and the information to include.</p>'),
        ]),
    ]
    topic_sections = "".join(f'<section class="section" id="{key}">{section_head(title)}{faq(questions)}</section>' for key, (title, questions) in zip(("joining", "website", "minecraft", "news", "safety"), topics))
    return f'''{intro("/help/", "Support", "Help centre", "Find out where to join, how to apply for FN SMP, and who to contact when something goes wrong.", button("How to use FN Squad", "/guide/", "ink") + button("Contact FN Squad", "/contact/"))}
    <div id="help-topics">{topic_sections}</div>
    <section class="notice" id="bm" lang="ms-MY"><div><h2>Bantuan dalam Bahasa Melayu</h2><p>Gunakan <a href="/community/#official-links">direktori rasmi</a> untuk menyertai komuniti. Untuk pertanyaan atau bantuan, gunakan <a href="/contact/#bm">saluran hubungan FN Squad</a>. Dalam kecemasan, hubungi 999. Untuk sokongan emosi 24 jam, hubungi Befrienders KL di 03-7627 2929, dan untuk penderaan atau gangguan, hubungi Talian Kasih di 15999. Jika wang anda hilang akibat scam, hubungi 997 dengan segera. Lihat <a href="/community/#bm">peraturan dan keselamatan komuniti</a>.</p></div></section>'''


def ui(name):
    """One of the site's own button pictures (static/assets/ui-NAME.svg), drawn like the button to look for on screen."""
    return f'<span class="key" aria-hidden="true"><svg width="24" height="24"><use href="/assets/icons.svg#ui-{name}"/></svg></span>'


def picture_steps(items):
    return '<ol class="steps steps-four">' + "".join(f"<li>{ui(picture)}<h3>{title}</h3><p>{text}</p></li>" for picture, title, text in items) + "</ol>"


def guide():
    # What a visitor wants to do, and the page that does it.
    tasks = [
        ("Join the squad", "Every official Discord, WhatsApp and social link in one list.", "/community/#official-links"),
        ("Read the latest news", "FreakyNews has topic buttons and a search box. Every story links to its source.", "/freakynews/"),
        ("Play Minecraft with us", "How to apply for the FN SMP whitelist, plus the server rules.", "/fn-smp/#join"),
        ("See our year in chats", "FN Wrapped turns our group chats into stories you tap through.", "/wrapped/"),
        ("Race at Sepang", "FN Grand Prix is a 2D race game on the real circuit, where you chase lap records set there by real drivers.", "/fngp/"),
        ("Know the rules", "House rules, age advice, and how strikes and appeals work.", "/community/#rules"),
        ("Report a problem", "What to send, who to send it to, and what to leave out.", "/community/#report"),
        ("Send a tip or email us", "Pick a topic and your email app opens with the subject filled in.", "/contact/"),
        ("Meet the team", "Who runs FN Squad, and how this website started.", "/about/"),
        ("Put FN Squad on your phone", "Add the website to your Home Screen so it opens like an app.", "/install/"),
    ]
    task_cards = "".join(f'<a class="shortcut shortcut-text{" after-game" if UNTIL_GAME and url == "/fngp/" else ""}" href="{url}"><span><strong>{title}</strong><small>{text}</small></span><span class="arrow arrow-right" aria-hidden="true"></span></a>' for title, text, url in tasks)
    places = [
        ("FN Squad Discord", "Discord server", "Start here. Meet people, chat, and apply for FN SMP. Other members don’t see your phone number.", "Open Discord", platform_links("discord")),
        ("FreakyHomie", "WhatsApp group", f"The main WhatsApp chat, for talking about anything within the rules. {GROUP_NOTE}", "Open the group", platform_links("main")),
        ("FN SMP", "WhatsApp group", f"Chat about our Minecraft server. To play, apply in Discord first. {GROUP_NOTE}", "Open the group", platform_links("smp")),
        ("FreakyNews", "WhatsApp channel", f"News and culture updates to read and react to. A channel is not a group chat, and {link('other followers can’t see your number', WHATSAPP_CHANNELS)}.", "Follow the channel", platform_links("news")),
        ("FN Squad Updates", "WhatsApp channel", "Announcements from the team. Follow this one if you only want the important things.", "Follow the channel", platform_links("updates")),
    ]
    place_cards = "".join(f'<article class="contact-card">{space_logo(title)}<span class="meta-label">{app_badge(kind.split()[0].lower())}{kind}</span><h3>{title}</h3><p>{text}</p>{link(cta, url, cls="text-link", arrow=True)}</article>' for title, kind, text, cta, url in places)
    return f'''{intro("/guide/", "Guide", "How to use<br><em>FN Squad.</em>", "New here, or just lost? This page shows where to join, what each group is for, and how everything on the website works.", button("Install the web app", "/install/", "ink") + button("I want to…", "#website"))}
    <section class="section" id="start">{section_head("Your first five minutes")}
      <ol class="steps"><li><h3>Join Discord</h3><p>Open the {link("FN Squad server", DISCORD)}, read <code>#rules</code>, then say hi. Check the {link("age requirements", DISCORD_AGE)} first.</p></li><li><h3>Follow the updates</h3><p>Follow {link("FN Squad Updates", platform_links("updates"))} on WhatsApp for announcements, and {link("FreakyNews", platform_links("news"))} for news.</p></li><li><h3>Keep the website close</h3><p><a href="/install/">Add FN Squad to your Home Screen</a>. It takes under a minute and it’s free.</p></li></ol>
    </section>
    <section class="section" id="places">{section_head("Which group is for what", "You don’t need to join them all. Pick the ones you’ll use.")}<div class="contact-grid">{place_cards}</div></section>
    <section class="section" id="website">{section_head("I want to…", "Tap what you’re looking for.")}<div class="shortcut-grid">{task_cards}</div></section>
    <section class="section" id="tips">{section_head("Website tips")}
      {faq([
          ("Where is the menu?", "<p>On a computer, the links are at the top of every page. On a phone, tap the three lines at the top right. Every page also has the full list of links at the bottom.</p>"),
          ("How do I switch between light and dark?", "<p>Tap the half-filled circle at the top of any page. The website starts with your device’s own setting, then remembers your choice in that browser.</p>"),
          ("How do I find a FreakyNews story?", '<p>Open <a href="/freakynews/#feed">the feed</a>, tap a topic such as Gaming or Malaysia, or type in the search box. You can use both together. Tap a headline to open the story’s own page, where you can send it to WhatsApp or copy its link. Tap the source to read the original.</p>'),
          ("What do Confirmed and Reported mean?", '<p><strong>Confirmed</strong> means an official source or the company involved said it. <strong>Reported</strong> means a reputable outlet reports it and we have not confirmed it ourselves. See the <a href="/editorial/#labels">editorial labels</a>.</p>'),
          ("Do I need an account?", '<p>No. The website has no sign-up or login. Discord, WhatsApp and the other apps have their own accounts.</p>'),
          ("How do I stop my visits being counted?", '<p>We count visits without names or cookies. To turn that off, open <a href="/privacy/#visit-stats">Visit counts</a> and press “Don’t count my visits”. Do it once in each browser you use.</p>'),
      ])}
    </section>
    <section class="section" id="wrapped">{section_head("How FN Wrapped works", "Our year in the group chats, told as full-screen stories.", link("Open FN Wrapped", "/wrapped/", cls="text-link", arrow=True))}
      <ol class="steps"><li><h3>Press Start</h3><p>Choose <strong>Start with sound</strong> for a song on each story, or <strong>Start without sound</strong>. With sound on, the previews come from Apple.</p></li><li><h3>Move through it</h3><p>Tap <strong>Next</strong> or the right side of the screen. Tap the left side to go back. On a computer, scroll or use the arrow keys.</p></li><li><h3>See more, then share</h3><p>Tap <strong>More</strong> for the details behind a story. Near the end, <strong>Save image</strong> keeps your summary card.</p></li><li><h3>Find your own</h3><p>After the last story, tap <strong>Now find your own Wrapped</strong> and type any name you go by. You get your own stories, your lore and a card to share.</p></li></ol>
      {faq([
          ("Can I jump to one story?", "<p>Yes. Tap the arrow at the top left to see every story, then pick one. <strong>Auto-play</strong> is there too, if you want it to move by itself.</p>"),
          ("Why can’t it find me, or why is a story missing a number?", "<p>The search only knows members named in FN Wrapped. If you are not in it and want to be, ask an admin. When someone has too few messages for a fair answer, the story says so and gives the reason.</p>"),
          ("Can I take my name out of it?", f'<p>Yes. Email {link(EMAIL, email("Remove me from FN Wrapped"))} or ask an admin. See the <a href="/privacy/#wrapped-stats">FN Wrapped privacy notice</a>.</p>'),
      ])}
    </section>
    <aside class="notice" id="stay-safe" aria-labelledby="stay-safe-title"><div><h2 id="stay-safe-title">Stay safe</h2><p>Use the links on this website, not ones a stranger sends you. FN Squad staff will never ask for your password, login code or payment details. If something feels wrong, tell an admin privately. In an emergency, call 999.</p></div><div class="actions">{button("How to report", "/community/#report")}{button("Help centre", "/help/")}</div></aside>
    <section class="section prose compact-prose" id="bm" lang="ms-MY"><h2>Cara menggunakan FN Squad</h2>
      <ol><li><strong>Sertai Discord.</strong> Buka {link("pelayan FN Squad", DISCORD)}, baca <code>#rules</code>, kemudian tegur kami.</li><li><strong>Ikuti saluran WhatsApp.</strong> {link("FN Squad Updates", platform_links("updates"))} untuk pengumuman dan {link("FreakyNews", platform_links("news"))} untuk berita.</li><li><strong>Pasang laman ini pada telefon.</strong> Lihat <a href="/install/#bm">panduan pemasangan</a>.</li></ol>
      <p>FreakyHomie ialah kumpulan WhatsApp utama, dan kumpulan FN SMP adalah untuk pemain Minecraft. Ahli lain dalam kumpulan WhatsApp boleh melihat nombor telefon anda. Untuk bermain dalam FN SMP, <a href="/fn-smp/#join">mohon melalui Discord</a> dahulu.</p>
      <p>Untuk mencari berita, buka <a href="/freakynews/">FreakyNews</a> dan gunakan butang topik atau kotak carian. Kakitangan FN Squad tidak akan meminta kata laluan, kod log masuk atau butiran pembayaran anda. Jika ada masalah, beritahu pentadbir secara peribadi. Dalam kecemasan, hubungi 999.</p>
    </section>'''


INSTALL_DEVICES = {"iphone": "iPhone and iPad", "android": "Android", "windows": "Windows", "mac": "Mac"}


def install():
    """How to add the site to a device. Browser menus change often: recheck the steps against each maker's help page."""
    chips = "".join(f'<button class="chip" type="button" data-device="{key}" aria-pressed="{str(key == "all").lower()}">{name}</button>' for key, name in {**INSTALL_DEVICES, "all": "Show all"}.items())
    iphone = picture_steps([
        ("lines", "Open the Safari menu", "Open this page in Safari. Tap the <strong>three lines</strong> on the left of the address bar. On iOS 26, tap the <strong>three dots</strong> on the right."),
        ("share", "Tap Share", "It’s the square with an arrow pointing up. If you already see it in Safari’s bar, as on older iPhones, start here."),
        ("add", "Tap Add to Home Screen", "Can’t see it? Tap <strong>View More</strong> or scroll down the list."),
        ("check", "Tap Add", "Keep <strong>Open as Web App</strong> on if you see it, then tap <strong>Add</strong>. The FN icon is now on your Home Screen."),
    ])
    android = picture_steps([
        ("dots-v", "Open the Chrome menu", "Open this page in Chrome. Tap the <strong>three dots</strong> at the top right."),
        ("add", "Tap Install", "Tap <strong>Install and create shortcut</strong>, then <strong>Install</strong>. Older versions say <strong>Add to Home screen</strong> or <strong>Install app</strong>."),
        ("check", "Confirm", "Tap <strong>Install</strong> again if Chrome asks. FN Squad appears with your other apps."),
    ])
    windows = picture_steps([
        ("dots", "Open the Edge menu", "Open this page in Microsoft Edge. Select the <strong>three dots</strong> at the top right."),
        ("install", "Find Install", "Select <strong>More tools</strong>, <strong>Apps</strong>, then <strong>Install this site as an app</strong>."),
        ("check", "Confirm", "Select <strong>Install</strong>. FN Squad opens in its own window, and you can find it in the Start menu."),
    ])
    mac = picture_steps([
        ("share", "Open the Share menu", "Open this page in Safari. Click <strong>Share</strong> in the toolbar, or <strong>File</strong> in the menu bar."),
        ("add", "Click Add to Dock", "This needs macOS Sonoma 14 or newer."),
        ("check", "Click Add", "FN Squad is now in your Dock. You can also find it with Spotlight."),
    ])
    more = {
        "iphone": [
            ("I use Chrome on my iPhone", "<p>Tap the <strong>Share</strong> button in the address bar, then <strong>Add to Home Screen</strong>, then <strong>Add</strong>. If it isn’t there, use Safari.</p>"),
            ("I’m on an iPad", "<p>In Safari, tap <strong>Share</strong> at the top of the screen, then <strong>Add to Home Screen</strong>. If it isn’t in the list, tap <strong>View More</strong>. Then tap <strong>Add</strong>.</p>"),
            ("Add to Home Screen isn’t in the list", "<p>Scroll to the end of the list, tap <strong>Edit Actions</strong> and add it. If there is no such list at all, you may be inside another app’s browser. Copy this page’s address and open it in Safari.</p>"),
            ("How do I remove it?", "<p>Press and hold the FN Squad icon, then choose the option to delete it.</p>"),
        ],
        "android": [
            ("I use Samsung’s browser", "<p>Tap the install icon in the address bar if you see one. If not, open the menu (three lines), tap <strong>Add page to</strong>, then <strong>Home screen</strong>.</p>"),
            ("I use Firefox", "<p>Tap the three dots, tap <strong>Install</strong>, then <strong>Add automatically</strong>.</p>"),
            ("How do I remove it?", "<p>Open your phone’s <strong>Settings</strong>, tap <strong>Apps</strong>, find FN Squad and tap <strong>Uninstall</strong>.</p>"),
        ],
        "windows": [
            ("I use Chrome, or a Chromebook", "<p>Select the three dots, then <strong>Cast, save, and share</strong>, then <strong>Install page as app</strong>. This also works in Chrome on a Mac.</p>"),
            ("How do I remove it?", "<p>In Edge, open <code>edge://apps</code>, select <strong>Details</strong> on FN Squad, then <strong>Uninstall</strong>. In Chrome, open the app, select its three dots, then <strong>Uninstall FN Squad</strong>.</p>"),
        ],
        "mac": [
            ("I have an older Mac", "<p>Use Chrome. Click the three dots, then <strong>Cast, save, and share</strong>, then <strong>Install page as app</strong>.</p>"),
            ("How do I remove it?", "<p>In Finder, choose <strong>Go</strong>, then <strong>Home</strong>. Open the <strong>Applications</strong> folder there and drag FN Squad to the Bin.</p>"),
        ],
    }
    browsers = {"iphone": "With Safari, on iOS 26 or 27.", "android": "With Chrome.", "windows": "With Microsoft Edge, which is already on your PC.", "mac": "With Safari."}
    devices = "".join(f'<section class="section device" id="{key}" data-device-steps="{key}">{section_head(name, browsers[key])}{steps}{faq(more[key])}</section>'
                      for (key, name), steps in zip(INSTALL_DEVICES.items(), (iphone, android, windows, mac)))
    tiles = "<i></i>" * 5
    art = f'<div class="block-art home-screen" aria-hidden="true"><div>{tiles}<span><img src="/assets/fn-icon-192.png" width="64" height="64" alt="">FN Squad</span><i></i><i></i></div></div>'
    return f'''{intro("/install/", "Web app", "Install<br><em>FN Squad.</em>", "Put the FN Squad website on your phone or computer. It gets its own icon and opens full screen, like an app. It’s free and there is no file to download.", button("Show me how", "#steps", "ink") + button("How to use FN Squad", "/guide/"), art)}
    <aside class="notice" id="install-now" aria-labelledby="install-now-title" hidden><div><h2 id="install-now-title">Your browser can do it for you</h2><p id="install-now-text">Press the button, then confirm. No other steps needed.</p><span class="status-copy" role="status"></span></div><button class="button button-ink" id="install-button" type="button">Install FN Squad</button></aside>
    <div id="steps"><div id="device-controls" hidden><p class="meta-label" id="device-label">Choose your device</p><div class="filters" role="group" aria-labelledby="device-label">{chips}</div></div>{devices}</div>
    <aside class="notice" id="other-apps" aria-labelledby="other-apps-title"><div><h2 id="other-apps-title">Opened this inside another app?</h2><p>Links tapped in Instagram, TikTok or Facebook can open in that app’s own browser, which may not be able to install websites. Copy the address and paste it into Safari or Chrome.</p><p><code>{PAGES_URL.removeprefix("https://")}/install/</code></p><span class="status-copy" role="status"></span></div><button type="button" class="button button-plain" data-copy="{PAGES_URL}/install/" hidden>Copy address</button></aside>
    <section class="section" id="faq">{section_head("Good to know")}
      {faq([
          ("Is this on the App Store or Google Play?", "<p>No. It’s this website, added to your device by your browser. We don’t have an APK or any other install file. If someone sends you one, don’t open it, and tell an admin.</p>"),
          ("Does it update by itself?", "<p>Yes. It opens the live website, so you always see the latest version.</p>"),
          ("Does it work without internet?", "<p>No. You need a connection, the same as in your browser.</p>"),
          ("Will it send me notifications?", f'<p>No. For announcements on your phone, follow {link("FN Squad Updates", platform_links("updates"))} on WhatsApp and turn on the channel’s notifications.</p>'),
          ("What can it see on my phone?", '<p>Nothing more than the website can. It doesn’t ask for your contacts, photos or location. The <a href="/privacy/">privacy notice</a> covers both.</p>'),
          ("Is there a shortcut to FreakyNews?", "<p>On Android and Windows, press and hold (or right-click) the FN Squad icon to jump straight to FreakyNews, FN SMP, Community or FN Wrapped.</p>"),
          ("The steps don’t match my screen", '<p>Browsers move their buttons around when they update. Look for a menu or Share button, then for words like <strong>Add to Home Screen</strong> or <strong>Install</strong>. Still stuck? Ask in Discord or <a href="/contact/">contact us</a>, and say which phone and browser you use.</p>'),
      ])}
    </section>
    <section class="section prose compact-prose" id="bm" lang="ms-MY"><h2>Pasang FN Squad</h2>
      <p>Anda boleh meletakkan laman FN Squad pada telefon atau komputer supaya ia dibuka seperti aplikasi. Ia percuma dan tiada fail untuk dimuat turun. Nama butang di bawah adalah dalam bahasa Inggeris; peranti anda mungkin menunjukkannya dalam bahasa lain.</p>
      <h3>iPhone (Safari)</h3><p>Ketik tiga garis di sebelah kiri bar alamat (tiga titik pada iOS 26), kemudian <strong>Share</strong>, <strong>Add to Home Screen</strong> dan <strong>Add</strong>. Jika tidak kelihatan, ketik <strong>View More</strong>.</p>
      <h3>Android (Chrome)</h3><p>Ketik tiga titik di penjuru atas kanan, kemudian <strong>Install and create shortcut</strong> dan <strong>Install</strong>.</p>
      <h3>Windows (Microsoft Edge)</h3><p>Pilih tiga titik, kemudian <strong>More tools</strong>, <strong>Apps</strong> dan <strong>Install this site as an app</strong>.</p>
      <h3>Mac (Safari)</h3><p>Klik <strong>File</strong>, kemudian <strong>Add to Dock</strong> dan <strong>Add</strong>.</p>
      <p>Jika anda membuka halaman ini dari Instagram, TikTok atau Facebook, salin alamatnya dan buka dalam Safari atau Chrome. FN Squad tidak mempunyai fail APK. Jangan buka fail sebegitu jika ada orang menghantarnya.</p>
    </section>'''


def contact():
    options = [
        ("general", "General enquiries", "Ask about the community or its projects.", "General enquiry"),
        ("collaboration", "Collaborations", "Share an idea for a creator project or partnership.", "Collaboration and partnership"),
        ("tips", "FreakyNews tips", "Say what happened, add a link or screenshot and when it happened, and whether you want credit. You can stay anonymous.", "FreakyNews tip"),
        ("editorial", "Editorial & copyright", "Include the story link and explain the issue. Editors reply within 24 hours.", "FreakyNews correction or copyright"),
        ("privacy", "Privacy & personal data", "Request access, a correction or deletion.", "Privacy or personal data request"),
    ]
    cards = "".join(f'<article class="contact-card" id="{key}"><h3>{esc(title)}</h3><p>{desc}</p>{link("Open email draft", email(subject), cls="text-link", arrow=True)}</article>' for key, title, desc, subject in options)
    return f'''{intro("/contact/", "Support", "Contact<br><em>FN Squad.</em>", "Email the team directly or choose a topic to open a draft with a subject line.")}
    <section class="notice email-notice"><div><h2>Official inbox</h2><p>{link(EMAIL, email())}</p></div><div class="actions">{button("Open email", email(), "ink")}<button type="button" class="button button-plain" data-copy="{EMAIL}" hidden>Copy address</button></div><span class="status-copy" role="status"></span></section>
    <section class="section">{section_head("Choose a topic")}<div class="contact-grid">{cards}</div></section>
    <section class="notice" id="safety"><div><h2>Community reports</h2><p>Contact an admin or moderator privately and redact unrelated information from evidence. In an emergency, call 999.</p></div>{button("Reporting instructions", "/community/#report")}</section>
    <p class="subtle">FN Squad staff will never ask for your password or payment details. Report anyone who does.</p>
    <section class="section compact-prose" id="bm" lang="ms-MY"><h2>Hubungi FN Squad</h2><p>Hantar pertanyaan, maklumat berita (tip) untuk FreakyNews atau permohonan pembetulan ke {link(EMAIL, email())}. Untuk melaporkan isu keselamatan dalam komuniti, hubungi pentadbir atau moderator secara peribadi. Kakitangan FN Squad tidak akan meminta kata laluan atau butiran pembayaran anda.</p></section>'''


def about():
    team = [
        ("Faiz", "Ares / Tron:Ares", "Founder, Owner & CEO", "Guides the squad’s direction, identity and community projects."),
        ("Harkesh", "Prometheus", "Co-Owner, Co-Founder & Creative Director", "Leads the visual identity and creative direction."),
        ("Asyraf", "Hera", "Finance & Marketing", "Coordinates finance, marketing and partnership enquiries."),
        ("Firas", "Daredevil", "Producer / Director", "Organises productions, scheduling and creative workflows."),
    ]
    cards = "".join(f'<article class="contact-card member"><span class="initial" aria-hidden="true">{title[0]}</span><span class="meta-label">{esc(alias)}</span><h3>{title}</h3><strong>{esc(role)}</strong><p>{description}</p></article>' for title, alias, role, description in team)
    return f'''{intro("/about/", "About FN Squad", "Meet the<br><em>squad.</em>", "We’re an independent Malaysian creator and gaming community. Our projects bring together Minecraft, news, culture and the people who make them happen.", button("Contact the team", "/contact/", "ink") + button("Website history", "#origins"), '<div class="block-art" aria-hidden="true"><img width="668" height="412" src="/assets/fn-hero.webp" alt=""><div class="tags"><span>FN SQUAD</span><span>MY</span></div></div>')}
    <section class="section" id="the-four">{section_head("The team")}<div class="team-grid">{cards}</div></section>
    <section class="section" id="origins" aria-labelledby="history-title">
      <div class="section-heading"><div><h2 id="history-title">How this site was built</h2></div></div>
      <ol class="site-history" role="list">
        <li>
          <div><span class="meta-label">Original Era archive</span>
          <h3>From a gaming homepage</h3></div>
          <div><p>The archive repository’s first commit dates to <time datetime="2024-09">September 2024</time>. The <time datetime="2026-04">April 2026</time> snapshot shows the site’s dark gaming layout, animated FN branding, Minecraft server pages and feedback page.</p>
          <p>The archive retains its historical wording and artwork. Use the <a href="/fn-smp/#join">current FN SMP guide</a> for joining and connection information.</p>
          <div class="history-links">{link("Browse the archive", ARCHIVE, cls="text-link", arrow=True)}{link("Commit history", ARCHIVE_HISTORY, cls="text-link", arrow=True)}</div></div>
        </li>
        <li>
          <div><span class="meta-label">Previous FN Squad website</span>
          <h3>Into a community hub</h3></div>
          <div><p>The previous website’s GitHub repository began in <time datetime="2026-10">October 2026</time>. It brought FreakyNews, FN SMP and community links together under the FN Squad name, using the monochrome FN identity, light and dark modes, and a frosted, floating menu.</p>
          <p>The following updates added cleaner URLs, an official links directory and source links for FreakyNews.</p>
          <div class="history-links">{link("Explore the previous repository", PREVIOUS_SOURCE, cls="text-link", arrow=True)}</div></div>
        </li>
        <li>
          <div><span class="meta-label">V2 · Current official website</span>
          <h3>A clearer way to explore</h3></div>
          <div><p>All four leaders agreed to use V2 as the sole official FN Squad website, confirmed on <time datetime="2026-11-17">17 November 2026</time>. The earlier websites remain available as historical archives.</p>
          <p>V2 first launched with a frosted Liquid Glass header. It reworked the mobile menu and social directory, with clearer paths to news, Minecraft and community help.</p>
          <p>FreakyNews search and topic filters run in the browser. Saved links to the old page URLs lead to the new pages.</p>
          <p>In <time datetime="2026-12">December 2026</time>, V2 added <a href="/wrapped/2026/">FN Wrapped 2025–26</a>, a look back at the squad’s year where members can look up their own Wrapped, and a Squad updates section on the homepage. Later that month the whole site was redesigned to match FN Wrapped: lime, periwinkle and mist colour blocks, black highlight bars on headlines, numbered sections, and a dark header and footer. Dates and times are written the Malaysian way, such as 29 December 2026 and 10:00 PM.</p>
          <p>Every FreakyNews story also got its own page to share.</p><p{UNTIL_GAME}>V2 gained its first game too, <a href="/fngp/">FN Grand Prix</a>.</p>
          <div class="history-links">{link("Explore the V2 repository", PUBLIC_SOURCE, cls="text-link", arrow=True)}{link("Explore FreakyNews", "/freakynews/", cls="text-link", arrow=True)}{link("See official community links", "/community/#official-links", cls="text-link", arrow=True)}</div></div>
        </li>
      </ol>
      <aside class="craft-notes" aria-labelledby="craft-title"><h3 id="craft-title">Under the hood</h3><p>A small Python build script generates the static HTML from shared templates. One shared stylesheet holds the design system: colour, type and spacing tokens, flat cards and an A4 print layout. JavaScript handles the menu, theme switch and news filters. Fonts and logos are served with the site, and the public build is packaged for GitHub Pages.</p></aside>
    </section>
    <section class="section compact-prose" id="bm" lang="ms-MY"><h2>Mengenali FN Squad</h2><p>FN Squad ialah komuniti permainan video dan kumpulan pencipta kandungan bebas yang berpangkalan di Malaysia. Kami mengendalikan FN SMP dan FreakyNews serta berhubung melalui WhatsApp dan Discord.</p><p>Laman asal bermula sebagai laman permainan. Kini, FN Squad menghimpunkan FreakyNews, FN SMP dan pautan komuniti dalam reka bentuk blok warna yang sepadan dengan FN Wrapped. {link("Lihat arkib laman asal", ARCHIVE)}.</p></section>'''


def privacy():
    hosting = (f'<p>GitHub Pages hosts the public FN Squad site and records visitor IP addresses for security. '
               f'See {link("GitHub Pages data collection", GITHUB_PRIVACY)}.</p>')
    hosting_ms = (f'<p>GitHub Pages mengehoskan laman awam FN Squad dan merekodkan alamat IP untuk tujuan keselamatan. '
                  f'Rujuk {link("maklumat GitHub Pages", GITHUB_PRIVACY)}.</p>')
    return document("/privacy/", "Privacy notice", f"How FN Squad handles information on this website and in our community spaces. Last updated {show_date(PRIVACY_UPDATED)}.", [
        ("who", "Who we are", f'''<p>FN Squad is an independent creator and gaming community based in Malaysia, run by the leadership team on the <a href="/about/">About page</a>. It is a community, not a registered company. We have not yet appointed a dedicated privacy officer, so privacy questions and requests go to the official inbox, {link(EMAIL, email("Privacy or personal data request"))}, which the leadership team reads.</p>'''),
        ("website", "Website visits", f'''<p>The website itself has no registration or upload forms, advertising trackers or social embeds. We count visits as described in <a href="#visit-stats">Visit counts</a>. Site search and FreakyNews search run in your browser, and the words you type are never sent to us.</p>
        <p>Your browser saves your appearance choice under <code>fn-theme</code>. It is a functional setting, not a tracking or advertising cookie. Clear the site’s browser data to remove it.</p>
        <p>The race game <a href="/fngp/">FN Grand Prix</a> saves your settings and best laps in your browser, under names that start with <code>fngp</code>. {'They stay on your device unless you save a username. See <a href="#leaderboard">FN Grand Prix leaderboard</a>.' if GAME_BOARD else 'They stay on your device and are never sent to us.'} Clearing the site’s browser data removes them from your device.</p>
        {hosting}'''),
        *([("leaderboard", "FN Grand Prix leaderboard", f'''<p>Adding a username in <a href="/fngp/">FN Grand Prix</a> is optional. If you save one, the game puts it on a leaderboard that anyone can see, with your best dry and storm laps, the driving help you used, how many laps you have driven and when it last changed. Don’t use your real name, phone number or school. If you’re under 18, ask a parent or guardian before you save one. The game refuses names that are rude, look like a phone or ID number, or sound like staff.</p>
        <p>The leaderboard is kept in Google Firebase, in Singapore. Your browser contacts it only after you save a username or open the leaderboard. Google then receives your IP address, and gives each username a random sign-in code so only your browser can change it. We don’t ask for an email address or password. {link("Firebase privacy information", FIREBASE_PRIVACY, arrow=True)}</p>
        <p><strong>To take your name off:</strong> open the leaderboard and choose Remove. If you have cleared your browser’s data or changed device, email {link(EMAIL, email("Remove me from the FN Grand Prix leaderboard"))}. We may also remove names that break the community rules. If you see a rude name, or one that gives away someone’s details, {link("report it", email("FN Grand Prix leaderboard name"))}.</p>''')] if GAME_BOARD else []),
        ("visit-stats", "Visit counts", f'''<p>We count visits to learn which pages and features people use. A service called Umami does the counting. It sets no cookies, and we don’t send it your name, phone number, account or anything you type. We don’t use the counts for advertising or sell them.</p>
        <p>When you visit, your browser sends Umami:</p>
        <ul><li>the page you open and the page or site you came from;</li><li>your browser language, screen size and browser type;</li><li>what you use: links to other sites, FreakyNews topics, whether you searched (not the words), questions you open, the theme button and copy buttons;</li><li>in FN Wrapped, whether you started it with sound, the stories you reach, the extra details you open, songs you pick, player buttons you press, whether the name search found someone (never the name), and whether you save or share it; and</li><li>roughly how long you stayed and how far you read.</li></ul>
        <p>Like any website, Umami receives your IP address. It uses it to estimate your country, region and city, and to make a scrambled visitor code that groups one visitor’s actions together. Umami says it does not save the address with the counts, though it may appear in security logs. We see activity by code, not by name. We don’t count anything you open or click in the safety, reporting and support sections, or links to helplines and complaint bodies.</p>
        <p>Only one member of the leadership team has the sign-in for these counts. {link("Umami privacy policy", UMAMI_PRIVACY, arrow=True)}</p>
        <p><strong>Your choice:</strong> visits are not counted if your browser sends a Global Privacy Control or Do Not Track signal. You can also turn counting off here. That saves a setting called <code>fn-stats</code> in this browser and covers FN Wrapped too.</p>
        <p><button class="button button-plain" id="stats-toggle" type="button" hidden>Don’t count my visits</button></p><p id="stats-status" role="status"></p>'''),
        ("wrapped-stats", "FN Wrapped stats", f'''<p><a href="/wrapped/">FN Wrapped</a> is built from exports of FN Squad’s own WhatsApp groups, its Instagram and TikTok group chats and its Discord server. Discord counts include the FN SMP Minecraft chat that is mirrored there, but not bots, the server console or the moderator-only channel. One-to-one chats are never counted. It shows counts for each app separately and then added together, such as messages per month, per hour, per chat and per named member each month, plus the most-used words and emoji added up across everyone. It also shows how many messages mention topics such as Formula 1 or study, who mentions each topic most, and a few dates when something happened, such as a race day or a group vote, and a few FN SMP game totals, such as deaths and advancements, with the member who had the most. It also retells a few squad events, with short quotes from our WhatsApp groups. It does not publish private group messages, one-to-one chats, phone numbers or photos.</p>
        <p><strong>Your own Wrapped:</strong> after the last story, anyone with the link can type a member’s name and see that member’s own stats: messages per app and per month, their first message date and biggest day, their busiest hour, a few words and the emoji they use most, the topic they mention most, who usually speaks after them, a made-up character title, a few moments or short quotes from our main WhatsApp group, and songs we picked to match. Most of these leave out Discord. Words, emoji and topics also leave out private groups. The people in the search are the members already named on the page, plus members who agreed to be added. The search runs in your browser: what you type is not sent to us or saved. Like the rest of the page, the numbers behind it are in the page’s public source code.</p>
        <p>The most active members are named by the display name they use in the groups. Contacts saved only as a phone number are counted in totals but never named. Messages in private groups, such as the staff group, count towards the totals and overall stats, but are left out of the topics and dates. The page is not listed in search engines. Each edition stays online at its own address after a new one comes out.</p>
        <p>To have your name taken out of FN Wrapped, email {link(EMAIL, email("Remove me from FN Wrapped"))} or ask an admin. This covers past editions too. Your messages then count only in the totals.</p>'''),
        ("wrapped", "FN Wrapped music previews", f'''<p>The optional <a href="/wrapped/">FN Wrapped</a> page loads no music or artwork until you start it with sound, turn sound on or pick a song. After that, your browser asks Apple’s iTunes Search service for 30-second previews and artwork for the songs on the page, so Apple receives your IP address and those song searches. {link("Apple privacy policy", APPLE_PRIVACY, arrow=True)}</p>
        <p>The page stores nothing in your browser. To look through it without contacting Apple, choose Start without sound and leave sound off. <a href="#visit-stats">Visit counts</a> work separately.</p>'''),
        ("community-data", "What we use information for", '''<p>In our community spaces, staff may see the names or handles, phone numbers (on WhatsApp), messages and Minecraft usernames that those platforms show to group admins. We use information only to:</p>
        <ul><li>run the community and its groups, and add or remove members;</li><li>keep members safe and enforce the rules, including reports, strikes and appeals;</li><li>run FN SMP, including whitelist applications and server logs that may include IP addresses;</li><li>check FreakyNews tips and stories before publishing;</li><li>answer enquiries and privacy requests; and</li><li>respond to a lawful request from a platform or authority.</li></ul>
        <p><strong>Where it comes from:</strong> you, the platform you use to talk to us, and people who send us reports or tips.</p>
        <p><strong>Do you have to give it?</strong> No. You can read this website without telling us anything about yourself, and joining a group is your choice. If you leave out details we need for a whitelist application, report or request, we may not be able to deal with it.</p>
        <p>We collect only what these purposes need and keep it where only the staff who need it can see it. We never sell or rent personal data.</p>'''),
        ("platforms", "External platforms", f'''<p>When you open a link to a third-party service, that provider handles your visit, account activity and settings under its own policies. In a WhatsApp group, other members can see your phone number. WhatsApp Channels apply different visibility rules for followers.</p>
        <p>{link("WhatsApp privacy policy", WHATSAPP_PRIVACY, arrow=True)} · {link("Group privacy settings", WHATSAPP_GROUPS, arrow=True)} · {link("Channel privacy", WHATSAPP_CHANNELS, arrow=True)} · {link("Discord privacy policy", DISCORD_PRIVACY, arrow=True)}</p>'''),
        ("transfers", "Sharing and services outside Malaysia", '''<p>GitHub (website hosting), Umami (visit counts), ''' + ("Google (FN Grand Prix leaderboard), " if GAME_BOARD else "") + ''' Apple (FN Wrapped music previews), Meta (WhatsApp and Instagram), Discord and our Minecraft host process data on their own systems, which may be outside Malaysia, under their own terms. Those providers are responsible for the data they hold about you.</p>
        <p>We share personal information ourselves only when it is necessary and limited, for example reporting an account to the platform it is on, or answering a competent authority where the law allows. Our staff rules require every such disclosure to be documented.</p>'''),
        ("reports", "Community reports", '''<p>Staff may receive usernames, messages, screenshots, timestamps and relevant Minecraft server logs when investigating reports, enforcing rules or reviewing appeals. Send reports privately and limit them to relevant information. Redact unrelated personal details from screenshots.</p>
        <p>Reports are confidential. We never tell the person you reported who made the report. Our staff rules keep evidence in a restricted folder and never in public chats.</p>'''),
        ("tips", "FreakyNews tips", '''<p>If you send a tip, we use your contact details only to check it with you. We credit you only if you say yes, and we protect tipsters who ask to stay anonymous.</p>'''),
        ("choices", "Your requests and complaints", f'''<p>Email {link(EMAIL, email("Privacy or personal data request"))} to ask what information FN Squad holds about you, ask how it is used, shared or kept, or ask us to correct or delete it. Where the law gives you further rights, such as objecting, restricting use, moving your data or withdrawing consent, you can ask for those too. Include the platform and approximate date.</p>
        <p>We aim to acknowledge requests within 7 days and reply within 14 days. Where the law sets a shorter deadline, we follow it. We won’t ask for identity documents by default, but we may ask a question to make sure a request is really yours, and we protect other people’s information in the reply. A request may be limited where evidence must be kept for safety, an open case or legal reasons. For data a platform holds, such as your WhatsApp or Discord account, ask that provider.</p>
        <p>For Malaysian personal data complaints, see {link("the Personal Data Protection Commissioner (JPDP)", MY_COMPLAINT, arrow=True)}. For communications and multimedia matters, use the {link("MCMC complaints portal", MCMC_COMPLAINTS, arrow=True)}. See also <a href="/standards/">the standards we follow</a>. Outside Malaysia, you can also complain to your local data protection authority.</p>'''),
        ("retention", "Retention and security", '''<p>We keep information only as long as it is needed. We are setting up internal limits for whitelist records, closed cases and tipster contact details, and we will publish them here once deletion has been tested, rather than promise a schedule we have not checked. Until then, ask about the retention period for your case. External providers apply their own retention practices.</p>
        <p>Our staff rules require unique logins, two-factor authentication where available, and removing access on the day someone leaves the team. Report a suspected leak or unauthorised disclosure privately using the contact options above. We assess each incident under the laws that apply to it.</p>'''),
        ("standards", "Laws and references", f'''<p>{esc(JURISDICTION_NOTE)}</p>
        <p>Malaysia’s Personal Data Protection Act 2010 and its 2024 amendments address personal data processing in connection with commercial transactions. Applicable obligations depend on the activity and circumstances. The JPDP sources explain the Act and its scope.</p><p>{link("Act 709 and amendments", MY_PRIVACY, arrow=True)} · {link("JPDP guidance on scope", MY_SCOPE, arrow=True)}</p>'''),
        ("transparency", "Transparency", f'''<p>The statement on GitHub records the public site’s privacy review and the governance questions it identified, with {link("ISO/IEC 27001", ISO_SECURITY)} and {link("ISO/IEC 27701", ISO_PRIVACY)} as planning references. They are benchmarks only; FN Squad holds no ISO certification.</p><p>{link("Public transparency statement on GitHub", PUBLIC_POLICY, arrow=True)}</p>'''),
        ("changes", "Changes to this notice", f'''<p>This notice was last updated on {time_tag(PRIVACY_UPDATED)}. We update it when the website, our community spaces or the law change, and every earlier version stays in the {link("site’s public change history", PUBLIC_HISTORY, arrow=True)}.</p>'''),
    ], f'''<section id="bm" lang="ms-MY"><h2>Notis Privasi FN Squad</h2>
    <p>Dikemas kini pada {time_tag(PRIVACY_UPDATED, "ms")}.</p>
    <h3>Siapa kami</h3><p>FN Squad ialah komuniti bebas yang berpangkalan di Malaysia dan dikendalikan oleh pasukan kepimpinan di <a href="/about/">halaman Perihal</a>. Pegawai privasi khusus belum dilantik, jadi pertanyaan privasi dihantar ke {link(EMAIL, email("Privacy or personal data request"))}.</p>
    <h3>Lawatan laman web</h3><p>Kod laman ini tidak menggunakan penjejak iklan, borang pendaftaran atau borang muat naik. Carian laman dan carian FreakyNews dijalankan dalam pelayar. Tetapan tema disimpan dalam storan setempat pelayar dan boleh dipadamkan melalui tetapan pelayar. Permainan <a href="/fngp/">FN Grand Prix</a> menyimpan tetapan dan masa pusingan terbaik anda dalam pelayar{'. Jika anda menyimpan nama pengguna (pilihan), nama itu, masa terbaik, bantuan memandu dan jumlah pusingan anda dipaparkan pada papan pendahulu yang boleh dilihat oleh sesiapa sahaja. Jangan gunakan nama sebenar, nombor telefon atau nama sekolah. Jika anda di bawah 18 tahun, minta izin ibu bapa atau penjaga sebelum menyimpan nama. Permainan menolak nama yang tidak sopan, menyerupai nombor telefon atau pengenalan, atau menyerupai kakitangan. Papan ini disimpan dalam Google Firebase di Singapura. Google menerima alamat IP anda hanya selepas anda menyimpan nama atau membuka papan itu. Untuk mengeluarkan nama anda, buka papan pendahulu (Leaderboard) dan pilih Buang (Remove), atau e-mel kami. Anda juga boleh melaporkan nama yang tidak sopan di situ.' if GAME_BOARD else ' sahaja; ia tidak dihantar kepada kami.'}</p>
    {hosting_ms}
    <h3>Kiraan lawatan</h3><p>Kami mengira lawatan untuk mengetahui halaman dan ciri yang digunakan, melalui perkhidmatan bernama Umami. Ia tidak menggunakan kuki, dan kami tidak menghantar nama, nombor telefon, akaun atau apa-apa yang anda taip. Pelayar anda menghantar halaman yang dibuka dan asal lawatan, bahasa, saiz skrin dan jenis pelayar, ciri yang digunakan (termasuk cerita, butiran tambahan dan lagu yang dibuka dalam FN Wrapped), serta anggaran tempoh lawatan dan sejauh mana halaman dibaca. Umami menerima alamat IP anda untuk menganggar negara, wilayah dan bandar serta menghasilkan kod pelawat yang diacak; Umami menyatakan alamat itu tidak disimpan bersama kiraan, tetapi mungkin ada dalam log keselamatannya. Bahagian keselamatan, laporan dan sokongan serta pautan talian bantuan tidak dikira. Hanya seorang ahli pasukan kepimpinan mempunyai akses. Lawatan tidak dikira jika pelayar anda menghantar isyarat Global Privacy Control atau Do Not Track, atau jika anda menekan butang di bahagian <a href="#visit-stats">Visit counts</a>.</p>
    <h3>Statistik FN Wrapped</h3><p><a href="/wrapped/">FN Wrapped</a> dihasilkan daripada eksport kumpulan WhatsApp FN Squad sembang kumpulan Instagram dan TikToknya, serta pelayan Discordnya. Kiraan Discord termasuk sembang Minecraft FN SMP yang dipaparkan di situ, tetapi tidak termasuk bot, konsol pelayan atau saluran khas moderator. Sembang peribadi antara dua orang tidak pernah dikira. Halaman ini menunjukkan kiraan bagi setiap aplikasi secara berasingan dan kemudian digabungkan, kiraan mesej bulanan bagi ahli yang dinamakan, topik yang paling kerap disebut dan ahli yang paling kerap menyebutnya, beberapa tarikh penting seperti hari perlumbaan atau undian kumpulan, serta beberapa jumlah permainan FN SMP seperti kematian dan pencapaian, dengan nama ahli yang paling banyak. Halaman ini juga menceritakan beberapa peristiwa kumpulan dengan petikan pendek daripada kumpulan WhatsApp kami. Ia tidak menunjukkan sembang peribadi, nombor telefon atau gambar. Selepas cerita terakhir, sesiapa yang mempunyai pautan boleh menaip nama ahli untuk melihat statistik ahli itu: mesej bagi setiap aplikasi dan bulan, tarikh mesej pertama, hari dan waktu paling aktif, beberapa perkataan dan emoji yang kerap digunakan, topik utama, siapa yang biasanya bercakap selepasnya, gelaran watak rekaan, beberapa peristiwa atau petikan pendek daripada kumpulan WhatsApp utama kami, serta lagu yang kami pilih. Kebanyakannya tidak termasuk Discord, manakala perkataan, emoji dan topik juga tidak termasuk kumpulan peribadi. Carian itu hanya merangkumi ahli yang sudah dinamakan dan ahli yang bersetuju untuk ditambah. Carian berjalan dalam pelayar anda; apa yang anda taip tidak dihantar atau disimpan, tetapi angkanya ada dalam kod sumber halaman yang terbuka kepada umum. Mesej dalam kumpulan peribadi, seperti kumpulan staf, dikira dalam jumlah dan statistik keseluruhan, tetapi tidak termasuk dalam topik dan tarikh itu. Ahli paling aktif dinamakan menggunakan nama paparan mereka, manakala kenalan yang disimpan sebagai nombor telefon sahaja tidak dinamakan. Setiap edisi kekal dalam talian di alamatnya sendiri selepas edisi baharu diterbitkan. Untuk mengeluarkan nama anda, termasuk daripada edisi lama, e-mel {link(EMAIL, email("Remove me from FN Wrapped"))} atau hubungi pentadbir.</p>
    <h3>Pratonton muzik FN Wrapped</h3><p>Halaman pilihan <a href="/wrapped/">FN Wrapped</a> tidak memuatkan muzik atau gambar daripada Apple sehingga anda memulakannya dengan bunyi, menghidupkan bunyi atau memilih lagu. Selepas itu, pelayar anda meminta pratonton 30 saat dan arca daripada perkhidmatan iTunes Search Apple, jadi Apple menerima alamat IP anda dan carian lagu tersebut. Halaman ini tidak menyimpan apa-apa dalam pelayar anda.</p>
    <h3>Penggunaan maklumat</h3><p>Kami menggunakan maklumat hanya untuk mengendalikan komuniti, menjaga keselamatan ahli dan menguatkuasakan peraturan, mengendalikan FN SMP, menyemak maklumat berita FreakyNews, menjawab pertanyaan dan mematuhi permintaan yang sah. Maklumat itu datang daripada anda, platform yang anda gunakan untuk berhubung dengan kami, dan orang yang menghantar laporan atau maklumat berita. Anda tidak wajib memberikannya: laman ini boleh dibaca tanpa memberitahu kami apa-apa, dan penyertaan kumpulan adalah pilihan anda. Jika butiran yang diperlukan untuk permohonan, laporan atau permintaan tidak diberikan, kami mungkin tidak dapat menguruskannya. Kami tidak menjual data peribadi. Penyedia seperti GitHub, Umami, Apple, Meta dan Discord mungkin memproses data di luar Malaysia di bawah terma mereka sendiri.</p>
    <h3>Platform luar dan laporan</h3><p>Ahli kumpulan WhatsApp boleh melihat nombor telefon anda. Saluran WhatsApp menggunakan tetapan keterlihatan yang berbeza. Hantar laporan terus kepada pentadbir atau moderator dan padamkan butiran peribadi yang tidak berkaitan. Laporan adalah sulit. Sila tanya tempoh penyimpanan bagi laporan anda.</p>
    <h3>Penyimpanan dan keselamatan</h3><p>Kami menyimpan maklumat hanya selama ia diperlukan. Had dalaman sedang disediakan dan akan diterbitkan di sini selepas proses pemadaman diuji. Peraturan kakitangan memerlukan log masuk tersendiri, pengesahan dua faktor jika ada, dan penarikan akses pada hari seseorang meninggalkan pasukan. Laporkan kebocoran yang disyaki secara peribadi kepada kami.</p>
    <h3>Pertanyaan dan aduan</h3><p>E-mel {link(EMAIL, email("Privacy or personal data request"))} untuk akses, pembetulan, pemadaman atau hak lain yang diberikan oleh undang-undang. Kami cuba mengakui permintaan dalam masa 7 hari dan menjawab dalam masa 14 hari, atau lebih awal jika undang-undang menetapkannya. Rujuk {link("JPDP", MY_COMPLAINT)} bagi aduan berkaitan data peribadi dan {link("portal aduan MCMC", MCMC_COMPLAINTS)} bagi perkara komunikasi dan multimedia. Skop {link("Akta 709", MY_PRIVACY)} bergantung pada aktiviti dan keadaan.</p>
    <p>{esc(JURISDICTION_NOTE_MS)}</p></section>''')


def legal():
    policies = [
        ("Privacy notice", "Site visits, community data, external platforms and personal data requests.", "/privacy/"),
        ("Terms of use", "Website use, conduct and content.", "/terms/"),
        ("Community rules", "House rules, age and safety, moderation and how to report an issue.", "/community/#rules"),
        ("Editorial standards", "Labels, sourcing, tips, corrections and copyright.", "/editorial/"),
        ("Standards we follow", "Malaysian rules first, then international ones, and where we stand on each.", "/standards/"),
        ("Search and site map", "Every page and section in one place.", "/sitemap/"),
    ]
    cards = "".join(f'<a class="policy-card" href="{url}"><div><h2>{title}</h2><p>{description}</p></div><span class="arrow arrow-right" aria-hidden="true"></span></a>' for title, description, url in policies)
    return f'''{intro("/legal/", "FN Squad policies", "Policies &amp;<br><em>notices.</em>", "Find the rules and notices that apply to the website and our community spaces.")}
    <div class="policy-grid" id="directory">{cards}</div>
    <div class="prose compact-prose section">
      <section id="notices"><h2>Service notices</h2>
        <h3><time datetime="2026-10-18">18 October 2026</time>: WhatsApp channel closed in Belarus</h3>
        <p>WhatsApp told us through Channel alerts that the FN Squad WhatsApp channel is closed in Belarus. The notice says some updates may contain copyrighted material that a rights holder claimed or reported under WhatsApp’s licensing agreements. It did not name the posts or the rights holder.</p>
        <ul><li>People with a Belarus (+375) phone number can’t see or follow the channel.</li><li>Everyone else is unaffected and keeps getting updates as normal.</li><li>The notice reported no change to channel ownership, admin access or existing posts.</li><li>This is a regional restriction for a copyright claim. It is not a worldwide ban, a deletion or a safety violation.</li></ul>
        <p>What we are doing: reviewing recent posts for music, clips, images, screenshots or articles used without permission; removing or replacing anything that may belong to someone else; checking the {link("WhatsApp Channels guidance", WHATSAPP_CHANNELS)} for a review option; and crediting owners and asking permission whenever we share other people’s work. See our <a href="/editorial/#copyright">copyright standards</a>.</p>
      </section>
      <section id="contact"><h2>Contact and requests</h2><p>Use the <a href="/contact/">FN Squad contact page</a> for private questions, reports, tips and corrections.</p></section>
      <section id="accessibility"><h2>Accessibility</h2><p>FN Squad aims to meet the {link("W3C Web Content Accessibility Guidelines (WCAG 2.2)", W3C, arrow=True)} at Level AA. WCAG 2.2 is also published as the international standard ISO/IEC 40500:2025.</p>
        <p><strong>What we tested:</strong> on <time datetime="2026-12-31">31 December 2026</time> we ran axe-core on every kind of page, in light and dark mode, on a computer screen and at 320 pixels wide, which is like zooming in four times. It found no Level A or AA problems, including in FN Grand Prix’s menus, race screen and results, and text on our main pages also reached the stricter AAA contrast level. Pages kept working with wider text spacing.</p>
        <p><strong>What we haven’t:</strong> automated tools can’t catch everything. A full check by people who use screen readers and other assistive technology is still pending.</p>
        <p><strong>Known limits:</strong> <a href="/fngp/">FN Grand Prix</a> is a driving game, so racing needs sight and quick reactions. It has a slower practice speed, steering help, steering buttons instead of sliding, a switch for letter keys and fewer moving effects, and its menus work with a keyboard. FN Wrapped and FreakyNews stories are in English only. Linked apps such as WhatsApp and Discord have their own accessibility.</p>
        <p>If something blocks you, <a href="/contact/">contact FN Squad</a>. Tell us the page, your device and what went wrong.</p></section>
      <section id="references"><h2>Privacy and transparency references</h2><p>{esc(JURISDICTION_NOTE)} See the <a href="/privacy/#standards">Malaysian legal references</a> and the <a href="/privacy/#transparency">transparency statement</a> for context and links to primary sources.</p></section>
      <section id="bm" lang="ms-MY"><h2>Dasar dan notis FN Squad</h2><p>Semak <a href="/privacy/#bm">notis privasi</a>, <a href="/terms/#bm">terma penggunaan</a> dan <a href="/editorial/#bm">piawaian editorial</a>, <a href="/community/#bm">peraturan komuniti</a> dan <a href="/standards/#bm">piawaian yang kami ikuti</a> dalam Bahasa Melayu.</p><p>Kebolehcapaian: kami menyasarkan WCAG 2.2 Tahap AA. Ujian automatik pada {time_tag("2026-12-31", "ms")} tidak menemui masalah Tahap A atau AA, tetapi semakan penuh oleh pengguna teknologi bantuan belum dibuat. Jika anda menghadapi halangan, <a href="/contact/#bm">hubungi kami</a>.</p><p>Notis perkhidmatan: sejak {time_tag("2026-10-18", "ms")}, WhatsApp menutup saluran WhatsApp FN Squad di Belarus kerana tuntutan hak cipta. Pengguna dengan nombor telefon Belarus (+375) tidak dapat melihat atau mengikuti saluran ini. Pengguna lain tidak terjejas. Kami sedang menyemak hantaran dan hanya berkongsi kandungan milik kami, berlesen atau dengan kebenaran.</p></section>
    </div>'''


def terms():
    return document("/terms/", "Terms of use", "Terms for visiting this website and participating in FN Squad community spaces.", [
        ("scope", "Scope and operator", "<p>FN Squad is an independent Malaysian creator and gaming community. WhatsApp, Discord and Minecraft have their own terms, privacy policies and minimum age requirements.</p>"),
        ("conduct", "Acceptable use", '<p>Follow the <a href="/community/#rules">community rules</a>. Do not harass, defraud, dox or impersonate others, share harmful material, or attempt to interfere with the site or platforms. Moderators apply the published <a href="/community/#consequences">enforcement and appeal process</a>.</p>'),
        ("content", "Content and attribution", '<p>Creators and rights holders retain their rights. Credit the original source and obtain permission when required before reuse. Send rights and credit concerns through the <a href="/contact/#editorial">editorial contact</a>.</p>'),
        ("platforms", "External links and privacy", '<p>Linked services operate separately and may change availability or require sign-in. Read the <a href="/privacy/">privacy notice</a> before sending personal information or evidence.</p>'),
        ("risk", "Availability and corrections", '<p>Site content and community services may change or be interrupted. FreakyNews summaries link to the original sources. Use our <a href="/editorial/#corrections">correction process</a> to flag an error.</p>'),
        ("disclaimer", "Disclaimer", "<p>This website is for general information. We try to keep it accurate and up to date, but we can’t promise that it always is. It isn’t legal, medical or financial advice. We don’t run the websites and apps we link to and are not responsible for what they show.</p>"),
        ("law", "Applicable rights and contact", '<p>Rights and duties under applicable law continue to apply. <a href="/contact/">Contact FN Squad</a> for questions or concerns.</p>'),
    ], '''<section id="bm" lang="ms-MY"><h2>Terma Penggunaan FN Squad</h2>
    <p>FN Squad ialah komuniti bebas di Malaysia. Patuhi <a href="/community/#rules">peraturan komuniti</a> serta terma dan had umur platform yang anda gunakan. Gangguan, penipuan, penyamaran dan pendedahan maklumat peribadi tanpa izin adalah dilarang.</p>
    <p>Hak cipta kekal pada pemilik masing-masing. Nyatakan sumber asal dan dapatkan kebenaran jika perlu. Perkhidmatan dan kandungan boleh berubah. Hak di bawah undang-undang yang terpakai terus berkuat kuasa. <a href="/contact/#bm">Hubungi FN Squad</a> bagi pertanyaan, aduan atau pembetulan.</p>
    <p><strong>Penafian:</strong> laman ini adalah untuk maklumat umum. Kami berusaha memastikan ia tepat dan terkini, tetapi tidak dapat menjaminnya setiap masa. Ia bukan nasihat undang-undang, perubatan atau kewangan. Kami tidak mengendalikan laman dan aplikasi luar yang dipautkan dan tidak bertanggungjawab terhadap kandungannya.</p></section>''')


def editorial():
    labels = "".join(f"<li><strong>{name}:</strong> {esc(meaning)}</li>" for name, meaning in NEWS_LABELS.items())
    return document("/editorial/", "Editorial standards", "How FreakyNews chooses sources, labels stories, handles tips and corrects mistakes.", [
        ("purpose", "Scope", "<p>FreakyNews is FN Squad’s community news channel for gaming, tech, pop culture, sports, Malaysia and memes. We aim to be fast, fun and accurate, and speed never beats accuracy. A late post is better than a false one.</p>"),
        ("who", "Who runs it", '<p>FreakyNews is run by FN Squad, an independent community in Malaysia. It is owned by Faiz (founder) and Harkesh (co-founder). The <a href="/about/#the-four">team page</a> lists the people behind it and what each one does. Contact the editors through the <a href="/contact/#editorial">editorial contact</a>.</p>'),
        ("labels", "Labels", f"<p>Every story says how sure we are:</p><ul>{labels}</ul><p>Leaks are always labelled Rumour and never presented as confirmed. Sponsored or partner posts are labelled clearly, and advertising never changes what we report.</p>"),
        ("sources", "Sourcing and verification", "<p>Every story needs a traceable source: a link, or a screenshot showing the account and date. Anonymous forwards alone are not a source. We confirm stories with at least one other reliable source, and aim for two for sensitive ones.</p><p>Before posting we check who the original source is, whether a credible outlet or official page has it, the date, whether images or video are genuine and not old footage with a new caption, and whether it could harm someone if wrong. Headlines must match the facts, with no clickbait.</p>"),
        ("sensitive", "Sensitive stories", "<p>Crime, accidents, deaths, health claims, politics, race, religion, royalty, court cases and anything involving minors or private individuals need two editors: one prepares the post and another approves it. We report police and court matters only as officially stated, don’t name suspects before official confirmation, and don’t post graphic images or identify victims or minors. When unsure, we don’t post.</p><p>If a story involves suicide, we follow the Malaysian Content Forum’s 2025 guidelines: careful wording, no sensational headline, no graphic images or details of how it happened, and always a place to get help, such as <a href=\"/community/#support\">these helplines</a>.</p>"),
        ("tips", "Tips from the community", '<p>Anyone can send a tip through the <a href="/contact/#tips">tip contact</a> or to an editor. Tips are treated as leads, not facts, until verified. We credit tipsters only with their consent, protect those who want to stay anonymous, and don’t pay for tips. Every tipster hears back: received, published or not used.</p>'),
        ("ai", "AI and automation", "<p>We use an AI assistant to help find leads, check sources and draft the story summaries on this website. FN Squad approves stories before they are published here and is responsible for what they say.</p><p>We don’t publish AI-made or edited pictures, video or audio as if they were real. If a story is about a fake, we say it is fake.</p><p>The FreakyNews page shows the newest stories first, in the same order for everyone. It doesn’t pick stories based on who you are or what you read.</p>"),
        ("copyright", "Copyright and credit", "<p>We summarise in our own words and link to the original instead of copying articles. We use images and clips only when they are official press material, openly licensed, our own, or shared with permission and credit, and we never remove watermarks. Memes are credited where the creator is known and removed on request.</p><p>After a copyright claim closed the FN Squad WhatsApp channel in Belarus in <time datetime=\"2026-10\">October 2026</time>, we are reviewing older posts and replacing anything we don’t have the rights to. See the <a href=\"/legal/#notices\">service notice</a>.</p>"),
        ("corrections", "Corrections and takedowns", '<p>Use the <a href="/contact/#editorial">editorial contact</a> and include the story link, the statement in question and any source that can help verify it. Editors reply within 24 hours. When we get something wrong, we post a visible correction and edit or remove the original. On this website, a corrected story shows a dated note that says what changed. If a post could cause serious harm or legal risk, we remove it first and review it after.</p>'),
        ("fairness", "Fairness and conflicts of interest", "<p>Staff declare personal ties to a story and step away from it. We report facts about esports and online drama without piling on individuals, and our memes punch up, never down.</p>"),
        ("codes", "Malaysian codes", f'<p>We use the {link("Malaysian Content Code 2022", CONTENT_CODE)} as a guide. Following it is voluntary for websites like ours. FreakyNews is not a member of the {link("Malaysian Media Council", MEDIA_COUNCIL)}, whose complaints process covers its members, so send complaints about our stories to <a href="/contact/#editorial">our editors</a>.</p>'),
    ], '''<section id="bm" lang="ms-MY"><h2>Piawaian Editorial FreakyNews</h2>
    <p>Utamakan sumber asal dan laporan yang boleh dipercayai. Semak tarikh, konteks dan bukti sokongan. Rumusan berita di laman ini dirangka dengan bantuan AI, dan FN Squad meluluskannya sebelum diterbitkan. Kami tidak menerbitkan gambar, video atau audio yang dihasilkan dengan AI atau disunting seolah-olah ia benar. Jika berita itu tentang kandungan palsu, kami menyatakannya. Setiap berita dilabel <strong>Disahkan</strong> (sumber rasmi), <strong>Dilaporkan</strong> (dilaporkan oleh media, belum disahkan sendiri), <strong>Khabar angin</strong> atau <strong>Pendapat</strong>.</p>
    <p>Berhati-hati dengan dakwaan dan maklumat yang mengenal pasti individu, terutamanya kanak-kanak. Hormati hak cipta dan nyatakan sumber. Untuk pembetulan, berikan pautan artikel dan butiran kesilapan melalui <a href="/contact/#editorial">saluran editorial</a>; editor akan membalas dalam masa 24 jam. Berita yang dibetulkan di laman ini memaparkan nota bertarikh tentang perubahan yang dibuat.</p>
    <p>Berita berkaitan bunuh diri ditulis dengan berhati-hati mengikut garis panduan Forum Kandungan 2025: tiada tajuk sensasi, gambar ngeri atau butiran cara, dan sentiasa disertakan <a href="/community/#bm">talian bantuan</a>. Kami menggunakan Kod Kandungan Malaysia 2022 sebagai panduan. FreakyNews bukan ahli Majlis Media Malaysia.</p></section>''')


def standard(title, status, text):
    return f'<h3>{title}</h3><p class="meta-label">{status}</p><p>{text}</p>'


def standards():
    """Which rules and standards the site is checked against, Malaysian ones first. Describe checks and guides only:
    the handbook (Part 11) rules out any claim of certification, compliance or approval. Recheck yearly."""
    tested, guide, others = "Tested by us", "Used as a guide", "Written for others"
    everyone = "Applies to everyone"
    malaysia = "".join(standard(*item) for item in [
        ("Personal Data Protection Act 2010 (Act 709)", guide, f'The Act covers personal data in commercial transactions. We use its principles as our guide: our <a href="/privacy/">privacy notice</a> is in English and Malay, and says what we collect, why, who receives it, whether you have to give it, and how to see or correct it. {link("Act 709 and its amendments", MY_PRIVACY)}.'),
        ("Online Safety Act 2025 (Act 866)", others, f'In force since {time_tag("2026-01-01")} for licensed platforms and network providers, not for small websites. It still affects our members: since {time_tag("2027-01-01")}, under-16s can’t open new accounts on four big apps. We explain the <a href="/community/#age">16+ rule and the age checks</a>, and where to <a href="/community/#support">report harmful content</a>.'),
        ("Cybercrimes Act 2026 (Act 889)", everyone, f'In force since {time_tag("2027-01-01")}. It replaces the Computer Crimes Act 1997, and covers hacking, passing on access codes, online fraud, identity theft, fakes used to commit a crime, and sharing intimate images, including edited ones. Our <a href="/community/#rules">house rules</a> cover the parts that can come up in a group chat. It also asks online services to take steps against misuse, so if you see anything like this in our groups, please <a href="/community/#report">report it</a>. {link("The Act (PDF)", CYBER_ACT_TEXT)} · {link("A summary by section", CYBER_ACT)}.'),
        ("Anti-Bully Act 2026 (Act 876)", everyone, f'In force since {time_tag("2026-06-16")}. It set up a tribunal for bullying cases involving under-18s, including online ones. We ban bullying in every group and <a href="/community/#support">show members how to reach the tribunal</a>.'),
        ("Penal Code and Communications and Multimedia Act 1998", everyone, 'Online threats, harassment, doxing and some offensive content can be crimes in Malaysia. Our <a href="/community/#rules">house rules</a> ban them in every group.'),
        ("Content Code 2022 and suicide reporting guidelines", guide, f'The {link("Content Code", CONTENT_CODE)} is voluntary. It shapes how FreakyNews checks facts and treats children, hate and disability. We also use the Content Forum’s {link("2025 guidelines on suicide-related content", SUICIDE_GUIDE)}. See our <a href="/editorial/#sensitive">editorial standards</a>.'),
        ("Government website guidelines (PPPA 1/2025)", others, f'The National Digital Department’s {link("2025 circular", GOV_WEBSITES)} is for government websites. We borrowed the parts that help visitors: Malay and English, search from every page, a site map, FAQs, contact details, published policies and a disclaimer.'),
        ("Persons with Disabilities Act 2008 (Act 685)", guide, 'It recognises the right of people with disabilities to reach information and technology. We work towards that through the <a href="#world">accessibility standard below</a>.'),
        ("Malaysian dates, time and language", tested, 'Dates read 31 December 2026, times read 10:00 PM in Malaysian time, and pages are tagged as Malaysian English and Malay, so browsers and screen readers know which is which. The build stops if a page breaks the date format.'),
    ])
    world = "".join(standard(*item) for item in [
        ("Accessibility: WCAG 2.2 Level AA (ISO/IEC 40500:2025)", tested, f'Automated checks find no Level A or AA problems. A manual audit is still pending. The European standard EN 301 549 and Section 508 in the United States are built on {link("WCAG", W3C)} too. Read the <a href="/legal/#accessibility">accessibility statement</a>.'),
        ("Games: Game Accessibility Guidelines", guide, f'{link("These guidelines", GAME_ACCESS)} are voluntary. <a href="/fngp/">FN Grand Prix</a> follows the ones that suit a race game, such as steering help, adjustable speed, saved settings, separate music and effects, and no signal given by sound or colour alone.'),
        ("Web code: HTML and CSS", tested, 'We run the Nu HTML Checker, the one behind the W3C validator, on our main pages and fix the errors it finds.'),
        ("Security: HTTPS, Content Security Policy and security.txt", tested, f'Every page uses HTTPS and a policy that blocks code from sites we haven’t listed. HTTP Observatory gave the site a B in {time_tag("2026-12")}. Our host doesn’t let us add the settings needed to score higher. Security problems can be reported through {link("our security policy", PUBLIC_SOURCE + "/security/policy")}.'),
        ("Privacy: GDPR and other overseas laws", guide, 'Whether an overseas law applies depends on what we do and where you are. For everyone, wherever they live, we use no cookies or ad trackers, respect the Global Privacy Control signal, and take <a href="/privacy/#choices">requests</a> to see, correct or delete data.'),
        ("Security and privacy management: ISO/IEC 27001 and 27701", "Reference only", f'We read {link("ISO/IEC 27001", ISO_SECURITY)} and {link("ISO/IEC 27701", ISO_PRIVACY)} for planning. We have not been audited against either.'),
        ("News: Journalism Trust Initiative and AI transparency", guide, 'Stories carry a source, a label and dated corrections, and we say openly that <a href="/editorial/#ai">AI helps draft summaries</a>, which people approve.'),
        ("Speed and energy: Core Web Vitals and sustainable web design", tested, 'Pages are small, so they load fast on mobile data and use less energy.'),
    ])
    return document("/standards/", "Standards we follow", f"The rules and standards we check this website against, Malaysian ones first. Malaysian rules last checked {show_date(MALAYSIA_CHECKED)}, the rest {show_date(STANDARDS_CHECKED)}.", [
        ("meaning", "What this page means", f'<p>These are our own checks. A certificate can only come from an outside auditor, and FN Squad doesn’t hold one. Nothing here is legal advice or approval by any authority.</p><ul><li><strong>{tested}:</strong> we ran a check and fixed what it found.</li><li><strong>{guide}:</strong> we borrow its ideas. Nobody has audited us.</li><li><strong>{others}:</strong> it is aimed at someone else, such as big platforms or government agencies, but we use what helps you.</li><li><strong>{everyone}:</strong> it is a law that covers people in Malaysia, including our members and us.</li></ul>'),
        ("malaysia", "Malaysia first", malaysia),
        ("next", "What Malaysia is working on", f'''<p>None of these is a rule yet. We check on them and update this page when one is final.</p><ul>
          <li><strong>AI Governance Bill:</strong> the Digital Minister said it would go to Parliament in {link("early 2027", AI_BILL)}. We already say where <a href="/editorial/#ai">AI helps with FreakyNews</a>.</li>
          <li><strong>Gaming Sub-Code:</strong> a voluntary code for online games, about child safety, age ratings, chat and in-game spending. The {link("public consultation is finished", GAMING_CODE)}, and it only takes effect once MCMC registers it.</li>
          <li><strong>Copyright Act 1987 changes:</strong> {link("proposals", COPYRIGHT_REVIEW)} cover AI, online platforms and takedown requests. Our <a href="/editorial/#copyright">copyright rules</a> stay as they are for now.</li></ul>'''),
        ("world", "Around the world", world),
        ("gaps", "What we still need to do", '<ul><li>An accessibility check by people who use assistive technology.</li><li>A named privacy officer, and published time limits for keeping data.</li><li>Extra security settings that our current host can’t send.</li><li>FreakyNews stories and FN Wrapped in Malay.</li><li>FN Grand Prix on real phones, and with players who have disabilities.</li></ul><p>Think we missed one, or got something wrong? <a href="/contact/">Tell us</a>.</p>'),
    ], f'''<section id="bm" lang="ms-MY"><h2>Piawaian yang kami ikuti</h2>
    <p>Halaman ini menyenaraikan peraturan dan piawaian yang kami gunakan untuk menyemak laman ini, bermula dengan Malaysia. Peraturan Malaysia disemak kali terakhir pada {time_tag(MALAYSIA_CHECKED, "ms")} dan yang lain pada {time_tag(STANDARDS_CHECKED, "ms")}. Semua semakan dibuat oleh kami sendiri. FN Squad tidak memegang sebarang pensijilan, dan ini bukan nasihat undang-undang atau kelulusan mana-mana pihak berkuasa.</p>
    <h3>Malaysia</h3><ul>
    <li><strong>Akta Perlindungan Data Peribadi 2010 (Akta 709):</strong> prinsipnya menjadi panduan <a href="/privacy/#bm">notis privasi</a> kami dalam bahasa Inggeris dan Melayu.</li>
    <li><strong>Akta Keselamatan Dalam Talian 2025 (Akta 866):</strong> untuk platform berlesen, bukan laman kecil. Sejak {time_tag("2027-01-01", "ms")}, mereka yang berumur bawah 16 tahun tidak boleh membuka akaun baharu di empat aplikasi besar. Kami menerangkan <a href="/community/#bm">had umur dan semakan umur itu</a> kepada ahli.</li>
    <li><strong>Akta Jenayah Siber 2026 (Akta 889):</strong> berkuat kuasa sejak {time_tag("2027-01-01", "ms")} dan terpakai kepada semua orang. Ia merangkumi penggodaman, perkongsian kod akses, penipuan dalam talian, kecurian identiti, kandungan palsu yang digunakan untuk melakukan jenayah, dan perkongsian imej intim. <a href="/community/#bm">Peraturan komuniti</a> kami merangkumi bahagian yang boleh berlaku dalam sembang kumpulan.</li>
    <li><strong>Akta Antibuli 2026 (Akta 876):</strong> berkuat kuasa sejak {time_tag("2026-06-16", "ms")}. Tribunalnya mendengar kes buli yang melibatkan mereka yang berumur bawah 18 tahun, termasuk buli siber.</li>
    <li><strong>Kanun Keseksaan serta Akta Komunikasi dan Multimedia 1998:</strong> terpakai kepada semua orang. Peraturan komuniti melarang ugutan, gangguan dan doxing.</li>
    <li><strong>Kod Kandungan 2022 dan garis panduan kandungan berkaitan bunuh diri 2025:</strong> panduan sukarela untuk FreakyNews.</li>
    <li><strong>Garis panduan laman web kerajaan (PPPA Bil. 1/2025):</strong> untuk agensi kerajaan. Kami mengambil bahagian yang membantu pelawat, seperti dwibahasa, carian, peta laman dan penafian.</li>
    <li><strong>Akta Orang Kurang Upaya 2008 (Akta 685):</strong> panduan untuk menjadikan laman ini mudah dicapai semua orang.</li></ul>
    <p>Belum menjadi peraturan: Rang Undang-Undang Tadbir Urus AI, Subkod Permainan (Gaming Sub-Code) dan cadangan pindaan Akta Hak Cipta 1987. Kami akan mengemas kini halaman ini apabila ia dimuktamadkan.</p>
    <h3>Antarabangsa</h3><p>Kami menguji laman ini dengan WCAG 2.2 Tahap AA (ISO/IEC 40500:2025) dan pemeriksa HTML, menggunakan HTTPS dan Content Security Policy, serta menjadikan GDPR, ISO/IEC 27001 dan ISO/IEC 27701 sebagai rujukan sahaja.</p>
    <h3>Yang belum selesai</h3><p>Semakan kebolehcapaian oleh pengguna teknologi bantuan, pelantikan pegawai privasi, tempoh penyimpanan data, tetapan keselamatan tambahan, serta berita FreakyNews dan FN Wrapped dalam Bahasa Melayu.</p></section>''')


SECTION = re.compile(r'<section(?=[^>]*\bid="([^"]+)")[^>]*>(?:\s|<div[^>]*>)*<h2[^>]*>(.*?)</h2>(.*?)(?=<section|</section>)', re.S)


def plain(markup):
    """The words of a piece of HTML, for search."""
    markup = re.sub(r"</?(?:a|strong|em|code|time)\b[^>]*>", "", markup.replace("<br>", " "))
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", markup)).split())


def site_pages():
    """Every page for the site map and search, with its sections. The homepage is left out of search: it repeats
    other pages, and its hidden launch card holds FN Wrapped numbers that shouldn't turn up early."""
    for route, title, description, render in PAGES:
        found = [] if route in ("/", "/sitemap/") else [(anchor, plain(name), plain(text)) for anchor, name, text in SECTION.findall(render())]
        yield route, title, description, found


def site_map():
    groups = "".join(f'<li><h3><a href="{route}">{esc(title)}</a></h3><p>{esc(description)}</p>'
                     + (f'<ul>{"".join(f"""<li{" lang=ms-MY" if anchor == "bm" else UNTIL_GAME if "FN Grand Prix" in name else ""}><a href="{route}#{anchor}">{esc(name)}</a></li>""" for anchor, name, _ in sections)}</ul>' if sections else "") + "</li>"
                     for route, title, description, sections in site_pages())
    return f'''{intro("/sitemap/", "Find anything", "Search &amp;<br><em>site map.</em>", "Search every page, answer and FreakyNews story, or browse the full list below.")}
    <div class="section" id="search"><div id="site-search" hidden><div class="search-row"><label for="site-query">Search the website</label><input id="site-query" type="search" autocomplete="off" placeholder="Try: scam, privacy, whitelist"><span id="site-count" role="status"></span></div><ul class="results" id="site-results" role="list"></ul></div>
      <noscript><p class="subtle">Search needs JavaScript. The full list below works without it.</p></noscript></div>
    <section class="section" id="map">{section_head("Every page")}<ul class="site-map" role="list">{groups}
      <li><h3><a href="/wrapped/">FN Wrapped</a></h3><p>Our year in the group chats, told as full-screen stories.</p></li>
      <li{UNTIL_GAME}><h3><a href="/fngp/">FN Grand Prix</a></h3><p>A 2D race game on the real Sepang circuit.</p></li></ul></section>
    <section class="section compact-prose" id="bm" lang="ms-MY"><h2>Carian dan peta laman</h2><p>Taip perkataan dalam kotak carian di atas untuk mencari halaman, jawapan atau berita FreakyNews. Anda boleh mencari dalam Bahasa Melayu atau Inggeris. Senarai di atas menunjukkan semua halaman laman ini. Carian berjalan dalam pelayar anda dan perkataan yang ditaip tidak dihantar kepada kami.</p></section>'''


def search_index():
    """What /sitemap/ searches: [title, where it is, address, text]. Downloaded only when someone starts typing."""
    entries = []
    for route, title, description, sections in site_pages():
        entries.append([title, "Page", PAGES_BASE_PATH + route, description])
        entries += [[name, title, f"{PAGES_BASE_PATH}{route}#{anchor}", text] for anchor, name, text in sections]
    entries += [[story["title"], "FreakyNews", PAGES_BASE_PATH + story_route(story), f'{story["body"]} {story["source"]}'] for story in newest_stories()]
    return json.dumps(entries, ensure_ascii=False, separators=(",", ":"))


PAGES = [
    ("/", "FN Squad", "Explore FN SMP, FreakyNews and the official FN Squad community directory.", home),
    ("/community/", "Community", "Official Discord and WhatsApp links, community rules and moderation.", community),
    ("/fn-smp/", "FN SMP", "FN Squad Minecraft whitelist application, server rules and FAQ.", smp),
    ("/freakynews/", "FreakyNews", "Curated news about gaming, tech, Malaysia, sports and culture.", news),
    ("/about/", "About", "Meet the FN Squad creator team and explore the site’s history.", about),
    ("/contact/", "Contact", "FN Squad’s official email and private reporting options.", contact),
    ("/help/", "Help centre", "Answers about FN Squad, FN SMP, joining, reports and privacy.", help_page),
    ("/guide/", "How to use FN Squad", "Where to join, what each FN Squad group is for, and how to use the website and FN Wrapped.", guide),
    ("/install/", "Install the web app", "Add FN Squad to your iPhone, Android phone, Windows PC or Mac so it opens like an app.", install),
    ("/legal/", "Policies & notices", "Terms of use, privacy, accessibility and community policies.", legal),
    ("/terms/", "Terms of use", "Rules for FN Squad’s website and community spaces.", terms),
    ("/editorial/", "Editorial standards", "FreakyNews sourcing, corrections and editorial practices.", editorial),
    ("/privacy/", "Privacy notice", "How FN Squad handles website visits, FN Wrapped, community data and privacy requests.", privacy),
    ("/standards/", "Standards we follow", "The Malaysian and international rules and standards FN Squad checks its website against.", standards),
    ("/sitemap/", "Search and site map", "Search the FN Squad website or browse every page and section.", site_map),
]
# Hand-made pages in static/ that belong in the sitemap. FN Wrapped is left out on purpose:
# it names members next to their chat stats, so it is shareable by link but kept out of search (noindex).
STATIC_SITEMAP = ()
# Pages that show content dated by reference.json's "updated" field.
DATED_ROUTES = {"/", "/freakynews/"}


def validate_content():
    """Stop the build on content mistakes that would otherwise ship as broken or misleading pages."""
    errors = []
    slug = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")

    def check_date(where, value):
        try:
            date.fromisoformat(value)
        except (TypeError, ValueError):
            errors.append(f"{where}: date {value!r} is not YYYY-MM-DD")

    def check_url(where, value):
        if not isinstance(value, str) or not value:
            errors.append(f"{where}: missing URL")
        elif not (value.startswith("https://") or value.startswith("/")):
            errors.append(f"{where}: URL must start with https:// or /: {value!r}")

    if not re.fullmatch(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}", STATS_ID):
        errors.append("statsWebsiteId: paste the Website ID from Umami (Websites, Edit)")
    check_date("updated", DATA.get("updated"))
    for key in ("discordInviteUrl", "whatsappGroupUrl", "whatsappChannelUrl", "updatesChannelUrl", "minecraftWhatsappUrl"):
        check_url(f"links.{key}", CONFIG.get(key))
    for item in CONFIG.get("socialLinks", []):
        check_url(f"links.socialLinks.{item.get('name')}", item.get("url"))
        if not (STATIC / "assets" / f"{str(item.get('name', '')).lower()}.svg").is_file():
            errors.append(f"links.socialLinks.{item.get('name')}: no icon at static/assets/{str(item.get('name', '')).lower()}.svg")
    seen = set()
    for number, story in enumerate(DATA.get("stories", []), 1):
        where = f"stories[{number}] ({story.get('id', 'no id')})"
        for key in ("id", "date", "category", "title", "body", "source", "sourceUrl", "sourceType", "label"):
            if not story.get(key):
                errors.append(f"{where}: missing {key}")
        if story.get("id") in seen:
            errors.append(f"{where}: duplicate id")
        seen.add(story.get("id"))
        if story.get("id") and not slug.match(story["id"]):
            errors.append(f"{where}: id must be lowercase words joined by hyphens")
        check_date(where, story.get("date"))
        if story.get("label") and story["label"] not in NEWS_LABELS:
            errors.append(f"{where}: label must be one of {', '.join(NEWS_LABELS)}")
        if story.get("sourceUrl") and not story["sourceUrl"].startswith("https://"):
            errors.append(f"{where}: sourceUrl must start with https://")
        for note in story.get("corrections", []):
            check_date(f"{where} correction", note.get("date"))
            if not note.get("note"):
                errors.append(f"{where}: each correction needs a note that says what changed")
        if not any(topic in TOPICS for topic in str(story.get("category", "")).split()):
            errors.append(f"{where}: category needs at least one of {', '.join(key for key in TOPICS if key != 'all')}")
    for topic in TOPICS:
        if topic != "all" and not (STATIC / f"assets/og-news-{topic}.png").is_file():
            errors.append(f"TOPICS {topic}: no link preview picture. Add it to scripts/make_news_cards.cjs and run that.")
    updates = []
    for number, item in enumerate(DATA.get("squadUpdates", []), 1):
        updates.append((f"squadUpdates[{number}] ({item.get('title', 'no title')})", item))
        if "beforeLaunch" in item:
            updates.append((f"squadUpdates[{number}] beforeLaunch", item["beforeLaunch"]))
    for where, item in updates:
        for key in ("date", "title", "body"):
            if not item.get(key):
                errors.append(f"{where}: missing {key}")
        check_date(where, item.get("date"))
        if item.get("image"):
            if not item.get("imageAlt"):
                errors.append(f"{where}: image needs imageAlt")
            if not (STATIC / item["image"].lstrip("/")).is_file():
                errors.append(f"{where}: image not found at static{item['image']}")
        if item.get("url"):
            check_url(where, item["url"])
            if not item.get("cta"):
                errors.append(f"{where}: url needs cta (the link text)")
    launch = DATA.get("wrappedLaunch")
    if launch:
        for key in ("at", "label", "title", "highlight", "body", "teaserUrl", "cta"):
            if not launch.get(key):
                errors.append(f"wrappedLaunch: missing {key}")
        if not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d", str(launch.get("at"))):
            errors.append("wrappedLaunch: at must look like 2027-01-01T21:00, in Malaysian time")
        check_url("wrappedLaunch teaserUrl", launch.get("teaserUrl"))
        later = launch.get("nextVideo")
        if later:
            if not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d", str(later.get("from"))):
                errors.append("wrappedLaunch nextVideo: from must look like 2026-12-31T21:05, in Malaysian time")
            check_url("wrappedLaunch nextVideo", later.get("url"))
            if not later.get("cta"):
                errors.append("wrappedLaunch nextVideo: missing cta (the button text)")
    if DATA.get("gameLaunch") and not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d", str(DATA["gameLaunch"])):
        errors.append("gameLaunch: must look like 2027-01-08T21:00, in Malaysian time")
    card = DATA.get("homeCard")
    if card:
        for key in ("from", "until", "label", "title", "highlight", "body", "wrappedYear", "cta"):
            if not card.get(key):
                errors.append(f"homeCard: missing {key}")
        check_date("homeCard from", card.get("from"))
        check_date("homeCard until", card.get("until"))
        if str(card.get("from")) > str(card.get("until")):
            errors.append("homeCard: until is before from")
        if card.get("wrappedYear") not in WRAPPED_EDITIONS:
            errors.append(f"homeCard: wrappedYear must be one of {', '.join(WRAPPED_EDITIONS)}")
    if errors:
        raise SystemExit("content/reference.json has problems:\n  " + "\n  ".join(errors))


def prepare_output(output):
    """Start from an empty folder, but never delete a folder this script did not create."""
    if output.exists():
        if not (output / BUILD_MARKER).is_file() and any(output.iterdir()):
            raise SystemExit(f"Refusing to replace {output}: it is not empty and was not made by build.py.")
        shutil.rmtree(output)
    shutil.copytree(STATIC, output)
    (output / BUILD_MARKER).write_text("Generated by build.py. Edit static/, content/ or build.py instead.\n", encoding="utf-8")
    policy = ROOT / "docs/fn-squad-public-transparency-policy.md"
    (output / "docs").mkdir(exist_ok=True)
    shutil.copy2(policy, output / "docs" / policy.name)


def write_icons(output):
    """Combine the platform marks into one file, so a page makes one request instead of one per icon."""
    symbols = []
    for path in sorted((output / "assets").glob("*.svg")):
        icon_file = re.fullmatch(r'\s*<svg xmlns="http://www.w3.org/2000/svg" (viewBox="[^"]+" fill="[^"]+")>(.*)</svg>\s*', path.read_text(encoding="utf-8"), re.S)
        if not icon_file:
            raise SystemExit(f"static/assets/{path.name}: icons must be <svg xmlns viewBox fill> with plain shapes inside, like the others.")
        symbols.append(f'<symbol id="{path.stem}" {icon_file[1]}>{icon_file[2]}</symbol>')
    (output / "assets/icons.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg">{"".join(symbols)}</svg>', encoding="utf-8")


def minify_css(css):
    """Drop comments and spare whitespace. Quoted strings are kept exactly as written."""
    def tidy(part):
        if part.startswith(('"', "'")):
            return part
        return re.sub(r"\s*([{};,])\s*", r"\1", re.sub(r"\s+", " ", part)).replace(";}", "}")
    css = re.sub(r"""("[^"\n]*"|'[^'\n]*')|/\*.*?\*/""", lambda match: match[1] or "", css, flags=re.S)
    return "".join(tidy(part) for part in re.split(r"""("[^"\n]*"|'[^'\n]*')""", css)).strip()


def minify_js(js):
    """Drop indentation and comments that start a line. Code is left alone, so this stays safe without a JavaScript parser.

    Don't start a line with /* or // inside a multi-line template string.
    """
    js = re.sub(r"^[ \t]*/\*.*?\*/[ \t]*", "", js, flags=re.S | re.M)
    lines = (line.strip() for line in js.splitlines())
    return "\n".join(line for line in lines if line and not line.startswith("//")) + "\n"


def minify(output):
    """Shrink the hand-written CSS and JavaScript in the build. The readable versions stay in static/."""
    stylesheet = output / "styles.css"
    stylesheet.write_text(minify_css(stylesheet.read_text(encoding="utf-8")), encoding="utf-8")
    for script in output.glob("*.js"):
        script.write_text(minify_js(script.read_text(encoding="utf-8")), encoding="utf-8")
    for wrapped in output.glob("wrapped/*/index.html"):
        page = wrapped.read_text(encoding="utf-8")
        page = re.sub(r"(<style>)(.*?)(</style>)", lambda match: match[1] + minify_css(match[2]) + match[3], page, flags=re.S)
        page = re.sub(r"(<script>)(.*?)(</script>)", lambda match: match[1] + minify_js(match[2]) + match[3], page, flags=re.S)
        wrapped.write_text(page, encoding="utf-8")


class InlineScripts(HTMLParser):
    """Collect the text of every script written in a page. Scripts loaded from a file, and data blocks, are left out."""
    def __init__(self, page):
        super().__init__()
        self.found = []
        self.inside = False
        self.feed(page)
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.inside = tag == "script" and "src" not in attrs and attrs.get("type") != "application/ld+json"
        if self.inside:
            self.found.append("")

    def handle_endtag(self, tag):
        self.inside = False

    def handle_data(self, data):
        if self.inside:
            self.found[-1] += data


def script_hashes(page):
    """CSP sources that allow exactly the inline scripts in this page, and no others."""
    return " ".join(f"'sha256-{b64encode(sha256(script.encode()).digest()).decode()}'" for script in InlineScripts(page).found)


def lock_scripts(page, name):
    """Swap 'unsafe-inline' for hashes, so a script slipped into the page can't run. Do this last: any later edit breaks the hash."""
    page, swaps = re.subn(r"(script-src [^;]*)'unsafe-inline'", lambda match: match[1] + script_hashes(page), page, count=1)
    if not swaps:
        raise SystemExit(f"{name}: the Content-Security-Policy needs script-src with 'unsafe-inline', which the build replaces with hashes.")
    return page


def hold_until_launch(page):
    """Send visitors to the launch page until wrappedLaunch. It runs before anything is drawn, so no results flash up.

    This keeps people from peeking, not from digging: the results are still in the page's source and in the public repository.
    """
    target = f"{PAGES_BASE_PATH}/launch/"
    gate = (f"<script>if(Date.now()<Date.parse('{wrapped_launch().isoformat()}')){{document.documentElement.style.display='none';location.replace('{target}')}}</script>"
            f'<noscript><meta http-equiv="refresh" content="0; url={target}"></noscript>')
    return page.replace("<title>", gate + "<title>", 1)


def write_wrapped(output):
    """Check every FN Wrapped edition, then make /wrapped/ open the latest one."""
    folders = sorted(path.name for path in (output / "wrapped").iterdir())
    if folders != sorted(WRAPPED_EDITIONS):
        raise SystemExit(f"static/wrapped/ holds {folders}, but WRAPPED_EDITIONS in build.py lists {list(WRAPPED_EDITIONS)}. "
                         "Old editions stay at their address for good, so don't remove or rename one.")
    for year in WRAPPED_EDITIONS:
        folder = output / "wrapped" / year
        page = (folder / "index.html").read_text(encoding="utf-8")
        if f'<link rel="canonical" href="{PAGES_URL}/wrapped/{year}/">' not in page:
            raise SystemExit(f"static/wrapped/{year}/index.html: the canonical link must be {PAGES_URL}/wrapped/{year}/ (Share uses it).")
        # Older editions still use the shared fonts, logos and stats.js, so a clean-up must not break them.
        for path in sorted(set(re.findall(r"""\.\./\.\./([^"'`)#\s]*)""", page))):
            if not (output / path).exists():
                raise SystemExit(f"static/wrapped/{year}/index.html uses static/{path}, which does not exist.")
        if DATA.get("wrappedLaunch") and year == WRAPPED_EDITIONS[-1]:
            page = hold_until_launch(page)
        (folder / "index.html").write_text(lock_scripts(page, f"static/wrapped/{year}/index.html"), encoding="utf-8")
    # The page is copied, not redirected, so it opens at once and link previews work. Its address changes to
    # the edition's own before stats.js runs, so copied links stay right and each edition has one set of counts.
    home = f"{PAGES_BASE_PATH}/wrapped/{year}/"
    page = page.replace("../../", f"{PAGES_BASE_PATH}/")
    page = page.replace("</title>", f"</title><script>history.replaceState(null,'','{home}'+location.search+location.hash)</script>", 1)
    (output / "wrapped/index.html").write_text(lock_scripts(page, "wrapped/index.html"), encoding="utf-8")


def moved_page(route, title):
    """A small page at an old address that forwards to the current one."""
    return f'''<!doctype html>
<html lang="en-MY"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src {script_hashes(f"<script>{MOVED_SCRIPT}</script>")}; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, follow"><link rel="canonical" href="{PAGES_URL}{route}"><title>{esc(title)} · {SITE_NAME}</title><noscript><meta http-equiv="refresh" content="0; url={PAGES_BASE_PATH}{route}"></noscript></head>
<body><p>This page has moved. <a id="destination" href="{route}">Continue to {esc(title)}</a>.</p><script>{MOVED_SCRIPT}</script></body></html>'''


def build(output=DIST):
    validate_content()
    prepare_output(output)
    write_icons(output)
    stats = output / "stats.js"
    stats.write_text(stats.read_text(encoding="utf-8").replace("__STATS_WEBSITE_ID__", STATS_ID), encoding="utf-8")
    # The card is up from 00:00 on its first day to the end of its last day, Malaysian time.
    card = DATA.get("homeCard")
    start = f'{card["from"]}T00:00:00+08:00' if card else ""
    end = f'{date.fromisoformat(card["until"]) + timedelta(days=1)}T00:00:00+08:00' if card else ""
    launch = wrapped_launch().isoformat() if DATA.get("wrappedLaunch") else ""
    later = DATA.get("wrappedLaunch", {}).get("nextVideo")
    video = f'{later["from"]}:00+08:00' if later else ""
    theme = output / "theme.js"
    theme.write_text(theme.read_text(encoding="utf-8").replace("__HOME_CARD_FROM__", start).replace("__HOME_CARD_END__", end).replace("__WRAPPED_LAUNCH__", launch).replace("__NEXT_VIDEO__", video).replace("__GAME_LAUNCH__", f'{DATA["gameLaunch"]}:00+08:00' if DATA.get("gameLaunch") else "1970-01-01"), encoding="utf-8")
    minify(output)

    def write_page(path, document):
        # Templates use site-relative paths. Mount navigation and assets under the Pages project path.
        document = ROOT_LINK.sub(lambda link: f"{link[1]}{PAGES_BASE_PATH}{link[2]}", document)
        document = ROOT_SRCSET.sub(lambda srcset: re.sub(r'(["\s])/(?!/)', rf"\1{PAGES_BASE_PATH}/", srcset[0]), document)
        # Keep 10:00 and PM on the same line.
        document = re.sub(r"(\d:[0-5]\d) ([AP]M)\b", "\\1\u00a0\\2", document)
        path.write_text(document, encoding="utf-8")

    for route, title, description, render in PAGES:
        directory = output / route.strip("/")
        directory.mkdir(parents=True, exist_ok=True)
        write_page(directory / "index.html", layout(route, title, description, render()))
        if route != "/":
            # Old flat URLs (/about.html) forward to the current pages and keep any #section.
            legacy = output / (route.strip("/") + ".html")
            write_page(legacy, moved_page(route, title))
    # Hand-made pages that changed address after people had the link.
    for old, (route, title) in MOVED_PAGES.items():
        (output / old).mkdir()
        write_page(output / old / "index.html", moved_page(route, title))
    for story in DATA["stories"]:
        route = story_route(story)
        directory = output / route.strip("/")
        directory.mkdir(parents=True)
        write_page(directory / "index.html", layout(route, story["title"], story_summary(story), story_page(story), share=story_picture(story), extra=(story_data(story),)))
    (output / "freakynews/feed.xml").write_text(news_feed(), encoding="utf-8")
    write_page(output / "404.html", layout("/404/", "Page not found", "Find your way back to FN Squad.", intro("/404/", "404", "Page not found", "The link may have moved. Try the homepage or the official community directory.", button("Back to FN Squad", "/", "ink") + button("Official links", "/community/#official-links")), error=True))
    if DATA.get("wrappedLaunch"):
        (output / "launch").mkdir()
        # error=True keeps it out of search and the sitemap: it only matters until the launch.
        write_page(output / "launch/index.html", layout("/launch/", "FN Wrapped launch", "FN Wrapped 2025–26 is on its way. See the countdown and watch the teaser.", launch_page(), error=True))

    def entry(route):
        lastmod = f"<lastmod>{DATA['updated']}</lastmod>" if route in DATED_ROUTES else ""
        return f"  <url><loc>{PAGES_URL}{route}</loc>{lastmod}</url>\n"
    stories = "".join(f"  <url><loc>{PAGES_URL}{story_route(story)}</loc><lastmod>{story_changed(story)}</lastmod></url>\n" for story in newest_stories())
    urls = "".join(entry(route) for route in [*(page[0] for page in PAGES), *STATIC_SITEMAP])
    (output / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + stories + '</urlset>\n', encoding="utf-8")
    # Crawlers only read the domain-root robots.txt (fnsquadofficial/fnsquadofficial.github.io); this copy is informational.
    (output / "robots.txt").write_text(f"User-agent: *\nAllow: {PAGES_BASE_PATH}/\nSitemap: {PAGES_URL}/sitemap.xml\n", encoding="utf-8")
    (output / "search.json").write_text(search_index(), encoding="utf-8")
    write_wrapped(output)
    return output


def serve(output, port):
    """Preview the build at /v2/, the same path GitHub Pages uses, with the site's 404 page."""
    from functools import partial
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

    class Handler(SimpleHTTPRequestHandler):
        def translate_path(self, path):
            route = urlsplit(path).path
            if route == PAGES_BASE_PATH:
                route += "/"
            inner = route[len(PAGES_BASE_PATH):] if route.startswith(PAGES_BASE_PATH + "/") else "/__missing__"
            return super().translate_path(inner)

        def send_error(self, code, message=None, explain=None):
            if code != 404:
                return super().send_error(code, message, explain)
            body = (output / "404.html").read_bytes()
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)

        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            super().end_headers()

    server = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(output)))
    print(f"Previewing at http://localhost:{port}{PAGES_BASE_PATH}/  (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--target", choices=("github-pages",), default="github-pages", help="Kept for older instructions. GitHub Pages is the only target.")
    parser.add_argument("--output", type=Path, default=DIST, help="Folder to build into (default: dist). It is emptied first.")
    parser.add_argument("--serve", action="store_true", help="Serve the build at http://localhost:PORT/v2/ after building.")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    out = build(args.output.resolve())
    print(f"Built {out.relative_to(ROOT) if out.is_relative_to(ROOT) else out}")
    if args.serve:
        serve(out, args.port)
