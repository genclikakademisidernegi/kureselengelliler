#!/usr/bin/env node
/**
 * SALTO-YOUTH Avrupa Eğitim Takvimi (European Training Calendar) botu.
 *
 * Türkiye'den katılımcılara açık ve son başvuru tarihi geçmemiş etkinlikleri
 * listeleme sayfasından okur, src/data/salto.json dosyasına yazar.
 * "Engelli bireylere erişilebilir" süzgecine uyan etkinlikler ayrıca işaretlenir.
 *
 * Nezaket kuralları:
 *  - robots.txt'nin yasakladığı b_offset / b_order / b_limit parametreleri kullanılmaz;
 *    sonraki sonuçlar "son başvuru tarihi şu günden sonra" süzgeciyle alınır.
 *  - Her çalıştırmada en çok ~12 istek, istekler arasında 2 sn bekleme.
 *  - Hata olursa ya da hiç sonuç gelmezse eski veri korunur (dosyaya dokunulmaz).
 *
 * Kullanım: node scripts/salto.mjs
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KAYNAK = 'https://www.salto-youth.net/tools/european-training-calendar/';
const LISTE = KAYNAK + 'browse/';
const TURKIYE = 'country-213';
const DOSYA = fileURLToPath(new URL('../src/data/salto.json', import.meta.url));
const UA = 'Mozilla/5.0 (compatible; firsat-botu/1.0)';
const EN_COK_SAYFA = 8;
const BEKLE_MS = 2000;
const UZAK = new Date(Date.now() + 548 * 86400000); // ~18 ay

/** Türkiye saatine göre bugünün tarihi (YYYY-AA-GG); sitedeki hesapla (src/lib/gun.ts) aynı. */
function bugunTR(an = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(an).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

const AYLAR = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
const TURLER = {
  'training course': 'egitim-kursu',
  seminar: 'seminer',
  'conference – symposium - forum': 'konferans',
  'partnership-building activity': 'ortaklik',
  'study visit': 'calisma-ziyareti',
  'e-learning': 'cevrimici',
};

// İngilizce ülke adı -> Türkçe ad (Intl ile), SALTO'ya özgü yazımlar için takma adlar
const enAd = new Intl.DisplayNames(['en'], { type: 'region' });
const trAd = new Intl.DisplayNames(['tr'], { type: 'region' });
const ULKE = new Map();
for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
  const kod = String.fromCharCode(a, b);
  try { const ad = enAd.of(kod); if (ad && ad !== kod) ULKE.set(ad.toLowerCase(), kod); } catch {}
}
Object.entries({
  'czech republic': 'CZ', 'slovak republic': 'SK', 'republic of north macedonia': 'MK', 'north macedonia': 'MK',
  türkiye: 'TR', turkey: 'TR', 'russian federation': 'RU', 'kosovo * un resolution': 'XK', kosovo: 'XK',
  'bosnia and herzegovina': 'BA', moldova: 'MD', palestine: 'PS', syria: 'SY', 'united kingdom': 'GB',
}).forEach(([k, v]) => ULKE.set(k, v));
const ulkeTr = (ad) => {
  const temiz = ad.replace(/\s+-\s+(DE|FL|FR)$/i, '').trim();
  const kod = ULKE.get(temiz.toLowerCase());
  return kod ? trAd.of(kod) : temiz;
};

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const coz = (s) => s
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&#039;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();
const iso = (g, a, y) => `${y}-${String(a).padStart(2, '0')}-${String(g).padStart(2, '0')}`;
const ay = (s) => AYLAR[s.toLowerCase()];

