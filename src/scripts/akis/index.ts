// "Akış": sayfanın arkasında duran tek bir parçacık sahnesi. Noktalar girişte simgeden simgeye döner,
// sayfa kaydırıldıkça bölümlerdeki yuvalara akıp yeni biçimler alır (dünya küresi, yıldız halkası, kalp...).
//
// Erişilebilirlik: sahne tümüyle süstür (aria-hidden, tıklamayı engellemez). Yalnızca hareket açıkken
// kurulur; "Animasyonu durdur" düğmesi zamanı dondurur (kaydırmaya bağlı geçişler kullanıcının kendi
// hareketi olduğu için sürer). WebGL yoksa ya da hareket kapalıysa yuvalardaki durağan simgeler görünür.
import { motorKur, type Cerceve, type Motor, type Palet, type Uc } from './motor';
import { bicimUret, kureNokta, KURE_R } from './sekiller';

export type DonusTuru = 'sal' | 'don' | 'sabit' | 'kure';
export type Ozellik = {
  don?: DonusTuru;
  /** salınım genliği (radyan) */
  genlik?: number;
  hiz?: number;
  /** x ekseninde sabit eğim (radyan) */
  egim?: number;
  opak?: number;
  boy?: number;
  akis?: number;
  arka?: number;
  /** nokta boyutlarının dağınıklığı (0: eşit, 1: irili ufaklı) */
  sac?: number;
  /** ışık-gölge farkının gücü */
  isik?: number;
  /** biçimi saran yumuşak renk halesinin gücü (0–1) */
  hale?: number;
  /** arkada kalan noktaların odak dışı bulanıklığı (0: hepsi net) */
  odak?: number;
};
export type KareTanim = Ozellik & {
  ad: string;
  /** Biçimin oturacağı yuva; null ise bütün ekran */
  el: HTMLElement | null;
  /** Kaydırma konumu bu öğenin ortasına göre ölçülür (varsayılan: el) */
  olcu?: HTMLElement | null;
  /** Kaydırma konumunu doğrudan veren işlev (sabitlenen bölümlerin adımları için) */
  y?: () => number;
  sekil: string;
  /** Verilirse yuva bu biçimler arasında zamanla döner (giriş) */
  dongu?: string[];
  /** Biçimin tam oturmuş kaldığı kaydırma aralığı [baş, son] (sabitlenen ya da yapışan yuvalar için) */
  aralik?: () => [number, number];
  /** Biçim tam oturmuşken kaydırmada beklenen pay (px); verilmezse hesaplanır */
  tut?: number;
  /** Yuvayı doldurma oranı */
  doldur?: number;
  /** Yuvanın en-boy oranına esner (şerit, toz) */
  esnek?: boolean;
  /** Toz: kaydırdıkça derinliğe göre kayar */
  toz?: boolean;
};

type IcKare = { t: KareTanim; y: number; tut: number; sabitTut: number | null };

const SEKIL_OZELLIK: Record<string, Ozellik> = {
  dunya: { don: 'kure', arka: 0.93, boy: 1.4, akis: 0.004, sac: 0.85, isik: 0.4, hale: 0.7, odak: 0 },
  yildizlar: { don: 'sal', genlik: 0.26, hiz: 0.4, egim: 0.08, boy: 1.75, akis: 0.008, arka: 0.6, sac: 0.2, isik: 0.7, hale: 0.7, odak: 0.25 },
  dalga: { don: 'sal', genlik: 0.1, hiz: 0.3, egim: 0.42, boy: 2.1, akis: 0.02, arka: 0.5, opak: 1, sac: 0.3, isik: 0.75, hale: 1, odak: 0.8 },
  toz: { don: 'sabit', boy: 1.25, akis: 0.16, arka: 0.5, opak: 0.55, sac: 1, isik: 0, hale: 0, odak: 1 },
  toz2: { don: 'sabit', boy: 1.25, akis: 0.16, arka: 0.5, opak: 0.55, sac: 1, isik: 0, hale: 0, odak: 1 },
  sacilma: { don: 'sabit', boy: 1, akis: 0.2, arka: 0.3, opak: 0, sac: 1, isik: 0, hale: 0, odak: 1 },
};
const SIMGE_OZELLIK: Ozellik = { don: 'sal', genlik: 0.5, hiz: 0.5, egim: 0.06, boy: 1.9, akis: 0.012, arka: 0.72, opak: 1, sac: 0.22, isik: 1, hale: 1, odak: 0.85 };

