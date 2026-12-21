// Parçacık motoru (WebGL). Durumsuzdur: her parçacığın yeri, o karede verilen üç uç (A, B, C)
// ve iki karışım değerinden köşe gölgelendiricisinde hesaplanır.
//   konum = karış( karış(A, B, zamanlı), C, kaydırmalı )
// A→B zamanla oynayan dönüşümdür (girişteki simge döngüsü), →C ise kaydırmaya bağlıdır (bölümden bölüme).
// Her ucun kendi yuvası (ekrandaki yeri ve ölçeği), dönüşü ve görünüm ayarları vardır.
import { ADIM, type Bicim } from './sekiller';

export type Uc = {
  sekil: string;
  /** merkez x, merkez y (CSS pikseli), yatay ölçek, dikey ölçek (birim başına piksel) */
  yer: [number, number, number, number];
  /** y ekseni ve x ekseni çevresinde dönüş (radyan) */
  don: [number, number];
  opak: number;
  boy: number;
  /** yerinde süzülme miktarı */
  akis: number;
  /** arkada kalan noktaların ne kadar silikleşeceği (0–1) */
  arka: number;
  /** toz için kaydırma paralaksı (birim) */
  kay: number;
  /** nokta boyutlarının ne kadar dağınık olacağı (0: eşit, 1: irili ufaklı) */
  sac: number;
  /** ışık-gölge farkının gücü (0: düz, 1: belirgin kabartma) */
  isik: number;
  /** biçimi saran yumuşak renk halesinin gücü (0–1) */
  hale: number;
  /** arkada kalan noktaların odak dışı bulanıklığı (0: hepsi net, 1: belirgin) */
  odak: number;
};
export type Cerceve = {
  a: Uc; b: Uc; c: Uc;
  mixAB: number; mixC: number;
  zaman: number;
  /** x, y, güç (0–1), yarıçap (px) */
  imlec: [number, number, number, number];
  imlecHiz: [number, number];
  /** kaydırma hızı (px/kare, yumuşatılmış) */
  hiz: number;
};
/** soluk: arkadaki noktaların zemine karışma oranı; isik: ışık-gölge farkının gücü; sis: renk halesinin gücü (0: kapalı) */
export type Palet = { r1: number[]; r2: number[]; r3: number[]; vurgu: number[]; zemin: number[]; soluk: number; isik: number; sis: number };