/** "13-21 February 2027", "31 January - 5 February 2027", "30 December 2026 - 3 January 2027", "21 January 2027" */
function tarihCoz(s) {
  const t = s.replace(/\s+/g, ' ').trim();
  let m;
  if ((m = t.match(/^(\d{1,2}) ?- ?(\d{1,2}) (\w+) (\d{4})$/))) return [iso(m[1], ay(m[3]), m[4]), iso(m[2], ay(m[3]), m[4])];
  if ((m = t.match(/^(\d{1,2}) (\w+) ?- ?(\d{1,2}) (\w+) (\d{4})$/))) return [iso(m[1], ay(m[2]), m[5]), iso(m[3], ay(m[4]), m[5])];
  if ((m = t.match(/^(\d{1,2}) (\w+) (\d{4}) ?- ?(\d{1,2}) (\w+) (\d{4})$/))) return [iso(m[1], ay(m[2]), m[3]), iso(m[4], ay(m[5]), m[6])];
  if ((m = t.match(/^(\d{1,2}) (\w+) (\d{4})$/))) return [iso(m[1], ay(m[2]), m[3]), iso(m[1], ay(m[2]), m[3])];
  return [undefined, undefined];
}

function yerCoz(s) {
  const parcalar = s.split(',').map((x) => x.trim()).filter(Boolean);
  const ulkeEn = parcalar.length ? parcalar.pop() : '';
  const ulke = ulkeEn ? ulkeTr(ulkeEn) : undefined;
  const kok = ulkeEn.replace(/\s+-\s+(DE|FL|FR)$/i, '').toLowerCase();
  let yer = parcalar.filter((x) => x.toLowerCase() !== kok).join(', ');
  if (/on ?line|zoom|webinar/i.test(s)) yer = 'Çevrim içi';
  else if (/^tb[cd]$/i.test(yer)) yer = '';
  return { yer: yer || undefined, ulke };
}

