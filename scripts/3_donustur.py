"""WordPress yedeğini (scrape/) Astro içerik dosyalarına çevirir.
Kullanım: python convert.py <repo_kökü>
"""
import json, os, re, sys, html, shutil, unicodedata, urllib.parse as up
from bs4 import BeautifulSoup, NavigableString
from markdownify import MarkdownConverter
from PIL import Image, ImageOps
import pillow_heif; pillow_heif.register_heif_opener()
import yaml

ROOT = sys.argv[1]
SCR = os.path.join(ROOT, "scrape")
RAW = os.path.join(SCR, "raw")
UPL = os.path.join(SCR, "uploads")
OUT_PUB = os.path.join(ROOT, "public", "uploads")
OUT_CONTENT = os.path.join(ROOT, "src", "content")
OUT_DATA = os.path.join(ROOT, "src", "data")
SITE = "https://girisimciengelli.org.tr"

def load(n): return json.load(open(os.path.join(RAW, n + ".json")))
posts, pages, cats, tags, media, team = (load(n) for n in ["posts", "pages", "categories", "tags", "media", "cpt_team"])
cat_by_id = {c["id"]: html.unescape(c["name"]) for c in cats}
tag_by_id = {t["id"]: html.unescape(t["name"]) for t in tags}

# ---------------------------------------------------------------- medya
TR = str.maketrans("çğıöşüÇĞİÖŞÜ", "cgiosuCGIOSU")
def safe_name(path):
    path = up.unquote(path).translate(TR)
    path = unicodedata.normalize("NFKD", path).encode("ascii", "ignore").decode()
    path = re.sub(r"[^A-Za-z0-9._/-]+", "-", path)
    path = re.sub(r"\.heic$", ".jpg", path, flags=re.I)
    return re.sub(r"-{2,}", "-", path).replace("/-", "/")

files = {}  # orijinal göreli yol (unquoted) -> güvenli yol
for d, _, fs in os.walk(UPL):
    for f in fs:
        rel = os.path.relpath(os.path.join(d, f), UPL)
        files[rel] = safe_name(rel)
# varyant adı (boyut ekleri olmadan) -> orijinal
base_index = {}
for rel in files:
    stem, ext = os.path.splitext(rel)
    for s in {stem, re.sub(r"-scaled$", "", stem), re.sub(r"-e\d{10,}$", "", stem)}:
        base_index.setdefault((s + ext).lower(), rel)
media_by_id = {m["id"]: m for m in media}
used = set()
missing = set()

def resolve_upload(url):
    """wp-content/uploads URL'sini yerel /uploads/... yoluna çevirir."""
    p = up.unquote(up.urlparse(url).path)
    if "/wp-content/uploads/" not in p:
        return None
    rel = p.split("/wp-content/uploads/", 1)[1]
    cand = [rel]
    stem, ext = os.path.splitext(rel)
    s2 = re.sub(r"-\d+x\d+$", "", stem)
    cand += [s2 + ext, re.sub(r"-scaled$", "", s2) + ext, re.sub(r"-e\d{10,}$", "", s2) + ext]
    for c in cand:
        if c in files:
            used.add(c); return "/uploads/" + files[c]
        if c.lower() in base_index:
            r = base_index[c.lower()]; used.add(r); return "/uploads/" + files[r]
    missing.add(url)
    return None

def media_url(mid):
    m = media_by_id.get(mid)
    return resolve_upload(m["source_url"]) if m else None

# ---------------------------------------------------------------- linkler
post_paths = {}
def path_of(link):
    return up.urlparse(link).path or "/"
slug_override = {970: "farki-ben-tasarlarim-projesi-2017"}  # sayfa ile çakışıyor

def item_path(x):
    if x["id"] in slug_override:
        return "/" + slug_override[x["id"]] + "/"
    return path_of(x["link"])

known = {}
for x in posts + pages:
    known[path_of(x["link"])] = item_path(x)
for c in cats:
    known[path_of(c["link"])] = path_of(c["link"])

