// Parçacık biçimleri. Her biçim N noktadır; nokta başına 8 sayı tutulur:
//   (x, y, z, ağırlık) + (yüzey normali x, y, z, serbestlik)
// Koordinatlar yaklaşık [-1, 1] aralığındadır; y aşağı doğru artar (ekran gibi), z izleyiciye doğru artar.
// Ağırlık noktanın boyut çarpanıdır; 0 ise nokta o biçimde görünmez.
// Normal, noktanın ışık alışını belirler (uzunluğu 0 ise nokta ışıksızdır: toz, hale).
// Serbestlik, noktanın yerinde ne kadar süzüleceğini çarpar (hale noktaları daha serbesttir).
// Noktalar her biçimde aynı kurala göre sıralanır (açı dilimi, sonra yarıçap): böylece i. parçacık
// bir biçimden ötekine geçerken benzer bölgeye gider ve dönüşüm dağınık değil, akışkan görünür.
import { IKON, IKON_KUTU, type IkonAdi } from './ikonlar';
import { karaMi } from './kara';

export type Bicim = Float32Array;
/** Nokta başına sayı adedi */
export const ADIM = 8;

const R2A = 0.7548776662466927;
const R2B = 0.5698402909980532;
const TAU = Math.PI * 2;
export const KURE_R = 0.94;
/** Parçacık başına birim karedeki yüzey noktası: 24 bin parçacıkta noktalar ekranda yaklaşık 3 piksel aralıkla dizilir */
const YOGUNLUK = 0.4;