const NORMAL: Palet = { r1: [0.184, 0.357, 1], r2: [0.416, 0.282, 1], r3: [1, 0.243, 0.541], vurgu: [1, 0.69, 0.125], zemin: [1, 1, 1], soluk: 0.5, isik: 1, sis: 0.34 };
const KONTRAST: Palet = { r1: [1, 1, 0], r2: [1, 1, 0], r3: [1, 1, 0], vurgu: [1, 1, 1], zemin: [0, 0, 0], soluk: 0.4, isik: 0.45, sis: 0 };

const BEKLE = 3.6; // sn: girişte bir simgenin ekranda kalma süresi
const DONUSUM = 2.0; // sn: simgeden simgeye geçiş
const sinirla = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const yumusat = (t: number) => t * t * (3 - 2 * t);

export type Akis = {
  /** Anahtar kareleri (sayfa sırasıyla) verir; yerleşim değişince yeniden çağrılır */
  kareler(liste: KareTanim[]): void;
  /** Kaydırma konumlarını yeniden ölçer (yerleşim, yazı boyutu ya da sabitleme değişince) */
  olc(): void;
  /** Açılış gösterisini oynatır: noktalar toplanıp "KGED" yazar, sonra girişteki ilk biçime akar */
  acilis(yazi: string, bitiyor: () => void): Promise<void>;
  acilisiGec(): void;
  durdur(): void;
  devam(): void;
  readonly durdu: boolean;
  /** Girişteki döngüyü verilen biçime götürür */
  sekleGit(i: number): void;
  readonly sekil: number;
  onSekil: ((i: number) => void) | null;
  onIlerleme: ((i: number, oran: number) => void) | null;
  /** Küreyi verilen noktaya çevirir (null: kendi salınımına döner) */
  kureHedef(enlem: number | null, boylam?: number): void;
  /** Küre üzerindeki (ya da yukseklik kadar üstündeki) bir noktanın ekrandaki yeri; küre görünür değilse null */
  kureIzdusum(enlem: number, boylam: number, yukseklik?: number): { x: number; y: number; on: boolean; agirlik: number } | null;
  /** Her kareden sonra çağrılır (küre işaretleri gibi sahneye bağlı öğeler için) */
  onKare: (() => void) | null;
  /** Kaydırma koordinatı: tam kısmı anahtar kare sırası, kesri bir sonrakine geçiş oranı */
  readonly konum: number;
  kontrast(acik: boolean): void;
  yoket(): void;
};