PAGE_REDIRECT = {  # eski WP sayfaları -> yeni sitedeki karşılığı
    "/uyeol-2/": "/uye-ol/", "/proje-basvuru-formu/": "/proje-basvuru/",
    "/elementor-sayfa-1696/": "/kurumsal-ortaklarimiz/#bursa-kent-konseyi",
    "/elementor-1644/": "/kurumsal-ortaklarimiz/#hitabet-ve-gelisim-dernegi",
    "/elementor-1688/": "/kurumsal-ortaklarimiz/#uludag-universitesi",
    "/kurumsal-ortaklarimiz/elementor-1560/": "/kurumsal-ortaklarimiz/#sivil-yasam-dernegi",
    "/kurumsal-ortaklarimiz/bursa-kent-konseyi-engelliler-meclisi/": "/kurumsal-ortaklarimiz/#bursa-kent-konseyi-engelliler-meclisi",
    "/kurumsal-ortaklarimiz/erasmus-plus-turkiye/": "/kurumsal-ortaklarimiz/#erasmus-plus-turkiye",
    "/kurumsal-ortaklarimiz/engelli-cocuk-haklari-agi/": "/kurumsal-ortaklarimiz/#engelli-cocuk-haklari-agi",
    "/ana-sayfa/": "/",
}

def fix_href(href):
    if not href: return href
    href = html.unescape(href)
    if "/wp-content/uploads/" in href:
        return resolve_upload(href) or href
    pu = up.urlparse(href)
    if pu.netloc.replace("www.", "") == "girisimciengelli.org.tr":
        p = pu.path or "/"
        if not p.endswith("/"): p += "/"
        p = PAGE_REDIRECT.get(p, known.get(p, p))
        return p + (("#" + pu.fragment) if pu.fragment else "")
    return href

# ---------------------------------------------------------------- HTML -> Markdown
class Conv(MarkdownConverter):
    def convert_iframe(self, el, text, parent_tags=None, **kw):
        src = el.get("src", "")
        title = el.get("title") or "Gömülü içerik"
        return f'\n\n<iframe src="{src}" title="{html.escape(title)}" loading="lazy" allowfullscreen></iframe>\n\n'
    def convert_video(self, el, text, parent_tags=None, **kw):
        srcs = [s.get("src") for s in el.find_all("source")] or [el.get("src")]
        tracks = "".join(f'<track kind="subtitles" src="{t.get("src")}" srclang="{t.get("srclang","en")}" label="{t.get("label","Altyazı")}">' for t in el.find_all("track"))
        inner = "".join(f'<source src="{s}">' for s in srcs if s)
        return f"\n\n<video controls preload=\"metadata\">{inner}{tracks}</video>\n\n"
    def convert_figure(self, el, text, parent_tags=None, **kw):
        return "\n\n" + text.strip() + "\n\n"
    def convert_figcaption(self, el, text, parent_tags=None, **kw):
        t = text.strip()
        return f"\n\n*{t}*\n\n" if t else ""

def md(soup_html):
    return Conv(heading_style="ATX", bullets="-", strip=["span", "u", "big", "abbr", "font"]).convert(soup_html)

def clean_html(raw):
    s = BeautifulSoup(raw, "html.parser")
    for t in s(["script", "style", "noscript", "form", "input", "button", "textarea", "label", "fieldset", "select"]):
        t.decompose()
    for img in s.find_all("img"):
        src = img.get("src", "")
        # srcset içinden en büyüğünü tercih etme yerine orijinale çöz
        new = resolve_upload(src) if "/wp-content/uploads/" in src else src
        alt = (img.get("alt") or "").strip()
        img.attrs = {"src": new or src, "alt": alt}
    for a in s.find_all("a"):
        if a.get("href"): a["href"] = fix_href(a["href"])
        # resme sarılmış ve resmin kendisine giden linkleri kaldır
        # (resim dosyasına ya da WordPress ek sayfasına giden linkler)
        href = a.get("href", "")
        if a.find("img") and len(a.get_text(strip=True)) == 0 and (
            (href.startswith("/uploads/") and re.search(r"\.(jpe?g|png|webp|gif)$", href, re.I))
            or (href.startswith("/") and not href.startswith("/uploads/"))):
            a.unwrap()
    for v in s.find_all(["source", "track"]):
        if v.get("src"): v["src"] = fix_href(v["src"])
    for v in s.find_all("video"):
        if v.get("src"): v["src"] = fix_href(v["src"])
    return str(s)