/** Tohumlu rastgele sayı üreteci: biçimler her açılışta aynı çıkar */
function rastgele(tohum: number) {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function yaz(v: Bicim, n: number, x: number, y: number, z: number, g: number, nx = 0, ny = 0, nz = 0, s = 1) {
  const i = n * ADIM;
  v[i] = x; v[i + 1] = y; v[i + 2] = z; v[i + 3] = g;
  v[i + 4] = nx; v[i + 5] = ny; v[i + 6] = nz; v[i + 7] = s;
}
/** Bir noktanın çevresine süzülen ışıksız bir hale noktası yazar */
function haleYaz(v: Bicim, n: number, kaynak: number, r: () => number, yakin = 0.03, uzak = 0.3) {
  const k = kaynak * ADIM;
  const a = r() * TAU, e = Math.acos(2 * r() - 1);
  const t = r();
  const d = yakin + uzak * t * t;
  yaz(v, n, v[k] + Math.sin(e) * Math.cos(a) * d, v[k + 1] + Math.sin(e) * Math.sin(a) * d, v[k + 2] + Math.cos(e) * d * 0.7,
    (0.42 + 0.5 * r()) * (1 - t * 0.45), 0, 0, 0, 3 + 3 * r());
}

/* ---------------- Maske: bir çizimin içi ve kenara uzaklığı ---------------- */
type Maske = { ic: Uint8Array; uz: Float32Array; R: number };

function maskele(ciz: (ctx: CanvasRenderingContext2D, R: number) => void, R = 360): Maske | null {
  const c = document.createElement('canvas');
  c.width = c.height = R;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = '#000';
  ciz(ctx, R);
  const d = ctx.getImageData(0, 0, R, R).data;
  const ic = new Uint8Array(R * R);
  let dolu = 0;
  for (let i = 0; i < R * R; i++) { if (d[i * 4 + 3] > 120) { ic[i] = 1; dolu++; } }
  if (dolu < 40) return null;
  // Kenara uzaklık (iki geçişli yaklaşık ölçüm): kabartma yüksekliği için
  const uz = new Float32Array(R * R);
  for (let i = 0; i < R * R; i++) uz[i] = ic[i] ? 1e6 : 0;
  const K = Math.SQRT2;
  for (let y = 0; y < R; y++) {
    for (let x = 0; x < R; x++) {
      const i = y * R + x;
      if (!uz[i]) continue;
      if (x === 0 || y === 0 || x === R - 1 || y === R - 1) { uz[i] = 1; continue; }
      uz[i] = Math.min(uz[i], uz[i - 1] + 1, uz[i - R] + 1, uz[i - R - 1] + K, uz[i - R + 1] + K);
    }
  }
  for (let y = R - 2; y > 0; y--) {
    for (let x = R - 2; x > 0; x--) {
      const i = y * R + x;
      if (!uz[i]) continue;
      uz[i] = Math.min(uz[i], uz[i + 1] + 1, uz[i + R] + 1, uz[i + R + 1] + K, uz[i + R - 1] + K);
    }
  }
  return { ic, uz, R };
}

/** 3×3 kutu bulanıklığı (kabartmanın sırtındaki keskin kırığı yumuşatır) */
function bulanik(k: Float32Array, R: number, gecis: number): Float32Array {
  let a: Float32Array = k, b: Float32Array = new Float32Array(R * R);
  for (let g = 0; g < gecis; g++) {
    for (let y = 1; y < R - 1; y++) {
      for (let x = 1; x < R - 1; x++) {
        const i = y * R + x;
        b[i] = (a[i - R - 1] + a[i - R] + a[i - R + 1] + a[i - 1] + a[i] + a[i + 1] + a[i + R - 1] + a[i + R] + a[i + R + 1]) / 9;
      }
    }
    const t = a; a = b; b = t;
  }
  return a;
}

type OrnekSecenek = {
  /** kabartmanın yüksekliği (birim) */
  kabarik?: number;
  /** kabartmanın yuvarlandığı kenar payı (maske boyunun oranı) */
  kap?: number;
  olcek?: number;
  /** yüzey noktası yoğunluğu çarpanı */
  yogunluk?: number;
  /** çevrede süzülen hale noktalarının payı */
  hale?: number;
  /** arka yüzeyin ön yüzeye oranı */
  arka?: number;
  kenar?: number;
};

/**
 * Maskenin içinden N nokta: çizim yastık gibi kabartılır; ön ve arka yüzeye düzgün aralıklı noktalar,
 * kenara ince bir çizgi, çevreye de süzülen bir hale konur. Biçim küçükse artan noktalar görünmez bekler.
 */
function maskedenOrnekle(m: Maske, N: number, r: () => number, o: OrnekSecenek = {}): Bicim {
  const { ic, uz, R } = m;
  const kabarik = o.kabarik ?? 0.16;
  const kap = Math.max(2, (o.kap ?? 0.085) * R);
  const olcek = o.olcek ?? 1;
  const birim = (2 / R) * olcek;
  const kx = (px: number) => ((px / R) * 2 - 1) * olcek;
  const v = new Float32Array(N * ADIM);

  let H: Float32Array = new Float32Array(R * R);
  let alan = 0;
  for (let i = 0; i < R * R; i++) {
    if (!ic[i]) continue;
    alan++;
    const t = 1 - Math.min(uz[i], kap) / kap;
    H[i] = kabarik * Math.sqrt(1 - t * t);
  }
  H = bulanik(H, R, 2);
  const al = (x: number, y: number) => H[Math.min(R - 1, Math.max(0, y)) * R + Math.min(R - 1, Math.max(0, x))];

  const kenarlar: number[] = [];
  for (let i = 0; i < R * R; i++) if (ic[i] && uz[i] <= 1.5) kenarlar.push(i);
  for (let i = kenarlar.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = kenarlar[i]; kenarlar[i] = kenarlar[j]; kenarlar[j] = t;
  }

  const nHale = Math.round(N * (o.hale ?? 0.05));
  const kota = N - nHale;
  let nOn = alan * birim * birim * YOGUNLUK * N * (o.yogunluk ?? 1);
  let nArka = nOn * (o.arka ?? 0.4);
  let nKenar = Math.min(kenarlar.length * 1.5, nOn * (o.kenar ?? 0.13));
  const toplam = nOn + nArka + nKenar;
  if (toplam > kota) { const k = kota / toplam; nOn *= k; nArka *= k; nKenar *= k; }
  nOn = Math.max(1, Math.round(nOn)); nArka = Math.round(nArka); nKenar = Math.round(nKenar);

  let n = 0;
  // Yüzey: düşük tutarsızlıklı dizi → noktalar eşit aralıklı, baskı tramı gibi düzenli durur
  const yuzey = (adet: number, on: boolean, j0: number) => {
    let j = 0;
    const bitis = n + adet, sinir = adet * 400 + 4000;
    while (n < bitis && j < sinir) {
      const px = ((0.5 + (j + j0) * R2A) % 1) * R;
      const py = ((0.5 + (j + j0) * R2B) % 1) * R;
      j++;
      const x = Math.floor(px), y = Math.floor(py);
      if (!ic[y * R + x]) continue;
      const h = al(x, y);
      const gx = (al(x + 2, y) - al(x - 2, y)) / (4 * birim);
      const gy = (al(x, y + 2) - al(x, y - 2)) / (4 * birim);
      const nz = on ? 1 : -1;
      const b = Math.hypot(gx, gy, 1);
      yaz(v, n++, kx(px), kx(py), on ? h : -h * 0.9, on ? 1 : 0.9, -gx / b, -gy / b, nz / b, 1);
    }
  };
  yuzey(nOn, true, 1 + Math.floor(r() * 4096));
  const onSon = n;
  yuzey(nArka, false, 5000 + Math.floor(r() * 4096));
  for (let k = 0; k < nKenar && kenarlar.length; k++) {
    const i = kenarlar[k % kenarlar.length];
    // Kenar noktaları ışıksızdır: çevre çizgisi ışık alan yanda da silinmez
    yaz(v, n++, kx((i % R) + r()), kx(Math.floor(i / R) + r()), (r() - 0.5) * kabarik * 0.4, 0.6, 0, 0, 0, 1);
  }
  const yuzeySon = n;
  if (!onSon) return v;
  // Hale: biçimin çevresinde süzülen ince toz
  for (let k = 0; k < nHale && n < N; k++) haleYaz(v, n++, Math.floor(r() * onSon), r);
  // Artan noktalar yüzeyde görünmez bekler; dönüşümde biçimin içinden doğar
  while (n < N) {
    const k = Math.floor(r() * yuzeySon) * ADIM;
    yaz(v, n++, v[k], v[k + 1], v[k + 2], 0, v[k + 4], v[k + 5], v[k + 6], 1);
  }
  return v;
}

function ikonMaskesi(ad: IkonAdi, R = 360) {
  return maskele((ctx, boy) => {
    const pay = boy * 0.05;
    const s = (boy - pay * 2) / IKON_KUTU;
    ctx.translate(pay, pay);
    ctx.scale(s, s);
    ctx.translate(0, IKON_KUTU);
    ctx.fill(new Path2D(IKON[ad]));
  }, R);
}

function metinMaskesi(metin: string, R = 400, agirlik = 600) {
  return maskele((ctx, boy) => {
    const aile = '"Lexend Variable", "Lexend", "Atkinson Hyperlegible Next Variable", system-ui, sans-serif';
    let punto = boy * 0.6;
    ctx.font = `${agirlik} ${punto}px ${aile}`;
    const harfArasi = 'letterSpacing' in ctx;
    if (harfArasi) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${(-punto * 0.035).toFixed(2)}px`;
    const w = ctx.measureText(metin).width || 1;
    punto *= Math.min(1, (boy * 0.94) / w);
    ctx.font = `${agirlik} ${punto}px ${aile}`;
    if (harfArasi) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${(-punto * 0.035).toFixed(2)}px`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(metin, boy / 2, boy / 2 + punto * 0.03);
  }, R);
}

/** On iki yıldızlı halka */
function yildizMaskesi(R = 640) {
  return maskele((ctx, boy) => {
    const m = boy / 2, halka = 0.79 * m, dis = 0.135 * m, ic = 0.056 * m;
    for (let s = 0; s < 12; s++) {
      const a = -Math.PI / 2 + (s * TAU) / 12;
      const mx = m + Math.cos(a) * halka, my = m + Math.sin(a) * halka;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const b = -Math.PI / 2 + (k * Math.PI) / 5;
        const rr = k % 2 ? ic : dis;
        ctx.lineTo(mx + Math.cos(b) * rr, my + Math.sin(b) * rr);
      }
      ctx.closePath();
      ctx.fill();
    }
  }, R);
}

