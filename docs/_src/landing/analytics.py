"""Cloudflare Web Analytics for public marketing pages."""

BEACON_SRC = 'https://static.cloudflareinsights.com/beacon.min.js'
BEACON = ("<!-- Cloudflare Web Analytics -->"
          "<script type='module' src='" + BEACON_SRC + "' "
          "data-cf-beacon='{\"token\": \"167da06a6ffb4c49ab450dd41ebb599c\"}'></script>"
          "<!-- End Cloudflare Web Analytics -->")
EVENTS_SRC = '/assets/by-events-v1.js'
EVENTS = f'<script defer src="{EVENTS_SRC}" referrerpolicy="no-referrer"></script>'


def inject_analytics(page):
    """Add the public page beacon and anonymous counters once per marketing page."""
    if page.count('</body>') != 1:
        raise ValueError('Expected exactly one closing body tag')
    for src, tag in ((BEACON_SRC, BEACON), (EVENTS_SRC, EVENTS)):
        if page.count(src) > 1:
            raise ValueError(f'Duplicate analytics script: {src}')
        if src not in page:
            page = page.replace('</body>', tag + '</body>', 1)
    return page
