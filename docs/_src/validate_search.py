"""Offline search checks for the rendered site. Run after render.py.

python3 docs/_src/validate_search.py [path/to/docs]

The sitemap defines the public marketing pages. Other destinations (e.g. the
booking form and the POS demo) are checked as link targets only. This does not
fetch remote pages, submit URLs or test search engine indexing.
"""
import argparse
from collections import Counter, defaultdict
from datetime import date
import json
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urljoin, urlsplit
from urllib.robotparser import RobotFileParser

from lxml import etree, html


HOME = "https://bookingyou.app/"
SM = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
XHTML = "{http://www.w3.org/1999/xhtml}"
LEGAL = {HOME + "privacy/", HOME + "terms/"}  # One document per policy, multiple languages.
BOTS = ("Googlebot", "bingbot", "OAI-SearchBot", "PerplexityBot", "Claude-SearchBot")
META_BOTS = {"robots"} | {bot.lower() for bot in BOTS}
PAGE_TYPES = {"WebPage", "AboutPage", "CollectionPage", "ItemPage"}
RATING_FIELDS = {"aggregateRating", "ratingValue", "reviewRating"}


def clean(value):
    return " ".join(value.split())


def objects(value):
    """Walk JSON-LD objects, including arrays, @graph and embedded entities."""
    if isinstance(value, dict):
        yield value
        value = value.values()
    elif not isinstance(value, list):
        return
    for child in value:
        yield from objects(child)