IMG_LINE = re.compile(r"^!\[[^\]]*\]\([^)]+\)$")
def postprocess(text):
    text = text.replace("\u00a0", " ")
    lines = [l.rstrip() for l in text.split("\n")]
    # art arda gelen resim satırlarını galeri yap
    out, run = [], []
    def flush():
        if len(run) >= 3:
            out.append('<div class="galeri">\n')
            for l in run:
                m = re.match(r"^!\[([^\]]*)\]\(([^)\s]+)", l)
                out.append(f'<img src="{m.group(2)}" alt="{html.escape(m.group(1))}" loading="lazy">')
            out.append("\n</div>")
        else:
            for l in run: out.extend([l, ""])
        run.clear()
    for l in lines:
        st = l.strip()
        if IMG_LINE.match(st): run.append(st); continue
        if st == "" and run: continue
        flush(); out.append(l)
    flush()
    text = "\n".join(out)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"^(\*\*|__)\s*(\*\*|__)$", "", text, flags=re.M)
    return text.strip() + "\n"

def to_md(raw): return postprocess(md(clean_html(raw)))

def plain(raw):
    t = BeautifulSoup(raw or "", "html.parser").get_text(" ", strip=True)
    return re.sub(r"\s+", " ", html.unescape(t)).replace("[…]", "…").strip()

def write_md(path, fm, body):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fm = {k: v for k, v in fm.items() if v not in (None, "", [])}
    with open(path, "w", encoding="utf-8") as f:
        f.write("---\n" + yaml.safe_dump(fm, allow_unicode=True, sort_keys=False, width=1000) + "---\n\n" + body)

def title_of(x): return re.sub(r"\s+", " ", html.unescape(x["title"]["rendered"])).strip()

# ---------------------------------------------------------------- yazılar (haberler)
shutil.rmtree(os.path.join(OUT_CONTENT, "haberler"), ignore_errors=True)
shutil.rmtree(os.path.join(OUT_CONTENT, "sayfalar"), ignore_errors=True)
skipped = []
TITLE_OVERRIDE = {
    758: "Bursa Karacabey Haber: Farkı Ben Tasarlarım Projesi Final Yaptı",
    755: "Bursa Takip: Farkı Ben Tasarlarım",
}
attached = {}
for m in media:
    if m.get("post") and m["mime_type"].startswith("image/"):
        attached.setdefault(m["post"], []).append(m)

def with_attached(x, body, cover):
    """Habere eklenmiş ama içerikte geçmeyen fotoğrafları galeri olarak ekler."""
    extra = []
    for m in sorted(attached.get(x["id"], []), key=lambda m: m["id"]):
        u = resolve_upload(m["source_url"])
        if u and u != cover and u not in body:
            extra.append(f'<img src="{u}" alt="{html.escape(plain(m.get("alt_text", "")))}" loading="lazy">')
    if not extra: return body
    return body.rstrip() + '\n\n## Fotoğraflar\n\n<div class="galeri">\n' + "\n".join(extra) + "\n</div>\n"

for x in posts:
    t = TITLE_OVERRIDE.get(x["id"]) or title_of(x)
    cover = media_url(x.get("featured_media"))
    body = with_attached(x, to_md(x["content"]["rendered"]), cover)
    if not t and len(body.strip()) < 5:
        skipped.append(("post", x["id"], x["slug"], "boş")); continue
    slug = item_path(x).strip("/")
    write_md(os.path.join(OUT_CONTENT, "haberler", slug + ".md"), {
        "title": t or "(Başlıksız)",
        "date": x["date"],
        "updated": x["modified"],
        "categories": [cat_by_id[c] for c in x.get("categories", []) if c in cat_by_id],
        "tags": [tag_by_id[c] for c in x.get("tags", []) if c in tag_by_id],
        "cover": cover,
        "excerpt": plain(x["excerpt"]["rendered"])[:300],
        "wpId": x["id"],
        "oldUrl": x["link"],
    }, body)

# ---------------------------------------------------------------- sayfalar
SKIP_PAGES = {"my-account", "registration", "ana-sayfa", "ekibimiz", "yonetim-kurulu", "kurumsal-ortaklarimiz",
              "uyeol-2", "proje-basvuru-formu", "iletisim", "elementor-sayfa-1696", "elementor-1688", "elementor-1644",
              "elementor-1560", "erasmus-plus-turkiye", "engelli-cocuk-haklari-agi", "bursa-kent-konseyi-engelliler-meclisi"}
