// Kahraman alanındaki nokta parçacıkları: binlerce nokta engellilik simgeleri
// (kalp, tekerlekli sandalye, göz, kulak, el, küre) arasında dönüşür.
// Noktalar Braille'e gönderme yapar. Canvas yalnızca süstür (aria-hidden);
// her simgenin anlamı sayfada yazıyla da verilir.

type Ciz = (c: CanvasRenderingContext2D) => void;

const kapsul = (c: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, w: number) => {
  c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
};

/** 400×400 kutuya siyah dolu biçimler. */
export const SEKILLER: Record<string, Ciz> = {
  kalp(c) {
    c.beginPath();
    c.moveTo(200, 356);
    c.bezierCurveTo(64, 270, 22, 188, 56, 116);
    c.bezierCurveTo(90, 46, 172, 44, 200, 110);
    c.bezierCurveTo(228, 44, 310, 46, 344, 116);
    c.bezierCurveTo(378, 188, 336, 270, 200, 356);
    c.fill();
  },
  sandalye(c) {
    c.beginPath(); c.arc(236, 62, 32, 0, Math.PI * 2); c.fill();
    kapsul(c, 222, 118, 204, 214, 38);
    kapsul(c, 214, 150, 290, 160, 26);
    kapsul(c, 204, 222, 292, 222, 36);
    kapsul(c, 292, 222, 330, 318, 32);
    c.lineWidth = 28; c.lineCap = 'round';
    c.beginPath(); c.arc(184, 284, 86, -0.18 * Math.PI, 1.42 * Math.PI); c.stroke();
  },
  goz(c) {
    c.lineWidth = 28; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(26, 200); c.quadraticCurveTo(200, 40, 374, 200); c.quadraticCurveTo(200, 360, 26, 200); c.closePath(); c.stroke();
    c.beginPath(); c.arc(200, 200, 74, 0, Math.PI * 2); c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath(); c.arc(200, 200, 30, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(232, 170, 12, 0, Math.PI * 2); c.fill();
    c.globalCompositeOperation = 'source-over';
  },
  kulak(c) {
    c.save(); c.translate(-34, 6);
    c.lineWidth = 34; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(96, 150);
    c.bezierCurveTo(96, 70, 160, 36, 214, 40);
    c.bezierCurveTo(282, 44, 318, 104, 310, 168);
    c.bezierCurveTo(304, 214, 268, 232, 252, 262);
    c.bezierCurveTo(238, 290, 248, 330, 214, 352);
    c.bezierCurveTo(186, 370, 150, 356, 140, 330);
    c.stroke();
    c.lineWidth = 26;
    c.beginPath();
    c.moveTo(154, 160);
    c.bezierCurveTo(154, 118, 186, 100, 212, 104);
    c.bezierCurveTo(244, 108, 256, 140, 244, 168);
    c.bezierCurveTo(234, 190, 206, 196, 204, 226);
    c.stroke();
    c.restore();
    c.lineWidth = 20; c.lineCap = 'round';
    for (const r of [50, 92]) { c.beginPath(); c.arc(292, 200, r, -0.3 * Math.PI, 0.3 * Math.PI); c.stroke(); }
  },
  el(c) {
    c.beginPath(); c.roundRect(118, 186, 176, 150, 44); c.fill();
    kapsul(c, 150, 210, 142, 84, 38);
    kapsul(c, 194, 206, 194, 58, 40);
    kapsul(c, 238, 210, 246, 76, 38);
    kapsul(c, 278, 228, 298, 120, 34);
    kapsul(c, 136, 300, 72, 222, 40);
    c.beginPath(); c.roundRect(150, 300, 116, 76, 22); c.fill();
  },
  kure(c) {
    const cx = 200, cy = 200, R = 156;
    c.lineWidth = 26; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 15;
    for (const k of [0.36, 0.72]) { c.beginPath(); c.ellipse(cx, cy, R * k, R, 0, 0, Math.PI * 2); c.stroke(); }
    c.beginPath(); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
    for (const f of [-0.52, 0, 0.52]) {
      const y = cy + R * Math.sin(f), w = R * Math.cos(f);
      c.beginPath(); c.moveTo(cx - w, y); c.lineTo(cx + w, y); c.stroke();
    }
  },
};

type Ornek = { x: Float32Array; y: Float32Array; g: number };
const onbellek = new Map<string, Ornek>();

/** Biçimden eşit aralıklı nokta ızgarası örnekler; koordinatlar -0,5…0,5 arası. */
function ornekle(ad: string, adet: number): Ornek {
  const anahtar = `${ad}:${adet}`;
  const var_ = onbellek.get(anahtar);
  if (var_) return var_;
  const S = 400;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = c.strokeStyle = '#000';
  SEKILLER[ad](c);
  const v = c.getImageData(0, 0, S, S).data;
  let alan = 0;
  for (let i = 3; i < v.length; i += 4) if (v[i] > 127) alan++;
  const g = Math.sqrt(alan / adet);
  const nok: [number, number][] = [];
  for (let y = g / 2; y < S; y += g) for (let x = g / 2; x < S; x += g) {
    if (v[(Math.round(y) * S + Math.round(x)) * 4 + 3] > 127) nok.push([x / S - 0.5, y / S - 0.5]);
  }
  // Fazlaysa rastgele ayıkla, azsa yakınına kopyala
  while (nok.length > adet) nok.splice(Math.floor(Math.random() * nok.length), 1);
  while (nok.length < adet) {
    const p = nok[Math.floor(Math.random() * nok.length)];
    nok.push([p[0] + ((Math.random() - 0.5) * g) / S, p[1] + ((Math.random() - 0.5) * g) / S]);
  }
  // Dönüşümler dağınık değil akıcı görünsün: noktaları merkeze göre açıya, sonra uzaklığa göre sırala
  nok.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]) || a[0] * a[0] + a[1] * a[1] - (b[0] * b[0] + b[1] * b[1]));
  const o: Ornek = { x: new Float32Array(adet), y: new Float32Array(adet), g: g / S };
  nok.forEach((p, i) => { o.x[i] = p[0]; o.y[i] = p[1]; });
  onbellek.set(anahtar, o);
  return o;
}

