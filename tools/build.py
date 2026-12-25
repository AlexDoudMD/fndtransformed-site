#!/usr/bin/env python3
"""Builds the FND Transformed site.

  dist/      the real multi-page site, ready to drop onto Netlify
  preview/   one self-contained index.html with every page inside it,
             for looking at the site before it goes live

Edit the words in src/pages/*.html, then run:  python3 tools/build.py
"""
import html, json, pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, DIST, PREV = ROOT / "src", ROOT / "dist", ROOT / "preview"
SITE = "https://fndtransformed.org"
LEAFLET = ROOT / "tools" / "node_modules" / "leaflet" / "dist"

NAV = [("what-is-fnd", "What FND is"), ("therapy", "Why therapy helps"),
       ("find-a-counselor", "Find a counselor"), ("map", "Counselor map"),
       ("videos", "Videos"), ("join", "Peer group"), ("clinicians", "For clinicians")]
CALM_BOOT = "<script>try{if(localStorage.getItem('fnd-calm')==='1')document.documentElement.setAttribute('data-calm','')}catch(e){}</script>"
BYLINE = {"what-is-fnd", "therapy", "find-a-counselor"}
UPDATED, UPDATED_TEXT = "2026-12-24", "December 2026"
ORDER = ["index", "path", "care-team", "what-is-fnd", "explain", "episode-plan", "therapy", "find-a-counselor", "my-list", "for-my-counselor",
         "map", "videos", "therapists", "ed", "signs", "residents", "handout", "privacy",
         "join", "thanks", "clinicians", "listing-thanks", "404"]
PREVIEW_FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">'
         '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         '<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:ital,wght@0,400;0,700;1,400'
         '&family=Fraunces:opsz,wght@9..144,600&display=swap" rel="stylesheet">')
FONTS = ('<link rel="preload" href="/assets/fonts/atkinson-hyperlegible-next-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>')
FOOT_TEXT = ("This site offers general education and is not medical advice or a substitute for care from your own "
             "clinician. If you are having a medical emergency, call 911. If you are thinking about suicide or are "
             "in emotional crisis, call or text 988.")
FAVICON = ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' "
           "fill='#1d5c63'/><path d='M14 44c8 0 8-24 18-24s10 24 18 24' fill='none' stroke='#fff' stroke-width='6' "
           "stroke-linecap='round'/></svg>")


def slugify(text):
    text = re.sub(r"<[^>]+>", "", html.unescape(text)).lower()
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text


def load_pages():
    pages = {}
    for f in sorted((SRC / "pages").glob("*.html")):
        raw = f.read_text()
        m = re.match(r"<!--meta\n(.*?)\n-->\n", raw, re.S)
        if not m:
            sys.exit(f"{f.name}: missing meta block")
        meta = dict(line.split(": ", 1) for line in m.group(1).splitlines())
        body = raw[m.end():]

        # give every h2 outside the sources box an id, so sections can be linked to
        def add_id(mm):
            attrs, inner = mm.group(1), mm.group(2)
            if "id=" in attrs or inner.strip() == "Sources":
                return mm.group(0)
            return f'<h2 id="{slugify(inner)}"{attrs}>{inner}</h2>'
        body = re.sub(r"<h2([^>]*)>(.*?)</h2>", add_id, body)
        if meta["slug"] in BYLINE:
            body = body.replace("</h1>", "</h1>\n  <p class=\"small byline\">By Alex Doud, MD, neurologist. Updated "
                                + UPDATED_TEXT + ".</p>", 1)
        if meta["slug"] == "map":
            body = body.replace('<ul class="plist" id="p-list"></ul>',
                                '<ul class="plist" id="p-list">' + static_practices() + '</ul>')
        body = re.sub(r"<!--qr:(.*?)-->", lambda m: qr_svg(m.group(1)), body)
        meta["body"] = body
        pages[meta["slug"]] = meta
    return pages