/* ---------------- Sıralama: açı dilimi, sonra yarıçap ---------------- */
function sirala(v: Bicim): Bicim {
  const N = v.length / ADIM;
  const aci = new Float32Array(N);
  const yar = new Float32Array(N);
  const sira = new Array<number>(N);
  for (let i = 0; i < N; i++) {
    aci[i] = Math.atan2(v[i * ADIM + 1], v[i * ADIM]);
    yar[i] = Math.hypot(v[i * ADIM], v[i * ADIM + 1]);
    sira[i] = i;
  }
  sira.sort((a, b) => aci[a] - aci[b]);
  const dilim = Math.max(8, Math.round(Math.sqrt(N / 1.6)));
  const boy = Math.ceil(N / dilim);
  const cikti = new Float32Array(N * ADIM);
  let n = 0;
  for (let d = 0; d < dilim; d++) {
    const parca = sira.slice(d * boy, Math.min(N, (d + 1) * boy)).sort((a, b) => yar[a] - yar[b]);
    for (const i of parca) { cikti.set(v.subarray(i * ADIM, i * ADIM + ADIM), n * ADIM); n++; }
  }
  return cikti;
}

/* ---------------- Dünya küresi ---------------- */
/** Enlem/boylamı küre üzerindeki biçim koordinatına çevirir (boylam 0 izleyiciye bakar) */
export function kureNokta(enlem: number, boylam: number, r = KURE_R): [number, number, number] {
  const f = (enlem * Math.PI) / 180, l = (boylam * Math.PI) / 180;
  return [r * Math.cos(f) * Math.sin(l), -r * Math.sin(f), r * Math.cos(f) * Math.cos(l)];
}
function kure(N: number, r: () => number): Bicim {
  const karalar: number[] = [];
  const denizler: number[] = [];
  const nHava = Math.round(N * 0.05);
  const M = Math.round((N * 0.84) / 0.292);
  const altin = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < M; i++) {
    const sy = 1 - (2 * (i + 0.5)) / M;
    const enlem = (Math.asin(sy) * 180) / Math.PI;
    let boylam = (((i * altin * 180) / Math.PI) % 360);
    if (boylam > 180) boylam -= 360;
    (karaMi(enlem, boylam) ? karalar : denizler).push(enlem, boylam);
  }
  const v = new Float32Array(N * ADIM);
  const nKara = Math.min(karalar.length / 2, Math.round(N * 0.86));
  const adimK = karalar.length / 2 / nKara;
  let n = 0;
  for (let k = 0; k < nKara; k++) {
    const i = Math.floor(k * adimK) * 2;
    const p = kureNokta(karalar[i], karalar[i + 1]);
    yaz(v, n++, p[0], p[1], p[2], 1, p[0] / KURE_R, p[1] / KURE_R, p[2] / KURE_R, 1);
  }
  // Denizler: seyrek ve çok ince noktalar, kürenin yuvarlağını tamamlar
  const nDeniz = N - n - nHava;
  const adimD = denizler.length / 2 / Math.max(1, nDeniz);
  for (let k = 0; k < nDeniz; k++) {
    const i = Math.min(denizler.length / 2 - 1, Math.floor(k * adimD)) * 2;
    const p = kureNokta(denizler[i], denizler[i + 1]);
    yaz(v, n++, p[0], p[1], p[2], 0.34, p[0] / KURE_R, p[1] / KURE_R, p[2] / KURE_R, 1);
  }
  // Hava: kürenin çevresinde ince bir toz katmanı
  while (n < N) {
    const a = r() * TAU, e = Math.acos(2 * r() - 1);
    const t = r();
    const yar = KURE_R * (1.03 + 0.24 * t * t);
    yaz(v, n++, Math.sin(e) * Math.cos(a) * yar, Math.cos(e) * yar, Math.sin(e) * Math.sin(a) * yar, 0.3 + 0.5 * r() * (1 - t), 0, 0, 0, 3);
  }
  return v;
}