page_by_slug = {p["slug"]: p for p in pages}
for x in pages:
    if x["slug"] in SKIP_PAGES: continue
    raw = x["content"]["rendered"]
    write_md(os.path.join(OUT_CONTENT, "sayfalar", x["slug"] + ".md"), {
        "title": title_of(x), "date": x["date"], "updated": x["modified"],
        "cover": media_url(x.get("featured_media")), "wpId": x["id"], "oldUrl": x["link"],
    }, with_attached(x, to_md(raw), media_url(x.get("featured_media"))))

# ---------------------------------------------------------------- ana sayfa tanıtım metni
home = BeautifulSoup(page_by_slug["ana-sayfa"]["content"]["rendered"], "html.parser")
intro_title = intro_text = ""
for h in home.find_all(["h1", "h2", "h3"]):
    if "eşit yaşam" in h.get_text():
        intro_title = h.get_text(" ", strip=True); break
for p in home.find_all(["p", "div"]):
    t = p.get_text(" ", strip=True)
    if t.startswith("Küresel Girişimci Engelliler Derneği 2013"):
        intro_text = re.sub(r"\s+", " ", t); break

# ---------------------------------------------------------------- ekip
def team_page(slug):
    f = os.path.join(SCR, "html", "team__" + slug + ".html")
    s = BeautifulSoup(open(f, encoding="utf-8").read(), "html.parser")
    e = s.select_one(".team_member_page")
    g = lambda sel: (e.select_one(sel).get_text(" ", strip=True) if e.select_one(sel) else "")
    bio_el = e.select_one(".team_member_brief_info_text")
    bio = to_md(str(bio_el)) if bio_el else ""
    if not bio:
        raw = next((t["content"]["rendered"] for t in team if t["slug"] == slug), "")
        bio = to_md(raw) if plain(raw) else ""
    img = e.select_one(".team_member_avatar img")
    socials = [a["href"] for a in e.select(".team_member_socials a") if a.get("href")]
    info = e.get_text(" | ", strip=True)
    email = re.search(r"[\w.+-]+@[\w-]+\.[\w.]+", info)
    phone = re.search(r"Phone: \| ([\d ()+]+)", info)
    return {
        "name": g(".team_member_title"), "slug": slug, "role": g(".team_member_position"),
        "photo": resolve_upload(img["src"]) if img else None,
        "email": email.group(0) if email else None, "phone": phone.group(1).strip() if phone else None,
        "socials": socials, "bio": bio.strip(),
    }

board_slugs = ["ozgur-fehmi-havados", "samet-sahin", "hakan-demirci", "mustafa-tikiz", "ismail-tas"]
eh = BeautifulSoup(open(os.path.join(SCR, "html", "ekibimiz.html"), encoding="utf-8").read(), "html.parser")
team_slugs = [it.select_one(".sc_team_item_title a")["href"].rstrip("/").split("/")[-1] for it in eh.select(".sc_team_item")]
ekip = {"yonetimKurulu": [team_page(s) for s in board_slugs], "ekip": [team_page(s) for s in team_slugs]}

# ---------------------------------------------------------------- kurumsal ortaklar
def page_block(slug):
    x = page_by_slug[slug]; s = BeautifulSoup(x["content"]["rendered"], "html.parser")
    imgs = [resolve_upload(i["src"]) for i in s.find_all("img") if "/wp-content/uploads/" in i.get("src", "")]
    docs = [u for u in imgs if u and u.endswith(".pdf")]
    imgs = [u for u in imgs if u and not u.endswith(".pdf")]
    texts = [p.get_text(" ", strip=True) for p in s.find_all(["p"]) if p.get_text(strip=True)]
    ext = [a["href"] for a in s.find_all("a", href=True) if "girisimciengelli" not in a["href"] and a["href"].startswith("http")]
    return imgs, texts, ext + [d for d in docs]
