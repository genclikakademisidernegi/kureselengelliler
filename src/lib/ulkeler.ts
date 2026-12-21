// Ülke konumları: ana sayfadaki kürede fırsatların yapıldığı ülkeleri işaretlemek için.
// Fırsat verisinde ülke Türkçe adıyla tutulur (scripts/salto.mjs, Intl.DisplayNames ile); burada aynı
// yolla ISO koduna, oradan yaklaşık merkez noktasına (enlem, boylam) gidilir.
const KONUM: Record<string, [number, number]> = {
  AL: [41.1, 20.0], AD: [42.5, 1.5], AM: [40.2, 45.0], AT: [47.6, 14.1], AZ: [40.3, 47.7], BY: [53.7, 28.0],
  BE: [50.6, 4.6], BA: [44.2, 17.8], BG: [42.7, 25.4], HR: [45.2, 15.6], CY: [35.0, 33.2], CZ: [49.8, 15.5],
  DK: [56.0, 9.9], EE: [58.7, 25.5], FI: [62.8, 26.2], FR: [46.6, 2.4], GE: [42.2, 43.5], DE: [51.1, 10.4],
  GR: [39.1, 22.9], HU: [47.2, 19.4], IS: [64.9, -18.6], IE: [53.2, -8.1], IT: [42.8, 12.5], XK: [42.6, 20.9],
  LV: [56.9, 24.9], LI: [47.15, 9.55], LT: [55.3, 23.9], LU: [49.8, 6.1], MT: [35.9, 14.4], MD: [47.2, 28.5],
  ME: [42.8, 19.2], NL: [52.2, 5.3], MK: [41.6, 21.7], NO: [61.5, 9.0], PL: [52.1, 19.4], PT: [39.6, -8.0],
  RO: [45.9, 25.0], RU: [55.75, 37.6], SM: [43.94, 12.46], RS: [44.0, 20.8], SK: [48.7, 19.5], SI: [46.1, 14.8],
  ES: [40.2, -3.6], SE: [59.5, 15.5], CH: [46.8, 8.2], TR: [39.0, 35.2], UA: [49.0, 31.4], GB: [53.5, -1.8],
  TN: [34.1, 9.6], MA: [31.8, -6.3], DZ: [28.2, 2.6], EG: [26.8, 30.0], IL: [31.4, 35.0], JO: [31.3, 36.8],
  LB: [33.9, 35.9], PS: [31.9, 35.2], LY: [27.0, 17.6], SY: [35.0, 38.5], KZ: [48.0, 67.0],
};

const trAd = new Intl.DisplayNames(['tr'], { type: 'region' });
const kucult = (s: string) => s.toLocaleLowerCase('tr-TR').trim();
const ADDAN = new Map<string, [number, number]>();
for (const [kod, konum] of Object.entries(KONUM)) {
  try {
    const ad = trAd.of(kod);
    if (ad && ad !== kod) ADDAN.set(kucult(ad), konum);
  } catch { /* bilinmeyen kod: atla */ }
}
// Intl sürümleri arasında değişebilen yazımlar
Object.entries({ türkiye: 'TR', çekya: 'CZ', 'çek cumhuriyeti': 'CZ', 'kuzey makedonya': 'MK', 'birleşik krallık': 'GB', kosova: 'XK', hollanda: 'NL' })
  .forEach(([ad, kod]) => { if (!ADDAN.has(ad)) ADDAN.set(ad, KONUM[kod]); });

/** Derneğin merkezi */
export const BURSA: [number, number] = [40.19, 29.06];

/** Türkçe ülke adından yaklaşık merkez noktası; bilinmiyorsa null */
export function ulkeKonumu(ad?: string | null): [number, number] | null {
  if (!ad) return null;
  return ADDAN.get(kucult(ad)) ?? null;
}