/* ---------------- Akış şeridi: kendi çevresinde burulan ipeksi bir yüzey ---------------- */
function dalga(N: number, r: () => number): Bicim {
  const tel = 40;
  const nHale = Math.round(N * 0.08);
  const nYuzey = N - nHale;
  const v = new Float32Array(N * ADIM);
  const P = (u: number, w: number): [number, number, number] => {
    const merkez = 0.3 * Math.sin(u * Math.PI * 1.12 + 0.5);
    const gen = 0.4 + 0.16 * Math.cos(u * Math.PI * 1.3 + 0.9);
    const bur = u * Math.PI * 1.22 + 0.7;
    return [u, merkez + w * gen * Math.cos(bur), w * gen * Math.sin(bur)];
  };
  let n = 0;
  for (let s = 0; s < tel; s++) {
    const hedef = s === tel - 1 ? nYuzey : Math.round(((s + 1) * nYuzey) / tel);
    const w = -1 + (2 * (s + 0.5)) / tel;
    const adet = hedef - n;
    const kayma = r();
    for (let i = 0; i < adet; i++) {
      const u = -1.05 + (2.1 * (i + kayma)) / adet;
      const p = P(u, w);
      const a = P(u + 0.004, w), b = P(u - 0.004, w), c = P(u, w + 0.02), d = P(u, w - 0.02);
      const ux = a[0] - b[0], uy = a[1] - b[1], uzz = a[2] - b[2];
      const wx = c[0] - d[0], wy = c[1] - d[1], wz = c[2] - d[2];
      let nx = uy * wz - uzz * wy, ny = uzz * wx - ux * wz, nz = ux * wy - uy * wx;
      const boy = Math.hypot(nx, ny, nz) || 1;
      nx /= boy; ny /= boy; nz /= boy;
      const kenar = 1 - 0.35 * Math.abs(w) ** 3;
      const uc = Math.min(1, (1.05 - Math.abs(u)) / 0.16);
      yaz(v, n++, p[0], p[1], p[2], 0.95 * kenar * Math.max(0, uc), nx, ny, nz, 1);
    }
  }
  const yuzeySon = n;
  while (n < N) haleYaz(v, n++, Math.floor(r() * yuzeySon), r, 0.04, 0.34);
  return v;
}

