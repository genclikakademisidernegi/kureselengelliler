# Küresel Girişimci Engelliler Derneği – Web Sitesi

[girisimciengelli.org.tr](https://girisimciengelli.org.tr) için hazırlanan yeni site. Eski WordPress sitesindeki
**tüm içerik** (haberler, sayfalar, ekip, ortaklar, görseller, belgeler) bu depoya taşındı; tasarım sıfırdan ve
erişilebilirlik öncelikli olarak yapıldı.

- **Teknoloji:** [Astro](https://astro.build) ile statik site. Sunucu, veritabanı ya da eklenti gerekmez.
- **Yazı tipi:** Az gören okurlar için tasarlanmış Atkinson Hyperlegible.
- **Erişilebilirlik:** "İçeriğe geç" bağlantısı, klavyeyle kullanılabilen menüler, görünür odak çerçevesi,
  yazı büyütme (A− / A / A+), yüksek kontrast modu, WCAG AA renk kontrastı, ekran okuyucu etiketleri.

## Taşınan içerik

| İçerik | Adet | Nerede? |
| --- | --- | --- |
| Haberler ve duyurular | 49 | `src/content/haberler/*.md` |
| Sayfalar (Hakkında, Tüzük, KVKK, projeler…) | 12 | `src/content/sayfalar/*.md` |
| Yönetim kurulu + ekip | 5 + 13 | `src/data/ekip.json` |
| Kurumsal ortaklar | 8 | `src/data/ortaklar.json` |
| İletişim, sosyal medya, formlar, proje listesi | — | `src/data/site.json` |
| Görseller, PDF'ler, video | 226 | `public/uploads/` |
| Eski sitenin ham yedeği (WordPress JSON + HTML) | — | `scrape/raw`, `scrape/html` |

Eski adresler korunur: bir haber eskiden `girisimciengelli.org.tr/xyz/` adresindeyse yeni sitede de
`/xyz/` adresindedir. Kaldırılan sayfalar (`/uyeol-2/`, `/team/...` vb.) otomatik olarak yeni karşılıklarına
yönlendirilir (`src/data/yonlendirmeler.json`).

## İçerik nasıl eklenir / düzenlenir?

### Yeni haber eklemek

`src/content/haberler/` klasörüne yeni bir `.md` dosyası ekleyin. Dosya adı haberin adresi olur
(`kermes-2027.md` → `/kermes-2027/`). Türkçe karakter ve boşluk kullanmayın.

```markdown
---
title: Haberin Başlığı
date: 2027-01-15
categories:
  - Duyuru & Haberler        # ya da: Basında Biz, Projeler
cover: /uploads/2027/01/kapak.jpg
excerpt: Listelerde görünen kısa özet.
---

Haberin metni buraya. **Kalın**, *italik*, [bağlantı](https://ornek.com) yazılabilir.

![Fotoğrafın açıklaması](/uploads/2027/01/foto1.jpg)
```

Görselleri `public/uploads/YIL/AY/` klasörüne koyun. Birden çok fotoğrafı galeri olarak göstermek için:

```html
<div class="galeri">
<img src="/uploads/2027/01/foto1.jpg" alt="Açıklama">
<img src="/uploads/2027/01/foto2.jpg" alt="Açıklama">
</div>
```

> Ekran okuyucu kullanan ziyaretçiler için fotoğraflara mutlaka kısa bir açıklama (`alt`) yazın.

### Diğer düzenlemeler

- **Ekip / yönetim kurulu:** `src/data/ekip.json`
- **İletişim bilgileri, sosyal medya, form bağlantıları, menüdeki proje listesi:** `src/data/site.json`
- **Kurumsal ortaklar:** `src/data/ortaklar.json`
- **Hakkında, Tüzük, KVKK gibi sayfalar:** `src/content/sayfalar/`

Üyelik ve proje başvuru formları Google Formlar'da durur. Bağlantıları `site.json` içindeki `forms` alanındadır.

## Bilgisayarda çalıştırma

Node.js 22 veya üstü gerekir.

```bash
npm install
npm run dev      # http://localhost:4321 adresinde canlı önizleme
npm run build    # yayına hazır site dist/ klasörüne çıkar
```

## Yayınlama

`main` dalına her gönderimde `.github/workflows/deploy.yml` siteyi derleyip GitHub Pages'e yükler.
İlk sefer için depo ayarlarında **Settings → Pages → Source: GitHub Actions** seçilmelidir.

- Özel alan adı yokken site `https://<kullanıcı>.github.io/kureselengelliler/` adresinde açılır.
- `girisimciengelli.org.tr` alan adını bağlamak için `public/CNAME` dosyasına alan adını yazın
  ve DNS ayarlarını GitHub Pages'e yönlendirin. Site bu durumda kök dizinde derlenir.

`dist/` klasörü düz HTML olduğu için herhangi bir hostinge (cPanel, Netlify, Cloudflare Pages…) de yüklenebilir.

## Eski siteden verileri yeniden çekmek

`scripts/` klasöründeki betikler WordPress REST API'sinden içeriği çekip bu depoya dönüştürür.
Elle yapılan düzenlemelerin üzerine yazacağı için **yalnızca ilk taşıma için** kullanılmalıdır.

```bash
pip install -r scripts/requirements.txt
python scripts/1_wp_json_indir.py scrape/raw
python scripts/2_html_ve_medya_indir.py scrape
python scripts/3_donustur.py .
```