const kirp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const yumusak = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Soldan sağa mavi → mor → pembe; yüksek kontrastta tümü sarı
const PALET = [[47, 91, 255], [106, 72, 255], [255, 62, 138]];
const KOVA = 18;
const renkler = Array.from({ length: KOVA }, (_, i) => {
  const t = i / (KOVA - 1);
  const [a, b, k] = t < 0.5 ? [PALET[0], PALET[1], t * 2] : [PALET[1], PALET[2], (t - 0.5) * 2];
  return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(',')})`;
});
const VURGU = ['#ffcf3d', '#0f1130'];

export interface ParcacikSecenek {
  sira: string[];
  /** Bir biçimde bekleme süresi (ms) */
  bekle?: number;
  /** Dönüşüm süresi (ms) */
  donusum?: number;
  /** Bir biçime dönüşüm başladığında */
  onSekil?: (i: number, sure: number) => void;
  /** Her karede: etkin biçim ve o biçimde geçen sürenin oranı (0–1) */
  onKare?: (i: number, oran: number) => void;
}

export interface Parcaciklar {
  baslat(dagilarak?: boolean): void;
  durdur(): void;
  devam(): void;
  readonly durdu: boolean;
  /** Hareketsiz çizim: tek biçim, animasyon yok */
  sabit(i?: number): void;
  /** Durmuşken (ör. renk ayarı değişince) mevcut kareyi yeniden çiz */
  yenile(): void;
  yoket(): void;
}

export function parcacikKur(canvas: HTMLCanvasElement, s: ParcacikSecenek): Parcaciklar {
  const c = canvas.getContext('2d')!;
  const BEKLE = s.bekle ?? 3400;
  const DONUS = s.donusum ?? 1900;
  const html = document.documentElement;

  let W = 0, H = 0, dpr = 1, boy = 0, adet = 0;
  // Konumlar normalize (−0,5…0,5) tutulur; çizerken piksele çevrilir, böylece yeniden boyutlanma sorun olmaz
  let sx = new Float32Array(0), sy = sx, tx = sx, ty = sx, ox = sx, oy = sx, gec = sx, faz = sx, kiv = sx, sg = 1, tg = 1;
  let vurgu = new Uint8Array(0);
  let xs = new Float32Array(0), ys = xs, rs = xs;
  let aktif = 0, zaman = 0, morfBas = 0, morfSure = DONUS, beklemede = false;
  let raf = 0, son = 0, gorunur = true, durdu = false, calisiyor = false, sabitMod = false;
  const imlec = { x: 0, y: 0, var: false };
  const kovalar: number[][] = Array.from({ length: KOVA + VURGU.length }, () => []);

  function olc() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, Math.round(r.width * dpr));
    H = Math.max(1, Math.round(r.height * dpr));
    canvas.width = W; canvas.height = H;
    boy = Math.min(W, H) * 0.9;
    const yeniAdet = r.width < 360 ? 950 : r.width < 540 ? 1300 : 1700;
    if (yeniAdet !== adet) kur(yeniAdet);
  }

  function kur(n: number) {
    adet = n;
    const yeni = () => new Float32Array(n);
    sx = yeni(); sy = yeni(); tx = yeni(); ty = yeni(); ox = yeni(); oy = yeni(); gec = yeni(); faz = yeni(); kiv = yeni();
    vurgu = new Uint8Array(n);
    xs = yeni(); ys = yeni(); rs = yeni();
    const o = ornekle(s.sira[aktif], n);
    for (let i = 0; i < n; i++) {
      sx[i] = tx[i] = o.x[i]; sy[i] = ty[i] = o.y[i];
      faz[i] = Math.random() * Math.PI * 2;
      kiv[i] = (Math.random() - 0.5) * 0.9;
      const r = Math.random();
      vurgu[i] = r < 0.035 ? 1 : r < 0.065 ? 2 : 0;
    }
    sg = tg = o.g;
  }

  /** i. biçime dönüşümü başlat; dagilarak = noktalar rastgele yerlerden gelir */
  function hedefle(i: number, dagilarak = false) {
    const o = ornekle(s.sira[i], adet);
    const k = morfBas >= 0 ? ilerleme() : 1;
    for (let j = 0; j < adet; j++) {
      // Yarıda kalan dönüşüm varsa bulunduğu yerden devam et
      const [x, y] = konum(j, k);
      sx[j] = dagilarak ? (Math.random() - 0.5) * 2.4 : x;
      sy[j] = dagilarak ? (Math.random() - 0.5) * 2.4 + 0.3 : y;
      tx[j] = o.x[j]; ty[j] = o.y[j];
      // Soldan sağa akan dalga + biraz rastlantı
      gec[j] = kirp((o.x[j] + 0.5) * 0.7 + Math.random() * 0.3);
    }
    sg = dagilarak ? o.g * 0.4 : tg; tg = o.g;
    aktif = i; morfBas = zaman; morfSure = dagilarak ? DONUS * 1.25 : DONUS; beklemede = false;
    s.onSekil?.(i, morfSure + BEKLE);
  }

  const ilerleme = () => kirp((zaman - morfBas) / morfSure);
  function konum(j: number, k: number): [number, number] {
    const p = yumusak(kirp((k - gec[j] * 0.38) / 0.62));
    const dx = tx[j] - sx[j], dy = ty[j] - sy[j];
    const kavis = Math.sin(Math.PI * p) * kiv[j] * 0.35;
    return [sx[j] + dx * p - dy * kavis, sy[j] + dy * p + dx * kavis];
  }

  function ciz() {
    c.clearRect(0, 0, W, H);
    const k = ilerleme();
    const cx = W / 2, cy = H / 2;
    const kontrast = html.dataset.kontrast === 'yuksek';
    const g = (sg + (tg - sg) * yumusak(k)) * boy;
    const R = 90 * dpr, R2 = R * R;
    for (const kv of kovalar) kv.length = 0;
    for (let j = 0; j < adet; j++) {
      const [nx, ny] = konum(j, k);
      let x = cx + nx * boy, y = cy + ny * boy;
      // Hafif süzülme
      if (!sabitMod) { x += Math.sin(zaman * 0.0011 + faz[j]) * 0.9 * dpr; y += Math.cos(zaman * 0.0013 + faz[j]) * 0.9 * dpr; }
      // İmleç yakındaki noktaları iter
      let hx = 0, hy = 0;
      if (imlec.var && !sabitMod) {
        const dx = x - imlec.x, dy = y - imlec.y, d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > 0.01) { const d = Math.sqrt(d2), f = (1 - d / R) * R * 0.55; hx = (dx / d) * f; hy = (dy / d) * f; }
      }
      ox[j] += (hx - ox[j]) * 0.14; oy[j] += (hy - oy[j]) * 0.14;
      x += ox[j]; y += oy[j];
      // Işıltı dalgası: nokta boyu çapraz bir dalgayla nefes alır
      const dalga = sabitMod ? 1 : 1 + 0.3 * Math.sin(zaman * 0.0032 - (x + y) * 0.006 / dpr);
      xs[j] = x; ys[j] = y; rs[j] = Math.max(0.6 * dpr, g * 0.33 * dalga);
      const kova = kontrast ? 0 : vurgu[j] ? KOVA + vurgu[j] - 1 : Math.round(kirp((x - (cx - boy / 2)) / boy) * (KOVA - 1));
      kovalar[kova].push(j);
    }
    kovalar.forEach((kv, i) => {
      if (!kv.length) return;
      c.fillStyle = kontrast ? '#ffff00' : i < KOVA ? renkler[i] : VURGU[i - KOVA];
      c.beginPath();
      for (const j of kv) { c.moveTo(xs[j] + rs[j], ys[j]); c.arc(xs[j], ys[j], rs[j], 0, Math.PI * 2); }
      c.fill();
    });
  }

  function kare(t: number) {
    raf = 0;
    const dt = Math.min(64, t - (son || t));
    son = t;
    zaman += dt;
    if (!beklemede && ilerleme() >= 1) beklemede = true;
    if (beklemede && zaman - morfBas - morfSure >= BEKLE) hedefle((aktif + 1) % s.sira.length);
    ciz();
    s.onKare?.(aktif, kirp((zaman - morfBas) / (morfSure + BEKLE)));
    iste();
  }
  const iste = () => {
    if (!raf && calisiyor && !durdu && gorunur && !document.hidden) raf = requestAnimationFrame(kare);
  };
  const birak = () => { if (raf) cancelAnimationFrame(raf); raf = 0; son = 0; };

  // Olaylar
  const io = new IntersectionObserver(([g]) => { gorunur = g.isIntersecting; gorunur ? iste() : birak(); });
  io.observe(canvas);
  const gorunurluk = () => (document.hidden ? birak() : iste());
  document.addEventListener('visibilitychange', gorunurluk);
  const ro = new ResizeObserver(() => { olc(); if (sabitMod || !raf) ciz(); });
  ro.observe(canvas);
  const kap = canvas.parentElement!;
  const hareket = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    imlec.x = (e.clientX - r.left) * dpr; imlec.y = (e.clientY - r.top) * dpr; imlec.var = true;
  };
  const cik = () => { imlec.var = false; };
  const kalk = (e: PointerEvent) => { if (e.pointerType !== 'mouse') cik(); };
  kap.addEventListener('pointermove', hareket, { passive: true });
  kap.addEventListener('pointerleave', cik);
  kap.addEventListener('pointerdown', hareket, { passive: true });
  kap.addEventListener('pointerup', kalk);

  olc();

  return {
    baslat(dagilarak = true) {
      sabitMod = false; calisiyor = true; durdu = false; zaman = 0; morfBas = 0;
      hedefle(0, dagilarak);
      iste();
    },
    durdur() { durdu = true; birak(); },
    devam() { durdu = false; iste(); },
    get durdu() { return durdu; },
    sabit(i = 0) {
      birak(); calisiyor = false; sabitMod = true;
      aktif = i;
      const o = ornekle(s.sira[i], adet);
      for (let j = 0; j < adet; j++) { sx[j] = tx[j] = o.x[j]; sy[j] = ty[j] = o.y[j]; ox[j] = oy[j] = 0; }
      sg = tg = o.g; morfBas = zaman; morfSure = 1;
      zaman += 1;
      ciz();
    },
    yenile() { if (!raf) ciz(); },
    yoket() {
      birak(); calisiyor = false;
      io.disconnect(); ro.disconnect();
      document.removeEventListener('visibilitychange', gorunurluk);
      kap.removeEventListener('pointermove', hareket);
      kap.removeEventListener('pointerleave', cik);
      kap.removeEventListener('pointerdown', hareket);
      kap.removeEventListener('pointerup', kalk);
      c.clearRect(0, 0, W, H);
    },
  };
}
