// public/uploads içindeki görsellerin küçük WebP kopyalarını public/_k/ altına üretir.
// Kartlar ve ana sayfa bu küçük kopyaları kullanır; sayfa çok daha hızlı açılır.
// Kullanım: node scripts/kucuk-gorseller.mjs   (npm run dev / build bunu kendiliğinden çalıştırır)
import sharp from 'sharp';
import { readdir, stat, mkdir } from 'node:fs/promises';
import { join, relative, dirname, extname } from 'node:path';

const KAYNAK = 'public/uploads';
const HEDEF = 'public/_k';
const GENISLIKLER = [480, 960];

async function* dosyalar(d) {
  for (const e of await readdir(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) yield* dosyalar(p);
    else if (/\.(jpe?g|png|webp)$/i.test(e.name)) yield p;
  }
}

// Saydam kenarlı görseller (ör. tasarım aracından çıkan PNG kapaklar) kartlarda boş şerit bırakmasın:
// opak alanın sınırlarını bulup küçük kopyayı yalnızca o alandan üretir.
async function opakKutu(kaynak) {
  const meta = await sharp(kaynak).metadata();
  if (!meta.hasAlpha || (meta.orientation && meta.orientation > 1)) return null;
  const { data, info } = await sharp(kaynak).extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    const satir = y * W;
    for (let x = 0; x < W; x++) {
      if (data[satir + x] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  // Kenarlardan kırpılacak pay çok küçükse dokunma
  if (w * h > W * H * 0.97) return null;
  return { left: x0, top: y0, width: w, height: h };
}

const isler = [];
for await (const f of dosyalar(KAYNAK)) {
  const rel = relative(KAYNAK, f).slice(0, -extname(f).length);
  for (const w of GENISLIKLER) isler.push([f, join(HEDEF, `${rel}-${w}.webp`), w]);
}

let yeni = 0;
const kuyruk = [...isler];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let is; (is = kuyruk.shift()); ) {
    const [kaynak, hedef, w] = is;
    try {
      const [k, h] = await Promise.all([stat(kaynak), stat(hedef).catch(() => null)]);
      if (h && h.mtimeMs >= k.mtimeMs) continue;
      await mkdir(dirname(hedef), { recursive: true });
      const kutu = /\.(png|webp)$/i.test(kaynak) ? await opakKutu(kaynak) : null;
      const boru = kutu ? sharp(kaynak).extract(kutu) : sharp(kaynak).rotate();
      await boru.resize({ width: w, withoutEnlargement: true }).webp({ quality: 74 }).toFile(hedef);
      yeni++;
    } catch (e) {
      console.warn('küçük görsel üretilemedi:', kaynak, e.message);
    }
  }
}));
console.log(`küçük görseller: ${yeni} yeni, toplam ${isler.length}`);