const KOSE = `
precision highp float;
attribute vec4 aA;
attribute vec4 aNA;
attribute vec4 aB;
attribute vec4 aNB;
attribute vec4 aC;
attribute vec4 aNC;
attribute vec4 aT;
uniform vec4 uYer[3];
uniform vec4 uAyar[3];
uniform vec4 uEk[3];
uniform vec4 uIsik[3];
uniform vec2 uMix;
uniform vec2 uCoz;
uniform float uDpr;
uniform float uZaman;
uniform float uNokta;
uniform float uKam;
uniform float uHiz;
uniform float uGecis;
uniform vec4 uImlec;
uniform vec2 uImlecHiz;
uniform vec3 uR1;
uniform vec3 uR2;
uniform vec3 uR3;
uniform vec3 uVurgu;
uniform vec3 uZemin;
uniform vec2 uTon;
varying vec4 vRenk;
varying vec2 vBoy;

const float PI = 3.14159265;
// Hale geçişinde çizilen noktaların payı
const float HALE_PAY = 0.36;
// Işık sol üstten ve önden gelir (y aşağı doğru arttığı için yukarısı eksi)
const vec3 ISIK = vec3(-0.46, -0.6, 0.655);

vec3 dondur(vec3 p, vec2 d) {
  float c = cos(d.x), s = sin(d.x);
  p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  c = cos(d.y); s = sin(d.y);
  return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
}
// Sıkıştırılamaz (ıraksamasız) akış alanı: her bileşen kendi ekseninden bağımsızdır
vec3 akis(vec3 p, float t) {
  return 0.5 * vec3(
    sin(p.y * 1.7 + t) + sin(p.z * 2.3 - t * 0.7),
    sin(p.z * 1.9 - t * 0.8) + sin(p.x * 2.1 + t * 0.6),
    sin(p.x * 1.6 + t * 0.9) + sin(p.y * 2.5 - t * 0.5));
}
float gec(float m, float gecikme, float yayilma) {
  return clamp(m * (1.0 + yayilma) - gecikme * yayilma, 0.0, 1.0);
}
float yumusak(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }

// Bir ucun ekrandaki yeri (px) ve perspektif çarpanı.
// bil = (renk geçişi koordinatı, ışık 0–1, öne bakış 0–1, derinlik 0–1)
// ek2 = (yüzeyde gezen dalga 0–1, odak dışı bulanıklık 0–1)
vec3 ucNokta(vec4 h, vec4 nh, vec4 yer, vec4 ayar, vec4 ek, vec4 isk, out vec4 bil, out vec2 ek2) {
  vec3 p = h.xyz;
  float var = step(0.25, dot(nh.xyz, nh.xyz));
  // Yüzeyde ağır ağır gezen dalga: geçtiği yerde noktalar kabarır
  float dal = 0.5 + 0.5 * sin(dot(h.xyz, vec3(2.3, 1.6, 0.9)) * 1.7 - uZaman * 0.9);
  dal = dal * dal * dal;
  dal *= dal * var;
  p += nh.xyz * dal * 0.022;
  p.y -= ek.z * (0.12 + 0.5 * aT.z);
  p += akis(h.xyz * 2.1 + aT.yzw * 6.2831, uZaman * 0.32) * ek.x * (0.35 + aT.y) * nh.w;
  p = dondur(p, ayar.xy);
  vec3 n = dondur(nh.xyz, ayar.xy);
  bil = vec4(
    p.x - p.y,
    mix(0.5, 0.5 + 0.5 * dot(n, ISIK), var),
    mix(1.0, smoothstep(-0.3, 0.25, n.z), var),
    clamp(0.5 + p.z * 0.5, 0.0, 1.0));
  ek2 = vec2(dal, smoothstep(0.02, -0.62, p.z) * isk.z);
  float sz = min(yer.z, yer.w);
  vec3 q = vec3(p.x * yer.z, p.y * yer.w, p.z * sz);
  float k = uKam / (uKam - q.z);
  return vec3(yer.xy + q.xy * k, k);
}

void main() {
  // Hale geçişi: noktaların bir bölümü, büyük ve çok yumuşak lekeler olarak düşük çözünürlüklü bir yüzeye çizilir
  if (uGecis > 0.5 && aT.w > HALE_PAY) {
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    gl_PointSize = 1.0;
    vRenk = vec4(0.0);
    vBoy = vec2(1.0, 0.0);
    return;
  }
  vec4 bA, bB, bC;
  vec2 dA, dB, dC;
  vec3 eA = ucNokta(aA, aNA, uYer[0], uAyar[0], uEk[0], uIsik[0], bA, dA);
  vec3 eB = ucNokta(aB, aNB, uYer[1], uAyar[1], uEk[1], uIsik[1], bB, dB);
  vec3 eC = ucNokta(aC, aNC, uYer[2], uAyar[2], uEk[2], uIsik[2], bC, dC);

  // A → B: zamanlı dönüşüm; noktalar sırayla yola çıkar, bulut hafifçe genişleyip girdap gibi döner
  float t1 = yumusak(gec(uMix.x, aT.x, 0.8));
  float s1 = sin(PI * t1);
  vec2 e1 = mix(eA.xy, eB.xy, t1);
  float o1 = min(uYer[0].z, uYer[0].w);
  vec3 tur1 = akis(vec3(e1 / max(o1, 1.0) * 1.4, aT.y * 5.0) + aT.zwy * 4.0, uZaman * 0.6);
  e1 += tur1.xy * s1 * o1 * 0.09;
  vec2 mer = mix(uYer[0].xy, uYer[1].xy, t1);
  vec2 rr = e1 - mer;
  float ac = s1 * (0.5 + 0.75 * aT.w);
  float ca = cos(ac), sa = sin(ac);
  e1 = mer + vec2(ca * rr.x - sa * rr.y, sa * rr.x + ca * rr.y) * (1.0 + 0.14 * s1);

  // → C: kaydırmaya bağlı dönüşüm; yuvalar arasında kıvrılan bir akıntı
  float t2 = yumusak(gec(uMix.y, fract(aT.x + 0.31), 0.65));
  float s2 = sin(PI * t2);
  vec2 d2 = eC.xy - e1;
  float uzak = length(d2);
  vec2 e = mix(e1, eC.xy, t2);
  vec3 tur2 = akis(vec3(e * 0.0042, aT.w * 5.0) + aT.yzw * 3.0, uZaman * 0.45);
  e += tur2.xy * s2 * clamp(uzak * 0.2, 26.0, 150.0);
  e += vec2(-d2.y, d2.x) * s2 * (0.1 + 0.24 * (aT.y - 0.5));

  // İmleç: noktalar imleçten kaçar, imlecin gittiği yöne doğru sürüklenir
  vec2 dp = e - uImlec.xy;
  float um = length(dp) + 0.001;
  float f = uImlec.z * exp(-(um * um) / (uImlec.w * uImlec.w));
  e += (dp / um) * f * uImlec.w * 0.4 + uImlecHiz * f * 0.9;

  // Kaydırırken noktalar geride kalır, durunca yerine oturur
  e.y += uHiz * (0.2 + 1.1 * aT.z);

  float k = mix(mix(eA.z, eB.z, t1), eC.z, t2);
  vec4 bil = mix(mix(bA, bB, t1), bC, t2);
  vec2 ek2 = mix(mix(dA, dB, t1), dC, t2);
  float g = mix(mix(aA.w, aB.w, t1), aC.w, t2);
  float opak = mix(mix(uAyar[0].z, uAyar[1].z, t1), uAyar[2].z, t2);
  float boy = mix(mix(uAyar[0].w, uAyar[1].w, t1), uAyar[2].w, t2);
  float arka = mix(mix(uEk[0].y, uEk[1].y, t1), uEk[2].y, t2);
  float sac = mix(mix(uEk[0].w, uEk[1].w, t1), uEk[2].w, t2);
  float isik = mix(mix(uIsik[0].x, uIsik[1].x, t1), uIsik[2].x, t2) * uTon.y;
  float yol = max(s1, s2);

  float h = clamp(0.5 + 0.36 * bil.x + (aT.y - 0.5) * 0.18, 0.0, 1.0);
  vec3 renk = h < 0.5 ? mix(uR1, uR2, h * 2.0) : mix(uR2, uR3, (h - 0.5) * 2.0);
  vec4 konum = vec4(e.x / uCoz.x * 2.0 - 1.0, 1.0 - e.y / uCoz.y * 2.0, 0.0, 1.0);

  if (uGecis > 0.5) {
    float hale = mix(mix(uIsik[0].y, uIsik[1].y, t1), uIsik[2].y, t2);
    float olcu = mix(mix(min(uYer[0].z, uYer[0].w), min(uYer[1].z, uYer[1].w), t1), min(uYer[2].z, uYer[2].w), t2);
    float cap = clamp(olcu * 0.17, 20.0, 62.0) * (0.75 + 0.5 * aT.z) * k * uDpr;
    float alfaH = 0.075 * hale * opak * smoothstep(0.0, 0.3, g) * mix(1.0 - arka * 0.6, 1.0, bil.z) * (1.0 - 0.35 * yol);
    gl_PointSize = max(cap, 2.0);
    vBoy = vec2(max(cap, 2.0), 1.0);
    vRenk = vec4(renk, alfaH);
    gl_Position = alfaH < 0.003 ? vec4(2.0, 2.0, 0.0, 1.0) : konum;
    return;
  }

  // Baskı tramı gibi: gölgede kalan noktalar iri ve koyu, ışık alanlar ince ve açık
  float l = (bil.y - 0.5) * 2.0;
  float bul = ek2.y * (1.0 - 0.5 * yol);
  float boyut = uNokta * boy * g * mix(1.0, 0.5 + 1.4 * aT.z * aT.z, sac) * (1.0 - 0.36 * l * isik) * (1.0 + 0.55 * ek2.x * isik) * k * uDpr;
  float genis = 1.0 + 2.1 * bul;
  boyut *= genis;
  gl_PointSize = max(boyut, 1.0);
  vBoy = vec2(max(boyut, 1.0), bul);

  renk = mix(renk, uVurgu, step(0.975, aT.w));
  renk = l > 0.0 ? mix(renk, uZemin, l * 0.1 * isik) : renk * (1.0 + l * 0.14 * isik);
  renk = mix(uZemin, renk, mix(1.0 - uTon.x, 1.0, smoothstep(0.05, 0.5, bil.w)));

  float alfa = opak * (0.7 + 0.3 * aT.y) * mix(1.0 - arka, 1.0, bil.z);
  alfa *= clamp(boyut, 0.0, 1.0) * smoothstep(0.0, 0.08, g);
  alfa *= (1.0 - 0.3 * yol) / (genis * sqrt(genis));
  vRenk = vec4(renk, alfa);
  gl_Position = alfa < 0.004 ? vec4(2.0, 2.0, 0.0, 1.0) : konum;
}`;

