"""Check the built site in dist/ before it is deployed.

Fails on missing local files or #anchors, duplicate IDs, images without alt text or size,
URLs outside /v2/, unsafe new-tab links, missing page titles, descriptions or canonicals,
broken structured data, dates or times that aren't written the Malaysian way, and sitemap entries
that don't match the pages.
"""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1] / 'dist'
ORIGIN = 'fnsquadofficial.github.io'
BASE = '/v2/'
SITE = f'https://{ORIGIN}{BASE[:-1]}'
# People should read 29 December 2026 and 10:00 PM, not 2026-12-29 and 22:00. Lap times such as 1:30.076 are fine.
NOT_MALAYSIAN = re.compile(r'(?<![\w/-])20\d\d-(?:0[1-9]|1[0-2])(?:-\d\d)?(?![\w-])|(?<![\d:])(?:[01]?\d|2[0-4]):[0-5]\d(?![\d:]|\.\d|\s?[AP]M)')


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.tags = []
        self.title = ''
        self.h1 = 0
        self.json_ld = []
        self.words = []
        self._code = None
        self._in = None
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag in ('script', 'style'):
            self._code = tag
        self.words += [attrs[key] for key in ('alt', 'aria-label', 'title', 'placeholder') if attrs.get(key)]
        if tag == 'meta' and (attrs.get('name') or attrs.get('property') or '').endswith(('description', 'title')):
            self.words.append(attrs.get('content') or '')
        if tag == 'h1':
            self.h1 += 1
        if tag == 'title' or (tag == 'script' and attrs.get('type') == 'application/ld+json'):
            self._in = tag
            if tag == 'script':
                self.json_ld.append('')

    def handle_endtag(self, tag):
        if tag == self._code:
            self._code = None
        if tag == self._in:
            self._in = None

    def handle_data(self, data):
        if not self._code:
            self.words.append(data)
        if self._in == 'title':
            self.title += data
        elif self._in == 'script':
            self.json_ld[-1] += data

    def meta(self, key, value):
        return next((a.get('content', '') for t, a in self.tags if t == 'meta' and a.get(key) == value), None)

    def link(self, rel):
        return next((a.get('href', '') for t, a in self.tags if t == 'link' and rel in (a.get('rel') or '').split()), None)


def page_url(root, path):
    """The public URL GitHub Pages serves this file at."""
    rel = path.relative_to(root).as_posix()
    if rel == 'index.html':
        return SITE + '/'
    if rel.endswith('/index.html'):
        return f'{SITE}/{rel[:-len("index.html")]}'
    return f'{SITE}/{rel}'


def check_links(root, pages, path, page, errors):
    label = path.relative_to(root)
    references = 0
    for tag, attrs in page.tags:
        if tag == 'img':
            if 'alt' not in attrs:
                errors.append(f'{label}: image missing alt attribute: {attrs.get("src", "")[:60]}')
            if not ('width' in attrs and 'height' in attrs):
                errors.append(f'{label}: image missing width/height (prevents layout shift): {attrs.get("src") or attrs.get("id")}')
        if tag == 'a' and attrs.get('target') == '_blank' and 'noopener' not in (attrs.get('rel') or ''):
            errors.append(f'{label}: new-tab link without rel="noopener": {attrs.get("href")}')
        for key in ('href', 'src'):
            if key not in attrs:
                continue
            url = urlsplit(attrs[key])
            if url.netloc and url.netloc != ORIGIN:
                continue
            if url.scheme and url.scheme not in ('http', 'https'):
                continue
            if tag in ('link', 'meta') and url.netloc:
                continue  # canonical and og:url are absolute by design and checked below
            route = unquote(url.path)
            if route.startswith('/'):
                if not route.startswith(BASE):
                    errors.append(f'{label}: URL outside V2: {attrs[key]}')
                    continue
                target = root / route[len(BASE):]
            else:
                target = path.parent / route if route else path
            target = target.resolve()
            if not target.is_relative_to(root):
                errors.append(f'{label}: URL escapes public directory: {attrs[key]}')
                continue
            if target.is_dir():
                target /= 'index.html'
            references += 1
            if not target.is_file():
                errors.append(f'{label}: missing file: {attrs[key]}')
            elif url.fragment and target in pages:
                target_ids = {a.get('id') for _, a in pages[target].tags}
                if unquote(url.fragment) not in target_ids:
                    errors.append(f'{label}: missing anchor: {attrs[key]}')
            elif url.fragment and target.suffix == '.svg' and f'id="{unquote(url.fragment)}"' not in target.read_text(encoding='utf-8'):
                errors.append(f'{label}: missing icon: {attrs[key]}')
        for candidate in (attrs.get('srcset') or '').split(','):
            source = candidate.split()[0] if candidate.split() else ''
            if source and not (source.startswith(BASE) and (root / source[len(BASE):]).is_file()):
                errors.append(f'{label}: missing srcset image: {source}')
    return references