def gated(p, body):
    """Encrypt a page body with the shared access code so the published file holds only ciphertext."""
    if not p.get("gate"):
        return body
    import base64, hashlib
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    code = (ROOT / "RESIDENTS-ACCESS-CODE.txt").read_text().strip().lower()
    salt = hashlib.sha256(("fnd-salt:" + code).encode()).digest()[:16]
    key = hashlib.pbkdf2_hmac("sha256", code.encode(), salt, 200000, 32)
    iv = hashlib.sha256(body.encode() + key).digest()[:12]
    ct = AESGCM(key).encrypt(iv, body.encode(), None)
    data = json.dumps({k: base64.b64encode(v).decode() for k, v in (("s", salt), ("i", iv), ("c", ct))})
    return f'''<div class="col" data-gate>
  <p class="eyebrow">For residents and students</p>
  <h1>FND for residents</h1>
  <p class="lead">This section is for clinicians in training. Enter the access code you were given.</p>
  <form class="zip" data-gate-form novalidate>
    <label for="gate-code">Access code</label>
    <div class="zip-row"><input type="text" id="gate-code" autocomplete="off" autocapitalize="none" spellcheck="false" style="max-width:18rem"> <button class="btn" type="submit">Open</button></div>
    <p class="small" data-gate-msg aria-live="polite"></p>
  </form>
  <p class="small">Looking for patient information? <a href="{"#home" if p.get("_preview") else "/"}">Start here</a>.</p>
  <script type="application/json" data-gate-data>{data}</script>
</div>
<div data-gate-out hidden></div>'''


def qr_svg(url):
    """QR code as inline SVG, drawn at build time so the page calls no outside service."""
    import qrcode
    q = qrcode.QRCode(border=2, error_correction=qrcode.constants.ERROR_CORRECT_M)
    q.add_data(url)
    q.make()
    m = q.get_matrix()
    n = len(m)
    d = "".join(f"M{x} {y}h1v1h-1z" for y, row in enumerate(m) for x, on in enumerate(row) if on)
    return (f'<svg viewBox="0 0 {n} {n}" role="img" aria-label="QR code for {html.escape(url)}" '
            f'shape-rendering="crispEdges"><rect width="{n}" height="{n}" fill="#fff"/><path d="{d}" fill="#000"/></svg>')


def static_practices():
    """Plain HTML copy of the list, so search engines and no-script visitors see it. map.js replaces it."""
    data = json.loads((SRC / "assets" / "counselors.json").read_text())["practices"]
    out = []
    for r in data:
        e = html.escape
        bits = [b for b in (r["phone"], r["web"]) if b]
        cbt = "Says it offers CBT" if r["cbt"] == "stated" else "CBT not confirmed"
        out.append(f'<li><article class="practice"><h3>{e(r["name"])}</h3>'
                   f'<p class="where">{e(r["address"] or r["city"])} \u00b7 {e(r["kind"])}</p>'
                   f'<p class="pnote">{e(cbt)}. {e(" \u00b7 ".join(bits))}</p>'
                   f'<p class="unconf">Not yet confirmed by this practice.</p></article></li>')
    return "".join(out)


def schema(slug, p, href):
    """JSON-LD structured data for search engines."""
    url = SITE + href(slug)
    author = {"@type": "Person", "name": "Alex Doud, MD", "jobTitle": "Neurologist",
              "honorificSuffix": "MD", "url": SITE + "/#about"}
    org = {"@type": "Organization", "name": "FND Transformed", "url": SITE + "/", "founder": author}
    graph = []
    if slug == "index":
        graph += [{"@type": "WebSite", "name": "FND Transformed", "url": SITE + "/",
                   "description": p["description"], "publisher": org}, org]
    elif slug in BYLINE:
        graph.append({"@type": "MedicalWebPage", "headline": p["title"], "description": p["description"],
                      "url": url, "inLanguage": "en-US", "dateModified": UPDATED, "datePublished": UPDATED,
                      "author": author, "publisher": org,
                      "audience": {"@type": "PeopleAudience", "healthCondition": {
                          "@type": "MedicalCondition", "name": "Functional neurological disorder"}},
                      "about": {"@type": "MedicalCondition", "name": "Functional neurological disorder",
                                "alternateName": ["FND", "Functional neurologic disorder", "Conversion disorder",
                                                  "Functional neurological symptom disorder"]}})
    else:
        graph.append({"@type": "WebPage", "name": p["title"], "description": p["description"], "url": url,
                      "dateModified": UPDATED, "publisher": org})
    if slug != "index":
        label = dict(NAV).get(slug, p["title"])
        graph.append({"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": SITE + "/"},
            {"@type": "ListItem", "position": 2, "name": label, "item": url}]})
    blob = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False).replace("</", "<\\/")
    return f'<script type="application/ld+json">{blob}</script>'