/* ---------------- Toz: sayfanın arkasında süzülen seyrek noktalar ---------------- */
function toz(N: number, r: () => number): Bicim {
  const v = new Float32Array(N * ADIM);
  for (let n = 0; n < N; n++) {
    const gorunur = r() < 0.3;
    yaz(v, n, (r() * 2 - 1) * 1.12, (r() * 2 - 1) * 2.1, (r() * 2 - 1) * 0.75, gorunur ? 0.45 + r() * r() * 1.7 : 0);
  }
  return v;
}

/* ---------------- Saçılma: açılışta noktaların geldiği geniş bulut ---------------- */
function sacilma(N: number, r: () => number): Bicim {
  const v = new Float32Array(N * ADIM);
  for (let n = 0; n < N; n++) {
    const a = r() * TAU, yar = 1.5 + r() * 1.8;
    yaz(v, n, Math.cos(a) * yar * 1.5, Math.sin(a) * yar, (r() * 2 - 1) * 1.2, 0.7);
  }
  return v;
}

function daire(N: number, r: () => number): Bicim {
  const v = new Float32Array(N * ADIM);
  for (let n = 0; n < N; n++) {
    const a = r() * TAU, yar = Math.sqrt(r()) * 0.8;
    yaz(v, n, Math.cos(a) * yar, Math.sin(a) * yar, (r() - 0.5) * 0.1, 1);
  }
  return v;
}

const IKON_SECENEK: Record<string, OrnekSecenek> = {
  kalp: { kabarik: 0.34, kap: 0.26 },
  insan: { kabarik: 0.15, kap: 0.07 },
};

/**
 * Adı verilen biçimi üretir.
 * Adlar: simge adları (kalp, sandalye, goz, kulak, el, insan, birlikte, altyazi, gorsel),
 * "dunya", "yildizlar", "dalga", "toz", "toz2", "sacilma" ya da "metin:KGED" gibi bir yazı.
 */
export function bicimUret(ad: string, N: number): Bicim {
  let tohum = 7;
  for (let i = 0; i < ad.length; i++) tohum = (Math.imul(tohum, 31) + ad.charCodeAt(i)) >>> 0;
  const r = rastgele(tohum);
  let v: Bicim | null = null;
  if (ad === 'dunya') v = kure(N, r);
  else if (ad === 'yildizlar') {
    const m = yildizMaskesi();
    if (m) v = maskedenOrnekle(m, N, r, { kabarik: 0.07, kap: 0.05, yogunluk: 4.2, hale: 0.07, kenar: 0.2, arka: 0.2 });
  } else if (ad === 'dalga') return dalga(N, r);
  else if (ad === 'toz' || ad === 'toz2') return toz(N, r);
  else if (ad === 'sacilma') v = sacilma(N, r);
  else if (ad.startsWith('metin:')) {
    const m = metinMaskesi(ad.slice(6));
    if (m) v = maskedenOrnekle(m, N, r, { kabarik: 0.075, kap: 0.03, yogunluk: 1.1, hale: 0.08 });
  } else if (ad in IKON) {
    const m = ikonMaskesi(ad as IkonAdi);
    if (m) v = maskedenOrnekle(m, N, r, IKON_SECENEK[ad] ?? {});
  }
  return sirala(v ?? daire(N, r));
}