def check_page(root, path, page, errors):
    """Head and metadata rules. Returns the canonical URL if the page should be in search results."""
    label = path.relative_to(root)
    html_tag = next((a for t, a in page.tags if t == 'html'), {})
    if not html_tag.get('lang'):
        errors.append(f'{label}: <html> has no lang attribute')
    if not page.title.strip():
        errors.append(f'{label}: missing <title>')
    if page.meta('name', 'viewport') is None:
        errors.append(f'{label}: missing viewport meta tag')
    csp = page.meta('http-equiv', 'Content-Security-Policy')
    if csp is not None and "'unsafe-inline'" not in csp:
        # The strict policy blocks style="" attributes and inline <style>/<script>; put styles in styles.css.
        for tag, attrs in page.tags:
            if 'style' in attrs or tag == 'style':
                errors.append(f'{label}: inline style on <{tag}> is blocked by the page CSP')
                break
    for words in page.words:
        for found in NOT_MALAYSIAN.findall(words):
            errors.append(f'{label}: write {found} the Malaysian way, like 29 December 2026 or 10:00 PM: {words.strip()[:60]}')
    ids = [attrs['id'] for _, attrs in page.tags if 'id' in attrs]
    for value, count in Counter(ids).items():
        if count > 1:
            errors.append(f'{label}: duplicate id {value}')
    for block in page.json_ld:
        try:
            json.loads(block)
        except ValueError as error:
            errors.append(f'{label}: structured data is not valid JSON ({error})')
    robots = page.meta('name', 'robots') or ''
    if 'noindex' in robots:
        return None
    if not page.meta('name', 'description'):
        errors.append(f'{label}: missing meta description')
    if page.h1 != 1:
        errors.append(f'{label}: expected one <h1>, found {page.h1}')
    story = path.parent.parent.name == 'freakynews'
    if not story and 'id="bm"' not in path.read_text(encoding='utf-8'):
        errors.append(f'{label}: no Malay section (id="bm")')
    canonical = page.link('canonical')
    if canonical != page_url(root, path):
        errors.append(f'{label}: canonical is {canonical!r}, expected {page_url(root, path)!r}')
    return canonical


def check_sitemap(root, indexable, errors):
    sitemap = root / 'sitemap.xml'
    if not sitemap.is_file():
        errors.append('sitemap.xml is missing')
        return
    listed = re.findall(r'<loc>([^<]+)</loc>', sitemap.read_text(encoding='utf-8'))
    for url, count in Counter(listed).items():
        if count > 1:
            errors.append(f'sitemap.xml: {url} is listed {count} times')
    for url in listed:
        if url not in indexable:
            errors.append(f'sitemap.xml: {url} is not an indexable page (missing, noindex or wrong canonical)')
    for url in sorted(set(indexable) - set(listed)):
        errors.append(f'sitemap.xml: indexable page {url} is not listed')


def check(root):
    root = root.resolve()
    pages = {p: Page(p.read_text(encoding='utf-8')) for p in sorted(root.rglob('*.html'))}
    errors = []
    references = 0
    indexable = set()
    if not pages:
        errors.append('No generated HTML pages found')
    for path, page in pages.items():
        references += check_links(root, pages, path, page, errors)
        canonical = check_page(root, path, page, errors)
        if canonical:
            indexable.add(canonical)
    if pages:
        check_sitemap(root, indexable, errors)
    return errors, len(pages), references


if __name__ == '__main__':
    errors, pages, references = check(ROOT)
    if errors:
        print('\n'.join(errors), file=sys.stderr)
        sys.exit(1)
    print(f'Validated {pages} HTML files and {references} local references.')