export function akisKur(): Akis | null {
  const html = document.documentElement;
  const tuval = document.createElement('canvas');
  tuval.className = 'akis-tuval';
  tuval.setAttribute('aria-hidden', 'true');

  // Parçacık sayısı: ekran ve donanıma göre. Yazılımla çizen sistemlerde (ekran kartı yok) hafif tutulur.
  const istek = Number(new URLSearchParams(location.search).get('parcacik')) || 0;
  let yazilim = false;
  try {
    const dene = document.createElement('canvas').getContext('webgl');
    const bilgi = dene?.getExtension('WEBGL_debug_renderer_info');
    const ad = bilgi && dene ? String(dene.getParameter(bilgi.UNMASKED_RENDERER_WEBGL)) : '';
    yazilim = /swiftshader|llvmpipe|software|basic render/i.test(ad);
    dene?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { /* bilgi alınamadıysa donanım var sayılır */ }
  const genislik = innerWidth;
  const cekirdek = navigator.hardwareConcurrency || 4;
  const adet = istek > 0 ? Math.round(sinirla(istek, 2000, 60000))
    : yazilim ? 7000
    : genislik >= 1100 && cekirdek >= 6 ? 24000
    : genislik >= 760 ? 15000 : 9000;
  const dprSinir = yazilim && !istek ? 1 : genislik < 760 ? 2 : 2;
  const nokta = sinirla(1.5 * Math.sqrt(22000 / adet), 1.4, 2.5);

  const motor: Motor | null = motorKur(tuval, adet, 1700, nokta);
  if (!motor) return null;
  document.body.prepend(tuval);
  html.classList.add('akis-acik');

  let W = 1, H = 1;
  let liste: IcKare[] = [];
  let g = 0; // yumuşatılmış bölüm koordinatı: tam kısmı anahtar kare, kesri karışım
  let gHazir = false;
  let zaman = 0;
  let son = 0;
  let raf = 0;
  let durdu = false;
  let yokEdildi = false;
  let sonS = scrollY;
  let hiz = 0;
  const imlec = { x: -9999, y: -9999, hx: -9999, hy: -9999, guc: 0, hedefGuc: 0, vx: 0, vy: 0, son: 0 };
  const dongu = { i: 0, sonraki: 0, p: 0, gecis: false, bekle: 0 };
  let giris: { evre: number; p: number; yazi: string; bitiyor: () => void; bitti: () => void; hizli: boolean } | null = null;
  const kure = { boylam: 16, enlem: 46, hedef: null as null | [number, number] };
  /** Yüksek kontrast: süs noktaları yazıların arkasında kısılır */
  let sade = html.dataset.kontrast === 'yuksek';
  // Küre izdüşümü her karede onlarca kez istenir: yuvanın yeri kare başına bir kez ölçülür
  let kareNo = 0;
  let kureSira = -2;
  let kureKare = -1;

  const ucA = bosUc(), ucB = bosUc(), ucC = bosUc(), kureUc = bosUc();
  const cerceve: Cerceve = { a: ucA, b: ucB, c: ucC, mixAB: 0, mixC: 0, zaman: 0, imlec: [0, 0, 0, 120], imlecHiz: [0, 0], hiz: 0 };

  function bosUc(): Uc {
    return { sekil: '', yer: [0, 0, 1, 1], don: [0, 0], opak: 1, boy: 1, akis: 0, arka: 0, kay: 0, sac: 0, isik: 1, hale: 0, odak: 1 };
  }

  /* ---------- biçimler ---------- */
  function bicim(ad: string) {
    if (!motor!.bicimVar(ad)) motor!.bicimYukle(ad, bicimUret(ad, adet));
    return ad;
  }
  let sira: string[] = [];
  let siraZaman = 0;
  function sirayiIsle() {
    siraZaman = 0;
    const ad = sira.shift();
    if (ad && !yokEdildi) bicim(ad);
    if (sira.length && !yokEdildi) siraZaman = window.setTimeout(sirayiIsle, 30);
  }
  function hazirla(adlar: string[]) {
    adlar.forEach((a) => { if (!motor!.bicimVar(a) && !sira.includes(a)) sira.push(a); });
    if (sira.length && !siraZaman) siraZaman = window.setTimeout(sirayiIsle, 60);
  }

  /* ---------- ölçüm ---------- */
  function boyutla() {
    W = tuval.clientWidth || innerWidth;
    H = tuval.clientHeight || innerHeight;
    motor!.boyutla(W, H, Math.min(devicePixelRatio || 1, dprSinir));
  }
  function olc() {
    boyutla();
    const enCok = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    let onceki = -1;
    liste.forEach((k) => {
      let y: number;
      const olcu = k.t.olcu ?? k.t.el;
      k.sabitTut = null;
      if (k.t.aralik) {
        const [bas, bit] = k.t.aralik();
        y = (bas + bit) / 2;
        k.sabitTut = Math.max(0, (bit - bas) / 2);
      } else if (k.t.y) y = k.t.y();
      else if (olcu) {
        const r = olcu.getBoundingClientRect();
        y = r.top + scrollY + r.height / 2 - H / 2;
      } else y = onceki + H;
      y = sinirla(y, 0, enCok);
      if (y <= onceki) y = onceki + 1;
      // Aralık bir önceki karenin üstüne binmesin
      if (k.sabitTut !== null) k.sabitTut = Math.min(k.sabitTut, Math.max(0, y - onceki - 40));
      k.y = y;
      onceki = y;
    });
    liste.forEach((k, i) => {
      const once = i > 0 ? k.y - liste[i - 1].y : Infinity;
      const sonra = i < liste.length - 1 ? liste[i + 1].y - k.y : Infinity;
      k.tut = k.sabitTut ?? k.t.tut ?? Math.min(H * 0.17, once * 0.26, sonra * 0.26);
    });
    gHazir = false;
    iste();
  }
  /** Kaydırma konumundan bölüm koordinatı */
  function hedefKoordinat(s: number) {
    const n = liste.length;
    if (n < 2) return 0;
    if (s <= liste[0].y) return 0;
    if (s >= liste[n - 1].y) return n - 1;
    let i = 0;
    while (i < n - 2 && liste[i + 1].y <= s) i++;
    const a = liste[i], b = liste[i + 1];
    let bas = a.y + a.tut, bit = b.y - b.tut;
    if (bit - bas < 40) { const orta = (a.y + b.y) / 2; bas = orta - 20; bit = orta + 20; }
    return i + sinirla((s - bas) / (bit - bas), 0, 1);
  }

  /* ---------- uç hesabı ---------- */
  function ozellik(t: KareTanim | null, sekil: string): Required<Ozellik> {
    const s = SEKIL_OZELLIK[sekil] ?? SIMGE_OZELLIK;
    // Döngüdeki biçimler kendi özelliklerini kullanır; tek biçimli karede karenin verdikleri baskındır
    const k: Ozellik = t && !t.dongu ? t : {};
    return {
      don: k.don ?? s.don ?? 'sal',
      genlik: k.genlik ?? s.genlik ?? 0.44,
      hiz: k.hiz ?? s.hiz ?? 0.52,
      egim: k.egim ?? s.egim ?? 0,
      opak: k.opak ?? (t?.dongu ? t.opak : undefined) ?? s.opak ?? 1,
      boy: k.boy ?? s.boy ?? 1,
      akis: k.akis ?? s.akis ?? 0.014,
      arka: k.arka ?? s.arka ?? 0.42,
      sac: k.sac ?? s.sac ?? 0.25,
      isik: k.isik ?? s.isik ?? 1,
      hale: k.hale ?? s.hale ?? 1,
      odak: k.odak ?? s.odak ?? 1,
    };
  }
  function yuva(t: KareTanim, uc: Uc) {
    if (t.el) {
      const r = t.el.getBoundingClientRect();
      const d = t.doldur ?? 0.92;
      uc.yer[0] = r.left + r.width / 2;
      uc.yer[1] = r.top + r.height / 2;
      if (t.esnek) { uc.yer[2] = (r.width / 2) * d; uc.yer[3] = (r.height / 2) * d; }
      else uc.yer[2] = uc.yer[3] = (Math.min(r.width, r.height) / 2) * d;
    } else {
      uc.yer[0] = W / 2; uc.yer[1] = H / 2; uc.yer[2] = W / 2; uc.yer[3] = H / 2;
    }
  }
  function ucDoldur(uc: Uc, k: IcKare, sekil: string, s: number) {
    const t = k.t;
    const o = ozellik(t, sekil);
    uc.sekil = bicim(sekil);
    yuva(t, uc);
    switch (o.don) {
      case 'sal':
        uc.don[0] = o.genlik * Math.sin(zaman * o.hiz);
        uc.don[1] = o.egim + o.genlik * 0.3 * Math.sin(zaman * o.hiz * 0.63 + 1.3);
        break;
      case 'don':
        uc.don[0] = zaman * o.hiz;
        uc.don[1] = o.egim;
        break;
      case 'kure':
        uc.don[0] = (-kure.boylam * Math.PI) / 180;
        uc.don[1] = (-kure.enlem * Math.PI) / 180;
        break;
      default:
        uc.don[0] = 0;
        uc.don[1] = o.egim;
    }
    uc.opak = o.opak;
    uc.boy = o.boy * sinirla(Math.min(uc.yer[2], uc.yer[3]) / 250, 0.5, 1.2);
    uc.akis = o.akis;
    uc.arka = o.arka;
    uc.sac = o.sac;
    uc.isik = o.isik;
    uc.hale = o.hale;
    uc.odak = o.odak;
    uc.kay = t.toz ? (s - k.y) / Math.max(1, H / 2) : 0;
  }

  /* ---------- kare döngüsü ---------- */
  function iste() {
    if (!raf && !yokEdildi && !document.hidden) raf = requestAnimationFrame(kare);
  }
  function kare(simdi: number) {
    raf = 0;
    if (yokEdildi) return;
    kareNo++;
    const dt = son ? Math.min(0.05, Math.max(0.001, (simdi - son) / 1000)) : 0.016;
    son = simdi;
    if (!durdu) zaman += dt;
    if (!liste.length) { motor!.temizle(); return; }

    const s = scrollY;
    const ham = sinirla(s - sonS, -80, 80);
    sonS = s;
    hiz += (ham * 0.5 - hiz) * Math.min(1, dt * 8);
    if (Math.abs(hiz) < 0.02) hiz = 0;

    const G = hedefKoordinat(s);
    if (!gHazir) { g = G; gHazir = true; }
    else {
      g += (G - g) * (1 - Math.exp(-dt * 6.5));
      if (Math.abs(G - g) < 0.0005) g = G;
    }
    const n = liste.length;
    const i = Math.min(n - 1, Math.max(0, Math.floor(g)));
    const m = i >= n - 1 ? 0 : g - i;
    const kA = liste[i];
    const kC = liste[Math.min(n - 1, i + 1)];

    // Küre: üzerine gelinen ülkeye döner; yoksa Avrupa çevresinde ağır ağır salınır
    const hb = kure.hedef ? kure.hedef[1] : 15 + 24 * Math.sin(zaman * 0.11);
    const he = kure.hedef ? sinirla(kure.hedef[0], 22, 62) : 45 + 4 * Math.sin(zaman * 0.07);
    const kk = 1 - Math.exp(-dt * (kure.hedef ? 4.5 : 1.5));
    kure.boylam += (hb - kure.boylam) * kk;
    kure.enlem += (he - kure.enlem) * kk;

    // A ve B uçları
    let mixAB = 0;
    if (giris) {
      const gr = giris;
      const kHero = liste[0];
      const orta: KareTanim = { ad: 'acilis', el: null, sekil: gr.yazi };
      if (gr.evre === 0) gr.p += dt / (gr.hizli ? 0.25 : 1.3);
      else if (gr.evre === 1) gr.p += dt / (gr.hizli ? 0.05 : 0.7);
      else gr.p += dt / (gr.hizli ? 0.8 : 1.6);
      if (gr.p >= 1) {
        gr.p = 0;
        gr.evre++;
        if (gr.evre === 2) gr.bitiyor();
      }
      if (gr.evre >= 3) {
        giris = null;
        dongu.bekle = 0;
        gr.bitti();
      } else {
        const sekil0 = kHero.t.dongu?.[dongu.i] ?? kHero.t.sekil;
        const ortaKare: IcKare = { t: orta, y: 0, tut: 0, sabitTut: null };
        if (gr.evre === 0) {
          ucDoldur(ucA, ortaKare, 'sacilma', s);
          ucDoldur(ucB, ortaKare, gr.yazi, s);
          acilisYuvasi(ucA, 2.2);
          acilisYuvasi(ucB, 1);
          ucA.opak = 0;
          mixAB = gr.p;
        } else if (gr.evre === 1) {
          ucDoldur(ucA, ortaKare, gr.yazi, s);
          ucDoldur(ucB, ortaKare, gr.yazi, s);
          acilisYuvasi(ucA, 1);
          acilisYuvasi(ucB, 1);
        } else {
          ucDoldur(ucA, ortaKare, gr.yazi, s);
          acilisYuvasi(ucA, 1);
          ucDoldur(ucB, kHero, sekil0, s);
          mixAB = gr.p;
        }
      }
    }
    if (!giris) {
      const d = kA.t.dongu;
      if (d && d.length) {
        if (!durdu && g < 0.55) {
          if (dongu.gecis) {
            dongu.p += dt / DONUSUM;
            if (dongu.p >= 1) { dongu.i = dongu.sonraki; dongu.p = 0; dongu.gecis = false; dongu.bekle = 0; }
          } else if (d.length > 1) {
            dongu.bekle += dt;
            akis.onIlerleme?.(dongu.i, Math.min(1, dongu.bekle / BEKLE));
            if (dongu.bekle >= BEKLE) {
              dongu.sonraki = (dongu.i + 1) % d.length;
              dongu.gecis = true;
              dongu.p = 0;
              akis.onSekil?.(dongu.sonraki);
            }
          }
        }
        ucDoldur(ucA, kA, d[dongu.i % d.length], s);
        if (dongu.gecis) { ucDoldur(ucB, kA, d[dongu.sonraki % d.length], s); mixAB = dongu.p; }
        else kopyala(ucB, ucA);
      } else {
        ucDoldur(ucA, kA, kA.t.sekil, s);
        kopyala(ucB, ucA);
      }
    }
    // C ucu
    if (kC === kA) kopyala(ucC, mixAB > 0 ? ucB : ucA);
    else {
      const d = kC.t.dongu;
      ucDoldur(ucC, kC, d && d.length ? d[dongu.i % d.length] : kC.t.sekil, s);
    }

    // Yüksek kontrastta okunaklılık önce gelir: yuvası olmayan toz ve yuvalar arasında uçuşan noktalar
    // yazıların arkasında kalabildiği için kısılır; yuvasına oturan simge tam parlaklıkta kalır.
    if (sade && !giris) {
      const yol = 1 - 0.82 * Math.sin(Math.PI * m);
      const a = yol * (kA.t.el ? 1 : 0.22);
      ucA.opak *= a;
      ucB.opak *= a;
      ucC.opak *= yol * (kC.t.el ? 1 : 0.22);
    }

    // İmleç
    const ik = 1 - Math.exp(-dt * 9);
    const ox = imlec.x, oy = imlec.y;
    if (imlec.x < -9000) { imlec.x = imlec.hx; imlec.y = imlec.hy; }
    imlec.x += (imlec.hx - imlec.x) * ik;
    imlec.y += (imlec.hy - imlec.y) * ik;
    const hx = ox < -9000 ? 0 : sinirla((imlec.x - ox) * 3, -60, 60);
    const hy = oy < -9000 ? 0 : sinirla((imlec.y - oy) * 3, -60, 60);
    imlec.vx += (hx - imlec.vx) * Math.min(1, dt * 10);
    imlec.vy += (hy - imlec.vy) * Math.min(1, dt * 10);
    if (simdi - imlec.son > 2600) imlec.hedefGuc = 0;
    imlec.guc += (imlec.hedefGuc - imlec.guc) * Math.min(1, dt * 4);

    cerceve.mixAB = mixAB;
    cerceve.mixC = m;
    cerceve.zaman = zaman;
    cerceve.imlec[0] = imlec.x; cerceve.imlec[1] = imlec.y; cerceve.imlec[2] = imlec.guc; cerceve.imlec[3] = sinirla(Math.min(W, H) * 0.14, 70, 130);
    cerceve.imlecHiz[0] = imlec.vx; cerceve.imlecHiz[1] = imlec.vy;
    cerceve.hiz = hiz;
    if (ucA.opak <= 0.001 && ucB.opak <= 0.001 && ucC.opak <= 0.001) motor!.temizle();
    else motor!.ciz(cerceve);
    akis.onKare?.();

    // Duraklatılmışken yalnızca hâlâ yerine oturan bir şey varsa sürdür
    const oturuyor = Math.abs(G - g) > 0.0005 || Math.abs(hiz) > 0.02 || Math.abs(imlec.hedefGuc - imlec.guc) > 0.01 || imlec.guc > 0.01 || !!giris;
    if (!durdu || oturuyor) iste();
  }
  function kopyala(h: Uc, k: Uc) {
    h.sekil = k.sekil;
    h.yer[0] = k.yer[0]; h.yer[1] = k.yer[1]; h.yer[2] = k.yer[2]; h.yer[3] = k.yer[3];
    h.don[0] = k.don[0]; h.don[1] = k.don[1];
    h.opak = k.opak; h.boy = k.boy; h.akis = k.akis; h.arka = k.arka; h.kay = k.kay; h.sac = k.sac; h.isik = k.isik; h.hale = k.hale; h.odak = k.odak;
  }
  function acilisYuvasi(uc: Uc, carpan: number) {
    const o = Math.min(W * 0.4, H * 0.62) * carpan;
    uc.yer[0] = W / 2; uc.yer[1] = H * 0.47; uc.yer[2] = o; uc.yer[3] = o;
    uc.don[0] = 0.16 * Math.sin(zaman * 0.9); uc.don[1] = 0.05;
    uc.boy = 1.9 * sinirla(o / 250, 0.5, 1.2);
    uc.akis = 0.01; uc.arka = 0.3; uc.opak = 1; uc.kay = 0; uc.sac = 0.3; uc.isik = 0.8; uc.hale = 0.8; uc.odak = 0.3;
  }

  /* ---------- olaylar ---------- */
  const kaydi = () => iste();
  const fare = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    imlec.hx = e.clientX; imlec.hy = e.clientY;
    imlec.hedefGuc = 1;
    imlec.son = performance.now();
    iste();
  };
  const fareCikti = (e: MouseEvent) => { if (!e.relatedTarget) imlec.hedefGuc = 0; };
  const gorunurluk = () => { if (!document.hidden) { son = 0; iste(); } };
  let boyutZaman = 0;
  const boyutDegisti = () => {
    clearTimeout(boyutZaman);
    boyutZaman = window.setTimeout(olc, 120);
    boyutla();
    iste();
  };
  addEventListener('scroll', kaydi, { passive: true });
  addEventListener('pointermove', fare, { passive: true });
  document.addEventListener('mouseout', fareCikti);
  document.addEventListener('visibilitychange', gorunurluk);
  addEventListener('resize', boyutDegisti);

  const akis: Akis = {
    onSekil: null,
    onIlerleme: null,
    onKare: null,
    kareler(tanimlar) {
      liste = tanimlar.map((t) => ({ t, y: 0, tut: 0, sabitTut: null }));
      kureSira = -2;
      const ilk = tanimlar[0];
      if (ilk) bicim(ilk.dongu?.[dongu.i] ?? ilk.sekil);
      hazirla(tanimlar.flatMap((t) => [...(t.dongu ?? []), t.sekil]));
      olc();
    },
    olc,
    acilis(yazi, bitiyor) {
      const ad = `metin:${yazi}`;
      bicim('sacilma');
      bicim(ad);
      return new Promise<void>((bitti) => {
        giris = { evre: 0, p: 0, yazi: ad, bitiyor, bitti, hizli: false };
        iste();
      });
    },
    acilisiGec() {
      if (giris) giris.hizli = true;
    },
    durdur() { durdu = true; },
    devam() { durdu = false; son = 0; iste(); },
    get durdu() { return durdu; },
    sekleGit(i) {
      const d = liste[0]?.t.dongu;
      if (!d || !d.length) return;
      const hedef = ((i % d.length) + d.length) % d.length;
      if (dongu.gecis) { dongu.i = dongu.sonraki; dongu.gecis = false; }
      dongu.p = 0;
      dongu.bekle = 0;
      if (hedef === dongu.i) return;
      dongu.sonraki = hedef;
      if (durdu) { dongu.i = hedef; }
      else dongu.gecis = true;
      akis.onSekil?.(hedef);
      iste();
    },
    get sekil() { return dongu.gecis ? dongu.sonraki : dongu.i; },
    kureHedef(enlem, boylam) {
      kure.hedef = enlem === null || boylam === undefined ? null : [enlem, boylam];
      iste();
    },
    get konum() { return g; },
    kureIzdusum(enlem, boylam, yukseklik = 0) {
      if (kureSira === -2) kureSira = liste.findIndex((k) => k.t.sekil === 'dunya' && !k.t.dongu);
      const idx = kureSira;
      if (idx < 0) return null;
      const agirlik = sinirla(1 - Math.abs(g - idx) * 2.2, 0, 1);
      if (agirlik <= 0) return null;
      const gecici = kureUc;
      if (kureKare !== kareNo) { yuva(liste[idx].t, gecici); kureKare = kareNo; }
      const [x0, y0, z0] = kureNokta(enlem, boylam, KURE_R * (1 + yukseklik));
      const ay = (-kure.boylam * Math.PI) / 180, ax = (-kure.enlem * Math.PI) / 180;
      const x1 = Math.cos(ay) * x0 + Math.sin(ay) * z0;
      const z1 = -Math.sin(ay) * x0 + Math.cos(ay) * z0;
      const y2 = Math.cos(ax) * y0 - Math.sin(ax) * z1;
      const z2 = Math.sin(ax) * y0 + Math.cos(ax) * z1;
      const olcek = Math.min(gecici.yer[2], gecici.yer[3]);
      const k = 1700 / (1700 - z2 * olcek);
      return { x: gecici.yer[0] + x1 * gecici.yer[2] * k, y: gecici.yer[1] + y2 * gecici.yer[3] * k, on: z2 > 0.12, agirlik: yumusat(agirlik) };
    },
    kontrast(acik) {
      sade = acik;
      motor.palet(acik ? KONTRAST : NORMAL);
      iste();
    },
    yoket() {
      yokEdildi = true;
      cancelAnimationFrame(raf);
      clearTimeout(siraZaman);
      clearTimeout(boyutZaman);
      removeEventListener('scroll', kaydi);
      removeEventListener('pointermove', fare);
      document.removeEventListener('mouseout', fareCikti);
      document.removeEventListener('visibilitychange', gorunurluk);
      removeEventListener('resize', boyutDegisti);
      giris?.bitti();
      giris = null;
      motor.yoket();
      tuval.remove();
      html.classList.remove('akis-acik');
    },
  };

  motor.palet(sade ? KONTRAST : NORMAL);
  boyutla();
  return akis;
}