ortaklar = []
for name, slug, pslug in [
    ("Bursa Kent Konseyi", "bursa-kent-konseyi", "elementor-sayfa-1696"),
    ("Bursa Kent Konseyi Engelliler Meclisi", "bursa-kent-konseyi-engelliler-meclisi", "bursa-kent-konseyi-engelliler-meclisi"),
    ("Erasmus Plus Türkiye", "erasmus-plus-turkiye", "erasmus-plus-turkiye"),
    ("Paşader – Mustafakemalpaşalılar Derneği", "pasader", None),
    ("Sivil Yaşam Derneği", "sivil-yasam-dernegi", "elementor-1560"),
    ("Hitabet ve Gelişim Derneği", "hitabet-ve-gelisim-dernegi", "elementor-1644"),
    ("Engelli Çocuk Hakları Ağı", "engelli-cocuk-haklari-agi", "engelli-cocuk-haklari-agi"),
    ("Uludağ Üniversitesi", "uludag-universitesi", "elementor-1688"),
]:
    if pslug:
        imgs, texts, ext = page_block(pslug)
        desc = "\n\n".join(t for t in texts if t != name and not t.startswith(name + " Hakkında"))
    else:
        imgs, desc, ext = [resolve_upload(SITE + "/wp-content/uploads/2025/08/logo.png")], "", []
    if slug == "bursa-kent-konseyi-engelliler-meclisi":
        imgs = [resolve_upload(SITE + "/wp-content/uploads/2023/11/eng-logo.png")]
    ortaklar.append({"name": name, "slug": slug, "logo": imgs[0] if imgs else None, "description": desc, "links": ext})

# ---------------------------------------------------------------- site bilgileri
site = {
    "name": "Küresel Girişimci Engelliler Derneği",
    "shortName": "KGED",
    "englishName": "The Association of Global Disabled Entrepreneurs",
    "description": "Küresel Girişimci Engelliler Derneği Web Sitesi",
    "founded": 2013,
    "intro": {"title": intro_title or "Herkese eşit yaşam olanakları sunmak için…", "text": intro_text},
    "contact": {
        "address": "Karaman Mh. Tuna Cd. Fulya Sk. No:1/95 Nilüfer/Bursa",
        "email": "info@girisimciengelli.org.tr",
        "phone": "+90 536 827 5646",
        "mapEmbed": "https://maps.google.com/maps?t=m&output=embed&iwloc=near&z=15&q=Tuna+Caddesi+Fulya+Sokak+16130+Nil%C3%BCfer+Bursa",
    },
    "socials": [
        {"name": "Facebook", "url": "https://www.facebook.com/girisimciengelli"},
        {"name": "Instagram", "url": "https://www.instagram.com/girisimciengelli/"},
        {"name": "YouTube", "url": "https://www.youtube.com/@KureselGirisimci"},
        {"name": "LinkedIn", "url": "https://www.linkedin.com/company/girisimciengelli/"},
    ],
    "forms": {
        "uyelik": "https://docs.google.com/forms/d/e/1FAIpQLSdXQ0FurV3RRza1jTHYNACVuUydtWmX5oF0WmS3W3S4Pp5wfQ/viewform",
        "projeBasvuru": "https://docs.google.com/forms/d/e/1FAIpQLSdAbusOuM7leW0dqfg0Tnf3KjTRBWNacnq3gkAmznC2QLDzjQ/viewform",
    },
    "projeler": [
        {"title": "Farkı Ben Tasarlarım Projesi", "href": "/farki-ben-tasarlarim-projesi/"},
        {"title": "Sivil Düşün", "href": "/sivil-dusun/"},
        {"title": "Özel Gereksinimli Bireylerin Hakları Ağı", "href": known.get("/1526-2/", "/1526-2/")},
        {"title": "KEN-YAP Projesi", "href": "/ken-yap-projesi/"},
        {"title": "Gençler İçin Engelli Farkındalığı Arttırılması", "href": "/gencler-icin-engelli-farkindaligi-arttirilmasi/"},
        {"title": "Yeşeren Gençlik / Flourishing Youth – Erasmus+ KA152 Gençlik Değişimi Projesi", "href": "/yeseren-genclik-flourishing-youth-erasmus-ka152-genclik-degisimi-projesi/"},
        {"title": "Engelliler için Kapsayıcı Toplumsal Katılım Projesi", "href": known.get("/1638-2/", "/1638-2/")},
    ],
    "categories": [{"name": cat_by_id[c["id"]], "slug": c["slug"], "count": c["count"]} for c in cats if c["count"] > 0],
}
# proje kartları için kapak resimleri
proj_cover = {}
for x in posts + pages:
    proj_cover[item_path(x)] = media_url(x.get("featured_media"))