const PARCA = `
precision mediump float;
varying vec4 vRenk;
varying vec2 vBoy;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float keskin = clamp((1.0 - r) * vBoy.x * 0.5, 0.0, 1.0);
  float yum = max(0.0, 1.0 - r * r);
  yum *= yum;
  float a = mix(keskin, yum, vBoy.y) * vRenk.a;
  gl_FragColor = vec4(vRenk.rgb * a, a);
}`;

// Hale yüzeyini ekrana yayan ikinci program (tek üçgen)
const HALE_KOSE = `
attribute vec2 aKose;
varying vec2 vUv;
void main() {
  vUv = aKose * 0.5 + 0.5;
  gl_Position = vec4(aKose, 0.0, 1.0);
}`;
const HALE_PARCA = `
precision mediump float;
uniform sampler2D uDoku;
uniform vec2 uTexel;
uniform float uGuc;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uDoku, vUv) * 0.36;
  c += texture2D(uDoku, vUv + uTexel * vec2(1.1, 0.5)) * 0.16;
  c += texture2D(uDoku, vUv + uTexel * vec2(-0.5, 1.1)) * 0.16;
  c += texture2D(uDoku, vUv + uTexel * vec2(-1.1, -0.5)) * 0.16;
  c += texture2D(uDoku, vUv + uTexel * vec2(0.5, -1.1)) * 0.16;
  gl_FragColor = c * uGuc;
}`;

