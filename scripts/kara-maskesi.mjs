// Dünya kara maskesi: Natural Earth 1:50m (world-atlas) → 0,5° çözünürlükte satır satır koşu uzunluğu kodlaması.
// Ana sayfadaki noktalı dünya küresi (src/scripts/akis/sekiller.ts) bu maskeyi kullanır.
// Harita verisi sitenin bağımlılığı değildir; yeniden üretmek gerekirse:
//   npm i --no-save world-atlas topojson-client
//   node scripts/kara-maskesi.mjs src/scripts/akis/kara.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';

const topo = JSON.parse(readFileSync(new URL('../node_modules/world-atlas/land-50m.json', import.meta.url)));
const kara = feature(topo, topo.objects.land);
const W = 720, H = 360;
const izgara = new Uint8Array(W * H);
const halkalar = [];
for (const f of kara.features ?? [kara]) {
  const g = f.geometry;
  const coklu = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates];
  for (const poligon of coklu) halkalar.push(poligon);
}
// Halkaları boylamda süreklileştir (180° çizgisini aşan Avrasya gibi); kutbu saran halkayı kutba kadar kapat
const duzle = (h) => {
  const c = [[h[0][0], h[0][1]]];
  let kay = 0;
  for (let i = 1; i < h.length; i++) {
    const d = h[i][0] - h[i - 1][0];
    if (d > 180) kay -= 360; else if (d < -180) kay += 360;
    c.push([h[i][0] + kay, h[i][1]]);
  }
  const surukleme = c[c.length - 1][0] - c[0][0];
  if (Math.abs(surukleme) > 180) {
    const kutup = c.reduce((a, p) => a + p[1], 0) / c.length < 0 ? -90 : 90;
    c.push([c[c.length - 1][0], kutup], [c[0][0], kutup], [c[0][0], c[0][1]]);
  }
  return c;
};
// Her poligon için çift-tek kuralıyla tarama (halkalar: dış + delikler)
for (const ham of halkalar) {
  const poligon = ham.map(duzle);
  let minLat = 90, maxLat = -90;
  for (const h of poligon) for (const [, la] of h) { if (la < minLat) minLat = la; if (la > maxLat) maxLat = la; }
  const y0 = Math.max(0, Math.floor((90 - maxLat) / 180 * H));
  const y1 = Math.min(H - 1, Math.ceil((90 - minLat) / 180 * H));
  for (let y = y0; y <= y1; y++) {
    const lat = 90 - (y + 0.5) * 180 / H;
    const kes = [];
    for (const h of poligon) {
      for (let i = 0, n = h.length; i < n - 1; i++) {
        const [x1, la1] = h[i], [x2, la2] = h[i + 1];
        if ((la1 > lat) !== (la2 > lat)) kes.push(x1 + (lat - la1) / (la2 - la1) * (x2 - x1));
      }
    }
    kes.sort((a, b) => a - b);
    for (let k = 0; k + 1 < kes.length; k += 2) {
      const a = Math.ceil((kes[k] + 180) / 360 * W - 0.5);
      const b = Math.floor((kes[k + 1] + 180) / 360 * W - 0.5);
      for (let x = a; x <= b; x++) izgara[y * W + (((x % W) + W) % W)] = 1;
    }
  }
}
// Koşu uzunlukları: denizle başlar, deniz/kara sırayla; 36'lık tabanda, boşlukla ayrılmış
const kosular = [];
let deger = 0, say = 0;
for (let i = 0; i < izgara.length; i++) {
  if (izgara[i] === deger) say++;
  else { kosular.push(say); deger = izgara[i]; say = 1; }
}
kosular.push(say);
const kara_oran = izgara.reduce((a, b) => a + b, 0) / izgara.length;
const metin = kosular.map((n) => n.toString(36)).join(' ');
const cikti = `// Dünya kara maskesi (0,5° ızgara, ${W}×${H}; kuzeybatıdan başlayarak satır satır).
// Kaynak: Natural Earth 1:50m kara poligonları (kamu malı), world-atlas paketi üzerinden.
// Koşu uzunluğu kodlaması: denizle başlar, deniz/kara sırayla; sayılar 36'lık tabanda.
// Yeniden üretmek için: scripts/kara-maskesi.mjs
export const KARA_EN = ${W};
export const KARA_BOY = ${H};
export const KARA_KOSU = '${metin}';

let karaIzgara: Uint8Array | null = null;
function izgara() {
  if (karaIzgara) return karaIzgara;
  const g = new Uint8Array(KARA_EN * KARA_BOY);
  let i = 0, deger = 0;
  for (const s of KARA_KOSU.split(' ')) {
    const n = parseInt(s, 36);
    if (deger) g.fill(1, i, i + n);
    i += n;
    deger ^= 1;
  }
  return (karaIzgara = g);
}
/** Verilen enlem ve boylam (derece) kara üzerinde mi? */
export function karaMi(enlem: number, boylam: number) {
  const x = Math.min(KARA_EN - 1, Math.max(0, Math.floor(((boylam + 180) / 360) * KARA_EN)));
  const y = Math.min(KARA_BOY - 1, Math.max(0, Math.floor(((90 - enlem) / 180) * KARA_BOY)));
  return izgara()[y * KARA_EN + x] === 1;
}
`;
writeFileSync(process.argv[2], cikti);
console.log('koşu:', kosular.length, 'karakter:', metin.length, 'kara oranı (ızgara):', kara_oran.toFixed(3));
// Küçük bir önizleme (her 6. hücre)
let s = '';
for (let y = 0; y < H; y += 8) { for (let x = 0; x < W; x += 4) s += izgara[y * W + x] ? '#' : ' '; s += '\n'; }
console.log(s);