function sayfaCoz(html) {
  return html.split('class="result-container').slice(1).map((blok) => {
    const a = blok.match(/tool-item-name"[^>]*>\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!a) return null;
    const url = a[1].startsWith('http') ? a[1] : new URL(a[1], KAYNAK).href;
    const id = url.match(/\.(\d+)\/?$/)?.[1] ?? url;
    const tur = coz(blok.match(/tool-item-category">([\s\S]*?)</)?.[1] ?? '');
    const tarih = coz(blok.match(/<\/h2>\s*<p class="h5">([\s\S]*?)<\/p>/)?.[1] ?? '');
    const yer = coz(blok.match(/<p class="microcopy mrgn-btm-17">([\s\S]*?)<\/p>/)?.[1] ?? '');
    const ozet = coz(blok.match(/<p class="mrgn-btm-22 h5">([\s\S]*?)<\/p>/)?.[1] ?? '');
    if (/Applications are closed/i.test(blok)) return null;
    const son = coz(blok.match(/Application deadline[\s\S]*?<p class="h3[^"]*">([\s\S]*?)<\/p>/)?.[1] ?? '');
    const [baslangic, bitisYazili] = tarihCoz(tarih);
    // Bitiş başlangıçtan önceyse düzenleyicinin yazım hatasıdır; yalnız başlangıç tutulur
    const bitis = bitisYazili && baslangic && bitisYazili < baslangic ? undefined : bitisYazili;
    const sonBasvuru = tarihCoz(son)[0];
    return {
      id, baslik: coz(a[2]), url,
      tur: TURLER[tur.toLowerCase()] ?? 'diger',
      baslangic, bitis, ...yerCoz(yer), sonBasvuru,
      ozet: ozet.length > 400 ? ozet.slice(0, 400).replace(/\s+\S*$/, '') + '…' : ozet || undefined,
    };
  }).filter(Boolean);
}

async function getir(params) {
  const u = new URL(LISTE);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  for (let deneme = 1; deneme <= 3; deneme++) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'en' }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.text();
    } catch (e) {
      console.warn(`  istek başarısız (${deneme}/3): ${e.message}`);
      if (deneme === 3) throw e;
      await bekle(BEKLE_MS * deneme * 2);
    }
  }
}

/** Son başvuru tarihine göre sıralı sonuçları, tarih süzgeciyle sayfa sayfa toplar. */
async function topla(ekParams) {
  const bulunan = new Map();
  let sonrasi = new Date(bugunTR() + 'T00:00:00Z');
  for (let s = 0; s < EN_COK_SAYFA; s++) {
    const html = await getir({
      b_participating_countries: TURKIYE,
      b_application_deadline_after_day: String(sonrasi.getUTCDate()),
      b_application_deadline_after_month: String(sonrasi.getUTCMonth() + 1),
      b_application_deadline_after_year: String(sonrasi.getUTCFullYear()),
      ...ekParams,
    });
    if (process.env.SALTO_DEBUG_DIR) await writeFile(`${process.env.SALTO_DEBUG_DIR}/${Object.keys(ekParams).join('-') || 'tum'}-${s + 1}.html`, html);
    const liste = sayfaCoz(html);
    if (s === 0 && !liste.length && !/search-results-list|tool-search-result/.test(html)) {
      throw new Error('Liste sayfasının yapısı değişmiş görünüyor (SALTO sitesi taşınmış olabilir).');
    }
    const yeni = liste.filter((f) => !bulunan.has(f.id));
    yeni.forEach((f) => bulunan.set(f.id, f));
    console.log(`  sayfa ${s + 1} (son başvuru ≥ ${sonrasi.toISOString().slice(0, 10)}): ${liste.length} sonuç, ${yeni.length} yeni`);
    if (liste.length < 10) break;
    const son = liste.at(-1).sonBasvuru;
    if (!son) break;
    const sonTarih = new Date(son + 'T00:00:00Z');
    if (sonTarih > UZAK) break; // çok ileri tarihler genelde yazım hatası ya da süresiz çevrim içi kurslar
    // Hiç yeni sonuç yoksa (aynı güne 10'dan fazla etkinlik) bir gün ileri git
    sonrasi = yeni.length ? sonTarih : new Date(sonTarih.getTime() + 86400000);
    await bekle(BEKLE_MS);
  }
  return bulunan;
}

async function main() {
  let eski = { firsatlar: [] };
  try { eski = JSON.parse(await readFile(DOSYA, 'utf8')); } catch {}

  console.log('Türkiye’den katılıma açık etkinlikler alınıyor…');
  const hepsi = await topla({});
  await bekle(BEKLE_MS);
  console.log('Engelli bireylere erişilebilir olanlar alınıyor…');
  const erisilebilir = await topla({ b_accessible_for_disabled: '1' });

  for (const [id, f] of erisilebilir) if (!hepsi.has(id)) hepsi.set(id, f);
  const bugun = bugunTR();
  const firsatlar = [...hepsi.values()]
    .filter((f) => f.sonBasvuru && f.sonBasvuru >= bugun && new Date(f.sonBasvuru + 'T00:00:00Z') <= UZAK)
    .map((f) => ({ ...f, erisilebilir: erisilebilir.has(f.id) || undefined }))
    .sort((a, b) => (a.sonBasvuru ?? '9999').localeCompare(b.sonBasvuru ?? '9999') || a.baslik.localeCompare(b.baslik));

  if (!firsatlar.length) {
    console.warn('Hiç sonuç alınamadı; eski veri korunuyor.');
    process.exitCode = eski.firsatlar?.length ? 0 : 1;
    return;
  }

  // Yalnızca içerik değiştiyse yaz (gereksiz commit olmasın)
  const ayni = JSON.stringify(eski.firsatlar) === JSON.stringify(JSON.parse(JSON.stringify(firsatlar)));
  if (ayni) { console.log(`Değişiklik yok (${firsatlar.length} fırsat).`); return; }
  const veri = { guncelleme: new Date().toISOString(), kaynak: KAYNAK, ulke: 'Türkiye', firsatlar };
  await writeFile(DOSYA, JSON.stringify(veri, null, 2) + '\n');
  console.log(`${firsatlar.length} fırsat yazıldı (${firsatlar.filter((f) => f.erisilebilir).length} erişilebilir).`);
}

export { sayfaCoz, tarihCoz, yerCoz, bugunTR };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error('SALTO botu hata verdi, eski veri korunuyor:', e.message);
    process.exitCode = 1;
  });
}
