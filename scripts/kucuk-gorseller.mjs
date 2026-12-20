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
      await sharp(kaynak).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 74 }).toFile(hedef);
      yeni++;
    } catch (e) {
      console.warn('küçük görsel üretilemedi:', kaynak, e.message);
    }
  }
}));
console.log(`küçük görseller: ${yeni} yeni, toplam ${isler.length}`);