class Audit:
    def __init__(self, docs):
        self.docs = docs.resolve()
        self.errors = []
        self.clusters = {}
        self.modified = {}
        self.anchors = {}
        self.links = defaultdict(set)
        self.texts = {"title": {}, "description": {}}
        self.robots = RobotFileParser()
        self.targets = set()
        self.page_count = 0

    def error(self, url, message):
        self.errors.append(f"{url.removeprefix(HOME[:-1])}  {message}")

    def alternates(self, url, nodes, source):
        result = {}
        for node in nodes:
            key = node.get("hreflang", "").lower()
            href = node.get("href", "")
            if not key or not href or node.get("rel") != "alternate" or key in result:
                self.error(url, f"{source} invalid or repeated alternate {key!r} → {href!r}")
            result[key] = href
        return result

    def discovery(self):
        rules = (self.docs / "robots.txt").read_text(encoding="utf-8").splitlines()
        self.robots.parse(rules)
        if HOME + "sitemap.xml" not in (self.robots.site_maps() or []):
            self.error("/robots.txt", "missing production sitemap declaration")
        tree = etree.parse(str(self.docs / "sitemap.xml"), etree.XMLParser(resolve_entities=False))
        for entry in tree.findall(SM + "url"):
            url = entry.findtext(SM + "loc") or ""
            if not url.startswith(HOME) or "?" in url or "#" in url or url in self.clusters:
                self.error("/sitemap.xml", f"invalid or duplicate loc {url!r}")
                continue
            self.clusters[url] = self.alternates(url, entry.findall(XHTML + "link"), "sitemap")
            dates = entry.findall(SM + "lastmod")
            if url in LEGAL and not dates:
                continue
            try:
                if len(dates) != 1:
                    raise ValueError
                value = dates[0].text or ""
                if date.fromisoformat(value).isoformat() != value:
                    raise ValueError
                self.modified[url] = value
            except ValueError:
                self.error(url, "expected exactly one sitemap lastmod date (YYYY-MM-DD)")
        if HOME not in self.clusters:
            self.error("/sitemap.xml", "missing canonical homepage")
        for url, group in self.clusters.items():
            locales = {href for lang, href in group.items() if lang != "x-default"}
            if url not in LEGAL and group.get("x-default") not in locales:
                self.error(url, "missing language cluster or x-default does not target a locale")
            for target in set(group.values()):
                if self.clusters.get(target) != group:
                    self.error(url, f"non-reciprocal or missing sitemap alternate {target}")

    def file(self, path):
        local = self.docs / unquote(path).lstrip("/")
        if path.endswith("/"):
            local /= "index.html"
        if ".." in local.parts or "_src" in local.parts or not local.is_file():
            return None
        return local

    def link(self, url, base, raw, *, anchor=False):
        try:
            ref = urlsplit(urljoin(base, raw.strip()))
        except ValueError:
            self.error(url, f"malformed link {raw!r}")
            return
        if ref.scheme == "file" or ref.hostname in {"localhost", "127.0.0.1", "::1"}:
            self.error(url, f"development URL in public output {raw!r}")
            return
        if ref.hostname not in {"bookingyou.app", "www.bookingyou.app"}:
            return
        path = ref.path or "/"
        dest = HOME[:-1] + path
        file = self.file(path)
        if not file:
            self.error(url, f"missing local target {raw!r} → {path}")
            return
        self.targets.add(dest)
        if anchor and dest in self.clusters:
            self.links[url].add(dest)
        fragment = unquote(ref.fragment).split(":~:text=", 1)[0]
        if fragment and file.suffix == ".html":
            if file not in self.anchors:
                doc = html.document_fromstring(file.read_text(encoding="utf-8"))
                self.anchors[file] = set(doc.xpath("//@id | //a/@name"))
            if fragment not in self.anchors[file]:
                self.error(url, f"missing fragment {raw!r} → {path}#{fragment}")

    def page_links(self, url, doc):
        base = urljoin(url, doc.xpath("string(//head/base[1]/@href)"))
        if not base.startswith(HOME):
            self.error(url, f"non-production base URL {base!r}")
        for node in doc.xpath("//*[@src or @href or @srcset]"):
            if node.tag == "base":
                continue
            for attr in ("src", "href"):
                if attr in node.attrib:
                    self.link(url, base, node.get(attr), anchor=node.tag in ("a", "area") and attr == "href")
            srcset = node.get("srcset", "")
            if srcset and "data:" not in srcset:
                for src in srcset.split(","):
                    if src.strip():
                        self.link(url, base, src.split()[0])
        for image in doc.xpath('//meta[@property="og:image" or @name="twitter:image"]/@content'):
            self.link(url, base, image)

    def schema(self, url, doc, language):
        found = False
        visible = clean(" ".join(doc.xpath("//body//text()[not(ancestor::script or ancestor::style)]")))
        for script in doc.xpath('//script[@type="application/ld+json"]'):
            try:
                data = json.loads(script.text or "")
            except ValueError as exc:
                self.error(url, f"invalid JSON-LD at line {script.sourceline}: {exc}")
                continue
            for item in objects(data):
                kind = item.get("@type", [])
                names = kind if isinstance(kind, list) else [kind]
                if not all(isinstance(name, str) for name in names):
                    self.error(url, f"invalid JSON-LD @type {kind!r}")
                    continue
                types = set(names)
                # No verified ratings dataset is published on these pages.
                if types & {"Rating", "AggregateRating"} or RATING_FIELDS & item.keys():
                    self.error(url, "unsupported ratings in JSON-LD")
                # Entity @ids need not correspond to visible element IDs.
                for key, value in item.items():
                    if key != "@id" and isinstance(value, str) and value.startswith(HOME):
                        self.link(url, url, value)
                if types & PAGE_TYPES:
                    found = True
                    if "dateModified" in item and item["dateModified"] != self.modified.get(url):
                        self.error(url, "JSON-LD dateModified differs from sitemap lastmod")
                    if item.get("url") != url or item.get("inLanguage") != language:
                        self.error(url, f"JSON-LD {kind} must use canonical url and inLanguage={language!r}")
                if "FAQPage" in types and item.get("inLanguage", language) != language:
                    self.error(url, "FAQPage language mismatch")
                if "Question" in types:
                    answer = item.get("acceptedAnswer") or {}
                    for text in (item.get("name"), answer.get("text") if isinstance(answer, dict) else None):
                        if not isinstance(text, str) or not clean(text) or clean(text) not in visible:
                            self.error(url, f"JSON-LD FAQ text missing from body: {str(text)[:80]!r}")
        if not found and url not in LEGAL:
            self.error(url, "missing page-level JSON-LD")

    def page(self, url):
        file = self.file(urlsplit(url).path)
        if not file:
            self.error(url, "sitemap target not found")
            return
        doc = html.document_fromstring(file.read_text(encoding="utf-8"))
        self.page_count += 1
        language = doc.get("lang", "")
        if not language:
            self.error(url, "missing html lang")
        for bot in BOTS:
            if not self.robots.can_fetch(bot, url):
                self.error(url, f"robots.txt blocks {bot}")
        for meta in doc.xpath("//head/meta[@name]"):
            if meta.get("name").lower() in META_BOTS:
                if re.search(r"\b(?:noindex|none)\b", meta.get("content", ""), re.I):
                    self.error(url, "noindex directive on sitemap page")
        if doc.xpath('//head/link[@rel="canonical"]/@href') != [url]:
            self.error(url, "expected exactly one self-referencing canonical")
        alts = self.alternates(url, doc.xpath("//head/link[@hreflang]"), "HTML")
        if alts != self.clusters[url]:
            self.error(url, "HTML and sitemap language alternates differ")
        if alts and alts.get(language.lower()) != url:
            self.error(url, f"missing self alternate for {language!r}")
        if url not in LEGAL and len(doc.xpath("//h1")) != 1:
            self.error(url, "expected one h1")
        for key, xpath in (("title", "//head/title/text()"),
                           ("description", '//head/meta[@name="description"]/@content')):
            values = doc.xpath(xpath)
            if len(values) != 1 or not clean(values[0]):
                self.error(url, f"missing, empty or repeated {key}")
            else:
                text = clean(values[0])
                if key == "description" and not 25 <= len(text) <= 160:
                    self.error(url, f"meta description has {len(text)} characters, expected 25–160")
                original = self.texts[key].setdefault(text.casefold(), url)
                if original != url:
                    self.error(url, f"duplicate {key} shared with {original}")
        # Decorative images must have explicit alt="", meaningful images
        # need a text equivalent. Do not fill decorative alt with keywords.
        for image in doc.xpath("//img[not(@alt)]"):
            self.error(url, f"missing alt attribute: {image.get('src')}")
        for image in doc.xpath('//img[contains(@src,"assets/deck-poster-") or @data-asset="dashboard" or @data-asset="slots"]'):
            if not clean(image.get("alt", "")):
                self.error(url, f"empty poster or screenshot alt: {image.get('src')}")
        for key, count in Counter(doc.xpath("//@id")).items():
            if count > 1:
                self.error(url, f"duplicate id {key!r}")
        self.schema(url, doc, language)
        self.page_links(url, doc)

    def run(self):
        self.discovery()
        for url in self.clusters:
            self.page(url)
        notes = (self.docs / "llms.txt").read_text(encoding="utf-8")
        for link in re.findall(r"\]\(([^)\s]+)", notes):
            self.link("/llms.txt", HOME, link)
        # hreflang, JSON-LD and llms.txt references are not navigable anchors.
        seen, todo = set(), {HOME}
        while todo:
            url = todo.pop()
            seen.add(url)
            todo.update(self.links[url] - seen)
        for orphan in sorted(self.clusters.keys() - seen):
            self.error(orphan, "unreachable via <a href> from /")
        for error in self.errors:
            print(error, file=sys.stderr)
        print(f"Search checks: {self.page_count} pages, {len(self.targets)} local destinations, "
              f"{len(self.errors)} issues.")
        return int(bool(self.errors))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("docs", nargs="?", type=Path, default=Path(__file__).resolve().parents[1])
    try:
        sys.exit(Audit(parser.parse_args().docs).run())
    except (OSError, etree.LxmlError, UnicodeError) as exc:
        sys.exit(f"Cannot read generated site: {exc}")