/** Hale yüzeyinin ekrana (CSS pikseli) oranı */
const HALE_OLCEK = 0.25;

export type Motor = {
  adet: number;
  bicimVar(ad: string): boolean;
  bicimYukle(ad: string, veri: Bicim): void;
  palet(p: Palet): void;
  boyutla(en: number, boy: number, dpr: number): void;
  ciz(c: Cerceve): void;
  temizle(): void;
  yoket(): void;
  kayip: boolean;
};

export function motorKur(tuval: HTMLCanvasElement, adet: number, kamera: number, nokta: number): Motor | null {
  const secenek: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false };
  const gl = (tuval.getContext('webgl2', secenek) || tuval.getContext('webgl', secenek)) as WebGLRenderingContext | null;
  if (!gl) return null;

  const veriler = new Map<string, Bicim>();
  const tamponlar = new Map<string, WebGLBuffer>();
  let program: WebGLProgram | null = null;
  let tohumTampon: WebGLBuffer | null = null;
  let konum: Record<string, WebGLUniformLocation | null> = {};
  let bagli: [string, string, string] = ['', '', ''];
  let sonPalet: Palet | null = null;
  let en = 1, boy = 1, dpr = 1;
  const yer = new Float32Array(12), ayar = new Float32Array(12), ek = new Float32Array(12), isik = new Float32Array(12);
  // Hale: düşük çözünürlüklü yüzey + onu ekrana yayan program
  let haleProgram: WebGLProgram | null = null;
  let haleKonum: Record<string, WebGLUniformLocation | null> = {};
  let haleTampon: WebGLBuffer | null = null;
  let haleDoku: WebGLTexture | null = null;
  let haleCerceve: WebGLFramebuffer | null = null;
  let haleEn = 0, haleBoy = 0;
  let haleVar = false;

  // Parçacık tohumları: (gecikme, rastgele, boyut/derinlik, rastgele)
  const tohum = new Float32Array(adet * 4);
  {
    let a = 20130519;
    const r = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < adet; i++) {
      // Gecikme: yarısı rastgele, yarısı açı dilimine bağlı → dönüşüm saat yönünde süpürür gibi başlar
      tohum[i * 4] = (0.5 * r() + 0.5 * (i / adet)) % 1;
      tohum[i * 4 + 1] = r();
      tohum[i * 4 + 2] = r();
      tohum[i * 4 + 3] = r();
    }
  }

  function derle(tur: number, kaynak: string) {
    const g = gl!.createShader(tur);
    if (!g) return null;
    gl!.shaderSource(g, kaynak);
    gl!.compileShader(g);
    if (!gl!.getShaderParameter(g, gl!.COMPILE_STATUS)) {
      console.warn('[akış] gölgelendirici derlenemedi:', gl!.getShaderInfoLog(g));
      gl!.deleteShader(g);
      return null;
    }
    return g;
  }
  function bagla(koseKaynak: string, parcaKaynak: string, nitelikler: [number, string][]) {
    const k = derle(gl!.VERTEX_SHADER, koseKaynak), p = derle(gl!.FRAGMENT_SHADER, parcaKaynak);
    if (!k || !p) return null;
    const pr = gl!.createProgram();
    if (!pr) return null;
    gl!.attachShader(pr, k);
    gl!.attachShader(pr, p);
    nitelikler.forEach(([i, ad]) => gl!.bindAttribLocation(pr, i, ad));
    gl!.linkProgram(pr);
    if (!gl!.getProgramParameter(pr, gl!.LINK_STATUS)) {
      console.warn('[akış] program bağlanamadı:', gl!.getProgramInfoLog(pr));
      return null;
    }
    return pr;
  }

  /** Hale yüzeyini (yeniden) kurar; kurulamazsa hale çizilmez, noktalar yine çizilir */
  function haleYuzeyi() {
    haleVar = false;
    if (!haleProgram) return;
    const w = Math.max(8, Math.ceil(en * HALE_OLCEK)), h = Math.max(8, Math.ceil(boy * HALE_OLCEK));
    if (!haleDoku) haleDoku = gl!.createTexture();
    if (!haleCerceve) haleCerceve = gl!.createFramebuffer();
    if (!haleDoku || !haleCerceve) return;
    gl!.bindTexture(gl!.TEXTURE_2D, haleDoku);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, w, h, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, haleCerceve);
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, haleDoku, 0);
    haleVar = gl!.checkFramebufferStatus(gl!.FRAMEBUFFER) === gl!.FRAMEBUFFER_COMPLETE;
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    haleEn = w; haleBoy = h;
  }

  function kur() {
    const pr = bagla(KOSE, PARCA, ['aA', 'aNA', 'aB', 'aNB', 'aC', 'aNC', 'aT'].map((ad, i) => [i, ad] as [number, string]));
    if (!pr) return false;
    program = pr;
    gl!.useProgram(pr);
    konum = {};
    for (const ad of ['uYer', 'uAyar', 'uEk', 'uIsik', 'uMix', 'uCoz', 'uDpr', 'uZaman', 'uNokta', 'uKam', 'uHiz', 'uGecis', 'uImlec', 'uImlecHiz', 'uR1', 'uR2', 'uR3', 'uVurgu', 'uZemin', 'uTon']) {
      konum[ad] = gl!.getUniformLocation(pr, ad);
    }
    tohumTampon = gl!.createBuffer();
    gl!.bindBuffer(gl!.ARRAY_BUFFER, tohumTampon);
    gl!.bufferData(gl!.ARRAY_BUFFER, tohum, gl!.STATIC_DRAW);
    gl!.enableVertexAttribArray(6);
    gl!.vertexAttribPointer(6, 4, gl!.FLOAT, false, 0, 0);
    for (let i = 0; i < 6; i++) gl!.enableVertexAttribArray(i);
    gl!.disable(gl!.DEPTH_TEST);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    gl!.clearColor(0, 0, 0, 0);
    tamponlar.clear();
    bagli = ['', '', ''];
    veriler.forEach((v, ad) => yukle(ad, v));
    if (sonPalet) paletYaz(sonPalet);

    // Hale programı (isteğe bağlı: kurulamazsa yalnızca noktalar çizilir)
    haleDoku = null; haleCerceve = null; haleVar = false;
    haleProgram = bagla(HALE_KOSE, HALE_PARCA, [[7, 'aKose']]);
    if (haleProgram) {
      haleKonum = {};
      for (const ad of ['uDoku', 'uTexel', 'uGuc']) haleKonum[ad] = gl!.getUniformLocation(haleProgram, ad);
      haleTampon = gl!.createBuffer();
      gl!.bindBuffer(gl!.ARRAY_BUFFER, haleTampon);
      gl!.bufferData(gl!.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl!.STATIC_DRAW);
      haleYuzeyi();
    }
    gl!.useProgram(pr);
    return true;
  }

  function yukle(ad: string, v: Bicim) {
    let t = tamponlar.get(ad);
    if (!t) {
      const yeni = gl!.createBuffer();
      if (!yeni) return;
      t = yeni;
      tamponlar.set(ad, t);
    }
    gl!.bindBuffer(gl!.ARRAY_BUFFER, t);
    gl!.bufferData(gl!.ARRAY_BUFFER, v, gl!.STATIC_DRAW);
    bagli = ['', '', ''];
  }

  function paletYaz(p: Palet) {
    gl!.useProgram(program);
    gl!.uniform3fv(konum.uR1, p.r1);
    gl!.uniform3fv(konum.uR2, p.r2);
    gl!.uniform3fv(konum.uR3, p.r3);
    gl!.uniform3fv(konum.uVurgu, p.vurgu);
    gl!.uniform3fv(konum.uZemin, p.zemin);
    gl!.uniform2f(konum.uTon, p.soluk, p.isik);
  }

  if (!kur()) return null;

  const motor: Motor = {
    adet,
    kayip: false,
    bicimVar: (ad) => veriler.has(ad),
    bicimYukle(ad, v) {
      veriler.set(ad, v);
      if (!motor.kayip) yukle(ad, v);
    },
    palet(p) {
      sonPalet = p;
      if (!motor.kayip) paletYaz(p);
    },
    boyutla(w, h, d) {
      const degisti = Math.max(1, w) !== en || Math.max(1, h) !== boy;
      en = Math.max(1, w); boy = Math.max(1, h); dpr = d;
      const pw = Math.round(en * dpr), ph = Math.round(boy * dpr);
      if (tuval.width !== pw || tuval.height !== ph) { tuval.width = pw; tuval.height = ph; }
      if (motor.kayip) return;
      if (degisti || !haleEn) haleYuzeyi();
      gl.viewport(0, 0, pw, ph);
    },
    ciz(c) {
      if (motor.kayip || !program) return;
      const uclar = [c.a, c.b, c.c];
      let haleGucu = 0;
      for (let i = 0; i < 3; i++) {
        const u = uclar[i];
        if (bagli[i] !== u.sekil) {
          const t = tamponlar.get(u.sekil);
          if (!t) return;
          gl.bindBuffer(gl.ARRAY_BUFFER, t);
          gl.vertexAttribPointer(i * 2, 4, gl.FLOAT, false, ADIM * 4, 0);
          gl.vertexAttribPointer(i * 2 + 1, 4, gl.FLOAT, false, ADIM * 4, 16);
          bagli[i] = u.sekil;
        }
        yer.set(u.yer, i * 4);
        ayar[i * 4] = u.don[0]; ayar[i * 4 + 1] = u.don[1]; ayar[i * 4 + 2] = u.opak; ayar[i * 4 + 3] = u.boy;
        ek[i * 4] = u.akis; ek[i * 4 + 1] = u.arka; ek[i * 4 + 2] = u.kay; ek[i * 4 + 3] = u.sac;
        isik[i * 4] = u.isik; isik[i * 4 + 1] = u.hale; isik[i * 4 + 2] = u.odak;
        haleGucu = Math.max(haleGucu, u.hale * u.opak);
      }
      gl.uniform4fv(konum.uYer, yer);
      gl.uniform4fv(konum.uAyar, ayar);
      gl.uniform4fv(konum.uEk, ek);
      gl.uniform4fv(konum.uIsik, isik);
      gl.uniform2f(konum.uMix, c.mixAB, c.mixC);
      gl.uniform2f(konum.uCoz, en, boy);
      gl.uniform1f(konum.uZaman, c.zaman);
      gl.uniform1f(konum.uNokta, nokta);
      gl.uniform1f(konum.uKam, kamera);
      gl.uniform1f(konum.uHiz, c.hiz);
      gl.uniform4f(konum.uImlec, c.imlec[0], c.imlec[1], c.imlec[2], c.imlec[3]);
      gl.uniform2f(konum.uImlecHiz, c.imlecHiz[0], c.imlecHiz[1]);

      const sis = sonPalet?.sis ?? 0;
      const haleCiz = haleVar && sis > 0 && haleGucu > 0.01;
      if (haleCiz) {
        // 1) Hale: düşük çözünürlüklü yüzeye iri, yumuşak lekeler
        gl.bindFramebuffer(gl.FRAMEBUFFER, haleCerceve);
        gl.viewport(0, 0, haleEn, haleBoy);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(konum.uGecis, 1);
        gl.uniform1f(konum.uDpr, HALE_OLCEK);
        gl.drawArrays(gl.POINTS, 0, adet);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, tuval.width, tuval.height);
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (haleCiz) {
        // 2) Haleyi ekrana yay
        gl.useProgram(haleProgram);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, haleDoku);
        gl.uniform1i(haleKonum.uDoku, 0);
        gl.uniform2f(haleKonum.uTexel, 1 / haleEn, 1 / haleBoy);
        gl.uniform1f(haleKonum.uGuc, sis);
        gl.bindBuffer(gl.ARRAY_BUFFER, haleTampon);
        gl.enableVertexAttribArray(7);
        gl.vertexAttribPointer(7, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disableVertexAttribArray(7);
        gl.useProgram(program);
      }
      // 3) Noktalar
      gl.uniform1f(konum.uGecis, 0);
      gl.uniform1f(konum.uDpr, dpr);
      gl.drawArrays(gl.POINTS, 0, adet);
    },
    temizle() {
      if (!motor.kayip) gl.clear(gl.COLOR_BUFFER_BIT);
    },
    yoket() {
      tuval.removeEventListener('webglcontextlost', kayboldu);
      tuval.removeEventListener('webglcontextrestored', geriGeldi);
      tamponlar.forEach((t) => gl.deleteBuffer(t));
      if (tohumTampon) gl.deleteBuffer(tohumTampon);
      if (haleTampon) gl.deleteBuffer(haleTampon);
      if (haleDoku) gl.deleteTexture(haleDoku);
      if (haleCerceve) gl.deleteFramebuffer(haleCerceve);
      if (haleProgram) gl.deleteProgram(haleProgram);
      if (program) gl.deleteProgram(program);
      veriler.clear();
    },
  };

  const kayboldu = (e: Event) => { e.preventDefault(); motor.kayip = true; };
  const geriGeldi = () => {
    motor.kayip = !kur();
    if (!motor.kayip) gl.viewport(0, 0, tuval.width, tuval.height);
  };
  tuval.addEventListener('webglcontextlost', kayboldu);
  tuval.addEventListener('webglcontextrestored', geriGeldi);
  return motor;
}