def first_img(x):
    us = [resolve_upload(i.get("src", "")) for i in BeautifulSoup(x["content"]["rendered"], "html.parser").find_all("img")]
    us = [u for u in us if u]
    return next((u for u in us if not u.endswith(".png")), us[0] if us else None)
for x in posts + pages:
    if not proj_cover.get(item_path(x)): proj_cover[item_path(x)] = first_img(x)
# görseli olmayan proje sayfaları için aynı projenin haberindeki görsel
post_by_id = {x["id"]: x for x in posts}
for href, pid in [("/farki-ben-tasarlarim-projesi/", 800), ("/sivil-dusun/", 1280)]:
    if not proj_cover.get(href):
        x = post_by_id[pid]; proj_cover[href] = media_url(x.get("featured_media")) or first_img(x)
for p in site["projeler"]:
    p["cover"] = proj_cover.get(p["href"])

os.makedirs(OUT_DATA, exist_ok=True)
for n, d in [("site", site), ("ekip", ekip), ("ortaklar", ortaklar)]:
    json.dump(d, open(os.path.join(OUT_DATA, n + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)

# ---------------------------------------------------------------- yönlendirmeler (eski -> yeni)
redirects = dict(PAGE_REDIRECT)
for x in posts:
    if x["id"] in slug_override: pass
redirects["/team/"] = "/ekibimiz/"
for s in board_slugs + team_slugs + ["samet-sahin-2"]:
    redirects[f"/team/{s}/"] = f"/ekibimiz/#{s}"
json.dump(redirects, open(os.path.join(OUT_DATA, "yonlendirmeler.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)

# ---------------------------------------------------------------- medya kopyala + optimize et
DEMO = re.compile(r"^(2023/07/(\d+|p\d|rec\d+|newsmag(-footer)?)\.(jpg|png)|2018/01/mt-sample-background\.jpg|2023/09/no-image\.jpg|2023/10/home-reviews-bg\.jpg|2023/11/bg\.jpg)$")
shutil.rmtree(OUT_PUB, ignore_errors=True)
copied = demo = 0
for rel, safe in files.items():
    if rel not in used and DEMO.match(rel):
        demo += 1; continue
    src = os.path.join(UPL, rel); dst = os.path.join(OUT_PUB, safe)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    ext = os.path.splitext(rel)[1].lower()
    try:
        if ext == ".heic":
            im = ImageOps.exif_transpose(Image.open(src)); im.thumbnail((1920, 1920), Image.LANCZOS)
            im.convert("RGB").save(dst, "JPEG", quality=82, optimize=True, progressive=True)
        elif ext in (".jpg", ".jpeg", ".png", ".webp"):
            im = Image.open(src); im = ImageOps.exif_transpose(im)
            if max(im.size) > 1920: im.thumbnail((1920, 1920), Image.LANCZOS)
            if ext in (".jpg", ".jpeg"):
                im.convert("RGB").save(dst, "JPEG", quality=82, optimize=True, progressive=True)
            elif ext == ".png":
                im.save(dst, "PNG", optimize=True)
            else:
                im.save(dst, "WEBP", quality=82)
            if os.path.getsize(dst) > os.path.getsize(src): shutil.copy2(src, dst)
        else:
            shutil.copy2(src, dst)
        copied += 1
    except Exception as e:
        shutil.copy2(src, dst); copied += 1; print("medya uyarı:", rel, e)

print(f"haber: {len(os.listdir(os.path.join(OUT_CONTENT, 'haberler')))}, sayfa: {len(os.listdir(os.path.join(OUT_CONTENT, 'sayfalar')))}")
print(f"ekip: {len(ekip['yonetimKurulu'])} yönetim + {len(ekip['ekip'])} ekip, ortak: {len(ortaklar)}")
print(f"medya: {copied} kopyalandı, {demo} tema demo görseli atlandı, kullanılan: {len(used)}")
print("atlanan:", skipped)
print("bulunamayan medya:", sorted(missing))