def check_ids(pages):
    seen = {("home" if s == "index" else s): "page section" for s in pages}   # section ids used by the preview
    for slug, p in pages.items():
        for i in re.findall(r'\sid="([^"]+)"', p["body"]):
            if i in seen:
                sys.exit(f'duplicate id "{i}" in {slug} and {seen[i]}')
            seen[i] = slug
    known_routes = {"/" + s for s in pages} | {"/"}
    for slug, p in pages.items():
        for href in re.findall(r'href="(/[^"]*|#[^"]*)"', p["body"]):
            path, _, frag = href.partition("#")
            if path and path not in known_routes and not path.startswith("/assets"):
                sys.exit(f"{slug}: link to unknown page {href}")
            if frag and frag not in seen:
                sys.exit(f"{slug}: link to unknown anchor {href}")
    return seen


def header(current, href):
    items = "".join(
        f'<li><a href="{href(s)}"{" aria-current=\"page\"" if s == current else ""} data-nav="{s}">{label}</a></li>'
        for s, label in NAV)
    return (f'<a class="skip" href="#main">Skip to the page content</a>'
            f'<header class="site-head"><div class="in"><a class="brand" href="{href("index")}">FND Transformed</a>'
            f'<div class="comfort"><button type="button" data-calm-toggle aria-pressed="false">Bad-day mode</button>'
            f'<button type="button" data-listen hidden>Listen to this page</button></div>'
            f'<nav aria-label="Main"><ul class="site-nav">{items}</ul></nav></div></header>')


def footer(href):
    links = "".join(f'<a href="{href(s)}">{label}</a>' for s, label in NAV)
    return (f'<footer class="site-foot"><div class="in"><nav aria-label="Footer">'
            f'<a href="{href("index")}">Home</a><a href="{href("path")}">Your path</a><a href="{href("care-team")}">Care team</a>{links}'
            f'<a href="{href("explain")}">Explain it</a><a href="{href("episode-plan")}">Episode plan</a>'
            f'<a href="{href("my-list")}">My counselor list</a><a href="{href("privacy")}">Privacy</a></nav><p>{FOOT_TEXT}</p>'
            f'<p>FND Transformed is an independent project by Alex Doud, MD. '
            f'A listing on this site is not an endorsement.</p></div></footer>')


def build_dist(pages):
    if DIST.exists():
        shutil.rmtree(DIST)
    (DIST / "assets").mkdir(parents=True)
    for name in ("site.css", "site.js", "map.js", "tools.js", "counselors.json", "wa-counties.json"):
        shutil.copy(SRC / "assets" / name, DIST / "assets" / name)
    shutil.copytree(SRC / "assets" / "fonts", DIST / "assets" / "fonts")
    vend = DIST / "assets" / "vendor" / "leaflet"
    vend.mkdir(parents=True)
    for name in ("leaflet.js", "leaflet.css"):
        shutil.copy(LEAFLET / name, vend / name)
    shutil.copytree(LEAFLET / "images", vend / "images")
    (DIST / "favicon.svg").write_text(FAVICON)

    def href(slug):
        return "/" if slug == "index" else "/" + slug

    for slug, p in pages.items():
        extra_head = extra_body = ""
        if p.get("scripts") == "map":
            cdn = "/assets/vendor/leaflet/"
            extra_head = f'<link rel="stylesheet" href="{cdn}leaflet.css">'
            extra_body = f'<script src="{cdn}leaflet.js"></script><script src="/assets/map.js"></script>'
        if p.get("scripts") == "tools":
            extra_body = '<script src="/assets/tools.js"></script>'
        robots = f'<meta name="robots" content="{p["robots"]}">' if p.get("robots") else ""
        canon = "" if p.get("robots") else f'<link rel="canonical" href="{SITE}{href(slug)}">'
        doc = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(p["title"])}</title>
<meta name="description" content="{html.escape(p["description"], quote=True)}">
{robots}{canon}
<meta property="og:title" content="{html.escape(p["title"], quote=True)}">
<meta property="og:description" content="{html.escape(p["description"], quote=True)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="FND Transformed">
<meta property="og:url" content="{SITE}{href(slug)}">
<meta property="og:image" content="{SITE}/share.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
{"" if p.get("robots") else schema(slug, p, href)}
<meta name="theme-color" content="#1d5c63">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
{FONTS}
<link rel="stylesheet" href="/assets/site.css">
{CALM_BOOT}
{extra_head}
</head>
<body>
{header(p["nav"], href)}
<main id="main">
{gated(p, p["body"])}</main>
{footer(href)}
<script src="/assets/site.js"></script>{extra_body}
</body>
</html>
"""
        (DIST / f"{slug}.html").write_text(doc)

    urls = "".join(f"<url><loc>{SITE}{href(s)}</loc><lastmod>{UPDATED}</lastmod></url>"
                   for s in ORDER if not pages[s].get("robots"))
    shutil.copy(SRC / "assets" / "share.png", DIST / "share.png")
    (DIST / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>\n')
    (DIST / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n")
    (DIST / "_headers").write_text(
        "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n"
        "  X-Frame-Options: SAMEORIGIN\n  Permissions-Policy: geolocation=(), camera=(), microphone=()\n")


HOT = ("<script type=\"module\">const h=self.claude?.hot,$=i=>document.getElementById(i),v=e=>/checkbox|radio/.test(e.type)?e.checked:e.value,was={},t={},L=new Promise(r=>addEventListener('DOMContentLoaded',r)).then(()=>document.querySelectorAll('input,textarea,select').forEach(e=>{if(/^[cr]|-o/.test(e.type)||!/[^a-z](file|select-m.*|pass(wd|words?|code|phrase|port)?|pwd|[a-z]*(secret|token)|(api|private)[\\W_]*keys?|cc(n.*)?|(credit|debit)?card(n.*)?|cv[vc]|security[\\W_]*(code|num.*)|ssn|iban|pin(code)?|t?otp|(account|routing)[\\W_]*n(um(ber)?|o)|one-time)[^a-z]/i.test(['',e.type,e.id,e.name,e.autocomplete,e.ariaLabel,e.placeholder,e.labels?.[0]?.textContent,''].join().replace(/[A-Z]+/g,c=>' '+c)))was[e.id]=v(e)}));let n=0;for(const x of['keydown','pointerdown'])addEventListener(x,e=>e.isTrusted&&(n=0),true);addEventListener('input',e=>{t[e.target.id]=1;h?.snapshot(()=>({_:Object.keys(t).filter(i=>i in was&&$(i)).map(i=>[i,was[i],v($(i))]),n:n+1}))},true);h?.ready(async d=>{await L;if((n=d.n|0)<9)d._?.forEach(([i,a,b])=>{const e=$(i),c=e&&v(e);if(e&&was[i]===a&&c!==b)if(b===!!b)e.click();else if(e.value=b,e.value!==b)e.value=c;else for(const x of['input','change'])e.dispatchEvent(new Event(x,{bubbles:true}))})})</script>")

ROUTER = r"""
(function(){
  var pages = Array.prototype.slice.call(document.querySelectorAll('section.page'));
  function show(){
    var h = decodeURIComponent(location.hash.replace(/^#/, '')) || 'home';
    var target = document.getElementById(h), page = target && target.closest('section.page');
    if (!page) { page = document.getElementById('home'); target = page; }
    pages.forEach(function(p){ p.hidden = p !== page; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-nav]'), function(a){
      if (a.getAttribute('data-nav') === page.getAttribute('data-nav')) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    document.title = page.getAttribute('data-title');
    if (target === page) window.scrollTo(0, 0); else target.scrollIntoView();
    if (page.id === 'map' && window.FND_MAP_RESIZE) window.FND_MAP_RESIZE();
  }
  addEventListener('hashchange', show); show();
  // Forms have nowhere to go in this preview; on the live site they send through Netlify.
  Array.prototype.forEach.call(document.querySelectorAll('form[data-netlify]'), function(f){
    f.addEventListener('submit', function(e){
      e.preventDefault();
      var m = f.querySelector('.form-msg') || f.appendChild(Object.assign(document.createElement('p'), {className:'form-msg'}));
      m.textContent = 'Preview only: nothing was sent. On the live site this form delivers to the FND Transformed inbox.';
    });
  });
})();
"""


def build_preview(pages):
    PREV.mkdir(exist_ok=True)
    ids = {"index": "home"}

    def href(slug):
        return "#" + ids.get(slug, slug)

    def relink(body):
        def fix(m):
            path, _, frag = m.group(1).partition("#")
            if frag:
                return f'href="#{frag}"'
            slug = path.strip("/") or "index"
            return f'href="{href(slug)}"'
        return re.sub(r'href="(/[^"]*)"', fix, body)

    sections = []
    for slug in ORDER:
        p = pages[slug]
        sid = ids.get(slug, slug)
        sections.append(f'<section class="page" id="{sid}" data-nav="{p["nav"]}" '
                        f'data-title="{html.escape(p["title"], quote=True)}" hidden>\n{gated(dict(p, _preview=True), relink(p["body"]))}</section>')
    leaflet_css = re.sub(r"url\(images/[^)]+\)", "none", (LEAFLET / "leaflet.css").read_text())
    data = {"counselors": json.loads((SRC / "assets" / "counselors.json").read_text()),
            "counties": json.loads((SRC / "assets" / "wa-counties.json").read_text())}
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    doc = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>FND Transformed site preview</title>
<meta name="claude:search" content="Preview of the redesigned FND Transformed website for people with functional neurological disorder. Pages explain the diagnosis, why CBT helps, and how to find a counselor, with a filterable counselor map of Eastern Washington, a clinicians page, videos, and the peer support group sign-up. Calm teal reading layout.">
{PREVIEW_FONTS}
<style>
{re.sub(r"/\*fonts\*/.*?/\*endfonts\*/", "", (SRC / "assets" / "site.css").read_text(), flags=re.S)}
{leaflet_css}
</style>
</head>
<body>
{header("home", href)}
<main id="main">
{"".join(sections)}
</main>
{footer(href)}
<script>window.FND_PREVIEW = true; window.FND_DATA = {blob};</script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js"></script>
<script>{(SRC / "assets" / "site.js").read_text()}</script>
<script>{(SRC / "assets" / "map.js").read_text()}</script>
<script>{(SRC / "assets" / "tools.js").read_text()}</script>
<script>{ROUTER}</script>
{HOT}
</body>
</html>
"""
    (PREV / "index.html").write_text(doc)


if __name__ == "__main__":
    pages = load_pages()
    missing = [s for s in ORDER if s not in pages]
    if missing:
        sys.exit(f"missing pages: {missing}")
    check_ids(pages)
    build_dist(pages)
    build_preview(pages)
    n = sum(1 for _ in DIST.rglob("*") if _.is_file())
    print(f"dist: {n} files; preview: {(PREV / 'index.html').stat().st_size // 1024} KB")
