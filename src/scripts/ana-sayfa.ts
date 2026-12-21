// Ana sayfa (v3): açılış, parçacıklı giriş ve kaydırmayla kurgulanan bölümler.
// Kural: sayfanın son görünümü CSS'tedir. Hareket kapalıysa (kullanıcı ayarı ya da işletim sistemi
// tercihi) GSAP hiçbir şey yapmaz; açıksa yalnızca bu son görünüme doğru canlandırır ve kapatıldığı
// anda her şeyi geri alır (gsap.matchMedia / gsap.context → revert).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Flip } from 'gsap/Flip';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { firsatlariTazele } from '../lib/firsat-tarayici';
import { parcacikKur, type Parcaciklar } from './parcacik';
import { kaydirici, kaydiriciDinle } from './sahne';

gsap.registerPlugin(ScrollTrigger, SplitText, Flip, ScrambleTextPlugin);
ScrollTrigger.config({ ignoreMobileResize: true });

const html = document.documentElement;
const hareketVar = () => !html.classList.contains('hareketsiz');
const kontrastVar = () => html.dataset.kontrast === 'yuksek';
const incePointer = matchMedia('(hover: hover) and (pointer: fine)');
const tek = <T extends Element = HTMLElement>(s: string, k: ParentNode = document) => k.querySelector<T>(s);
const hepsi = <T extends Element = HTMLElement>(s: string, k: ParentNode = document) => [...k.querySelectorAll<T>(s)];
const bekle = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const aninda = 'instant' as ScrollBehavior;
type Temizlik = (() => void)[];
const DONUSUM = ['opacity', 'transform', 'translate', 'rotate', 'scale'];
/** Sabitlenen bir bölüm geri alınırken ScrollTrigger zaman çizelgesini başa sarıp satır içi değer bırakabiliyor: bunları siler */
const stilSil = (els: (Element | null | undefined)[], ozellikler = DONUSUM) =>
  els.forEach((e) => { if (e instanceof HTMLElement || e instanceof SVGElement) ozellikler.forEach((o) => e.style.removeProperty(o)); });

// Yumuşak kaydırma açıkken ScrollTrigger her karede onunla eşitlenir
let lenisBirak: (() => void) | null = null;
kaydiriciDinle((l) => {
  lenisBirak?.();
  lenisBirak = l ? l.on('scroll', () => ScrollTrigger.update()) : null;
});
document.fonts?.ready.then(() => ScrollTrigger.refresh());

/* =====================================================================
   1) Hareketten bağımsız davranışlar (her zaman çalışır)
   ===================================================================== */

/* ---------- Ortak şeridi: kaydırmayı durdur / sürdür ---------- */
const serit = tek('.serit');
const seritDugme = serit ? tek<HTMLButtonElement>('[data-serit-durdur]', serit) : null;
seritDugme?.addEventListener('click', () => {
  const durdu = serit!.classList.toggle('durdu');
  seritDugme.setAttribute('aria-pressed', String(durdu));
  seritDugme.querySelector('span')!.textContent = durdu ? 'Kaydırmayı sürdür' : 'Kaydırmayı durdur';
});

/* ---------- Kalkış panosu: süzgeç, saat ---------- */
const PANO = 8;
/** Hareket açıkken satırlardaki yazıları "pano gibi" karıştırıp yerine oturtur */
let karistir: ((satirlar: HTMLElement[]) => void) | null = null;
const firsatKutu = tek('[data-firsatlar]');
if (firsatKutu) {
  firsatlariTazele(firsatKutu);
  const liste = tek('.pano-liste', firsatKutu)!;
  const bos = tek('[data-bos]', firsatKutu)!;
  const durumYazi = tek('[data-firsat-durum]', firsatKutu);
  const erisimBtn = tek<HTMLButtonElement>('[data-erisim-filtre]', firsatKutu);
  let secili = '';
  let flip: gsap.core.Timeline | null = null;
  const goster = (tur: string, duyur: boolean) => {
    secili = tur;
    flip?.progress(1).kill();
    const erisim = erisimBtn?.getAttribute('aria-pressed') === 'true';
    const satirlar = hepsi('.pano-satir', liste);
    const once = duyur && hareketVar() ? Flip.getState(satirlar) : null;
    const oncedenGorunen = new Set(satirlar.filter((s) => !s.hidden));
    let n = 0;
    satirlar.forEach((s) => {
      const uygun = (!tur || s.dataset.tur === tur) && (!erisim || s.hasAttribute('data-erisilebilir'));
      s.hidden = !(uygun && n < PANO);
      if (uygun) n++;
    });
    bos.hidden = n > 0;
    if (duyur && durumYazi) {
      durumYazi.textContent = n === 0 ? 'Bu seçimde açık fırsat yok.' : n > PANO ? `${n} fırsattan ilk ${PANO}’i gösteriliyor.` : `${n} fırsat gösteriliyor.`;
    }
    if (!once) return;
    liste.classList.add('flipte');
    flip = Flip.from(once, {
      duration: 0.55,
      ease: 'power3.inOut',
      absoluteOnLeave: true,
      onEnter: (el) => gsap.fromTo(el, { opacity: 0, x: -28 }, { opacity: 1, x: 0, duration: 0.45, stagger: 0.04, ease: 'power3.out' }),
      onLeave: (el) => gsap.to(el, { opacity: 0, x: 28, duration: 0.25, ease: 'power2.in' }),
      onComplete: () => {
        liste.classList.remove('flipte');
        gsap.set(satirlar, { clearProps: 'transform,opacity' });
      },
    });
    karistir?.(satirlar.filter((s) => !s.hidden && !oncedenGorunen.has(s)));
  };
  hepsi<HTMLButtonElement>('[data-filtre]', firsatKutu).forEach((b) => b.addEventListener('click', () => {
    hepsi('[data-filtre]', firsatKutu).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    goster(b.dataset.filtre || '', true);
  }));
  erisimBtn?.addEventListener('click', () => {
    erisimBtn.setAttribute('aria-pressed', String(erisimBtn.getAttribute('aria-pressed') !== 'true'));
    goster(secili, true);
  });
  goster('', false);
}
const saat = tek('[data-saat]');
if (saat) {
  const bicim = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
  const yaz = () => { saat.textContent = bicim.format(new Date()); };
  yaz();
  setInterval(yaz, 10_000);
}

/* ---------- Erişilebilirlik laboratuvarı: önce önizlemede dene, sonra tüm siteye uygula ---------- */
const denetci = tek<HTMLFormElement>('[data-denetci]');
const onizleme = tek('[data-onizleme]');
if (denetci && onizleme) {
  const aralik = tek<HTMLInputElement>('[data-lab-yazi]', denetci)!;
  const cikti = tek('[data-lab-cikti]', denetci)!;
  const anahtarlar = hepsi<HTMLInputElement>('[data-lab]', denetci);
  const labDurum = tek('[data-lab-durum]', denetci)!;
  const dinleBtn = tek<HTMLButtonElement>('[data-lab-dinle]', denetci)!;
  const yuzde = [100, 112, 125, 140, 160];
  const adlar = ['normal', 'biraz büyük', 'büyük', 'çok büyük', 'en büyük'];
  const sinif: Record<string, string> = { kontrast: 'kontrast', 'baglanti-vurgula': 'vurgula', 'genis-aralik': 'aralik', hareketsiz: 'hareketsiz' };

  const yansit = () => {
    const n = Number(aralik.value);
    onizleme.dataset.yazi = String(n);
    cikti.textContent = `%${yuzde[n]}`;
    aralik.setAttribute('aria-valuetext', `${adlar[n]}, yüzde ${yuzde[n]}`);
    anahtarlar.forEach((a) => onizleme.classList.toggle(sinif[a.dataset.lab!], a.checked));
  };
  const sitedenAl = () => {
    aralik.value = html.dataset.yazi || '0';
    anahtarlar.forEach((a) => {
      const k = a.dataset.lab!;
      a.checked = k === 'kontrast' ? html.dataset.kontrast === 'yuksek' : html.classList.contains(k);
    });
    yansit();
  };
  const degisti = () => { yansit(); labDurum.textContent = ''; };

  sitedenAl();
  aralik.addEventListener('input', degisti);
  anahtarlar.forEach((a) => a.addEventListener('change', degisti));
  document.addEventListener('kged:ayar', sitedenAl);

  tek('[data-lab-uygula]', denetci)!.addEventListener('click', () => {
    const d: Record<string, number | boolean> = { yazi: Number(aralik.value) };
    anahtarlar.forEach((a) => (d[a.dataset.lab!] = a.checked));
    document.dispatchEvent(new CustomEvent('kged:uygula', { detail: d }));
    labDurum.textContent = 'Ayarlarınız tüm sitede uygulandı. Dilediğiniz zaman Erişilebilirlik panelinden değiştirebilirsiniz.';
  });

  dinleBtn.addEventListener('click', () => {
    const s = 'speechSynthesis' in window ? window.speechSynthesis : null;
    if (!s) { labDurum.textContent = 'Tarayıcınız sesli okumayı desteklemiyor.'; return; }
    const bitir = () => onizleme.classList.remove('okunuyor-lab');
    if (onizleme.classList.contains('okunuyor-lab')) { s.cancel(); bitir(); return; }
    s.cancel();
    const metin = [tek('.onizleme-baslik', onizleme)?.textContent, tek('.onizleme-metin', onizleme)?.textContent].filter(Boolean).join(' ');
    const u = new SpeechSynthesisUtterance(metin);
    u.lang = 'tr-TR';
    const ses = s.getVoices().find((v) => v.lang.toLowerCase().startsWith('tr'));
    if (ses) u.voice = ses;
    u.onend = bitir;
    u.onerror = bitir;
    onizleme.classList.add('okunuyor-lab');
    s.speak(u);
  });
}

/* ---------- Haber kartları: düğmelerle ve fareyle sürükleyerek kaydırma ---------- */
const kaydirak = tek('[data-kaydirak]');
if (kaydirak) {
  const dugmeler = hepsi<HTMLButtonElement>('[data-kaydir]');
  const kartGenisligi = () => (tek('li', kaydirak)?.getBoundingClientRect().width ?? 300) + 20;
  const durum = () => {
    const bas = kaydirak.scrollLeft <= 4;
    const son = kaydirak.scrollLeft + kaydirak.clientWidth >= kaydirak.scrollWidth - 4;
    dugmeler.forEach((b) => b.setAttribute('aria-disabled', String(Number(b.dataset.kaydir) < 0 ? bas : son)));
  };
  dugmeler.forEach((b) => b.addEventListener('click', () => {
    if (b.getAttribute('aria-disabled') === 'true') return;
    const adet = Math.max(1, Math.floor(kaydirak.clientWidth / kartGenisligi()) - 1);
    kaydirak.scrollBy({ left: Number(b.dataset.kaydir) * adet * kartGenisligi(), behavior: hareketVar() ? 'smooth' : aninda });
  }));
  kaydirak.addEventListener('scroll', durum, { passive: true });
  addEventListener('resize', durum);
  durum();

  let surukle = false, tasindi = false, basX = 0, basSol = 0;
  kaydirak.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    surukle = true; tasindi = false; basX = e.clientX; basSol = kaydirak.scrollLeft;
  });
  addEventListener('pointermove', (e) => {
    if (!surukle) return;
    const dx = e.clientX - basX;
    if (!tasindi && Math.abs(dx) > 6) { tasindi = true; kaydirak.classList.add('surukleniyor'); }
    if (tasindi) kaydirak.scrollLeft = basSol - dx;
  });
  addEventListener('pointerup', () => {
    if (!surukle) return;
    surukle = false;
    kaydirak.classList.remove('surukleniyor');
  });
  // Sürükleme bitince bırakılan karttaki bağlantı açılmasın
  kaydirak.addEventListener('click', (e) => { if (tasindi) { e.preventDefault(); e.stopPropagation(); tasindi = false; } }, true);
}

/* ---------- Giriş: noktalar biçimden biçime akar, başlıktaki kelime birlikte değişir ---------- */
const hero = tek('[data-hero]');
const tuval = tek<HTMLCanvasElement>('[data-parcacik]');
type Sekil = { ad: string; kelime: string; aciklama: string };
const sekiller: Sekil[] = (() => { try { return JSON.parse(hero?.dataset.sekiller || '[]'); } catch { return []; } })();
const kelimeEl = tek('[data-kelime]');
const noEl = tek('[data-sekil-no]');
const adEl = tek('[data-sekil-ad]');
const seritler = hepsi('.hero-seritler i');
const durdurBtn = tek<HTMLButtonElement>('[data-parcacik-durdur]');
const durdurYazi = tek('[data-durdur-yazi]');
let parca: Parcaciklar | null = null;
let aktifSekil = 0;
let kelimeTl: gsap.core.Timeline | null = null;

const seritleriYaz = (i: number, oran: number) =>
  seritler.forEach((s, j) => { s.style.transform = `scaleX(${j < i ? 1 : j === i ? oran : 0})`; });

function sekilGoster(i: number) {
  const s = sekiller[i];
  if (!s) return;
  seritleriYaz(i, 0);
  if (i === aktifSekil) return;
  aktifSekil = i;
  if (noEl) noEl.textContent = String(i + 1).padStart(2, '0');
  if (!kelimeEl || !adEl) return;
  kelimeTl?.progress(1).kill();
  if (!hareketVar()) { kelimeEl.textContent = s.kelime; adEl.textContent = s.aciklama; return; }
  const ic = kelimeEl.parentElement!;
  kelimeTl = gsap.timeline()
    .to(ic, { yPercent: -112, duration: 0.42, ease: 'power3.in' })
    .to(adEl, { opacity: 0, y: -6, duration: 0.25, ease: 'power2.in' }, 0)
    .add(() => { kelimeEl.textContent = s.kelime; adEl.textContent = s.aciklama; })
    .fromTo(ic, { yPercent: 112 }, { yPercent: 0, duration: 0.95, ease: 'expo.out' })
    .fromTo(adEl, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' }, '<0.1');
}

function parcacikHazir() {
  if (!parca && tuval && sekiller.length) {
    parca = parcacikKur(tuval, {
      sira: sekiller.map((s) => s.ad),
      onSekil: (i) => sekilGoster(i),
      onKare: (i, oran) => { const s = seritler[i]; if (s) s.style.transform = `scaleX(${oran})`; },
    });
  }
  return parca;
}
function durdurDurumu(durdu: boolean) {
  durdurBtn?.classList.toggle('durdu', durdu);
  if (durdurYazi) durdurYazi.textContent = durdu ? 'Animasyonu sürdür' : 'Animasyonu durdur';
}
function parcacikOynat() {
  const p = parcacikHazir();
  if (!p) return;
  durdurDurumu(false);
  p.baslat(true);
}
function parcacikSabit() {
  kelimeTl?.progress(1);
  const p = parcacikHazir();
  if (!p) return;
  durdurDurumu(false);
  p.sabit(aktifSekil);
  seritleriYaz(aktifSekil, 1);
}
durdurBtn?.addEventListener('click', () => {
  if (!parca || !hareketVar()) return;
  if (parca.durdu) { parca.devam(); durdurDurumu(false); }
  else { parca.durdur(); durdurDurumu(true); }
});

/* =====================================================================
   2) Hareket açıkken: açılış, giriş ve kaydırma kurgusu
   ===================================================================== */

/* ---------- Açılış (yalnızca oturumun ilk ziyaretinde; tuşa ya da tıklamaya basınca geçilir) ---------- */
let acilisTl: gsap.core.Timeline | null = null;
function acilisOynat(): Promise<void> {
  const el = tek('[data-acilis]');
  if (!el || !html.classList.contains('acilista')) return Promise.resolve();
  // Betik geç geldiyse CSS yedeği zaten kaldırıyordur
  if (performance.now() > 3500) { html.classList.remove('acilista'); return Promise.resolve(); }
  el.style.animation = 'none';
  const lenis = kaydirici();
  lenis?.stop();
  return new Promise((devam) => {
    let birakildi = false;
    const birak = () => { if (!birakildi) { birakildi = true; devam(); } };
    const sayac = tek('[data-acilis-sayac]', el);
    const deger = { n: 0 };
    const atla = () => acilisTl?.progress(1, false);
    const tus = (e: KeyboardEvent) => { if (!['Tab', 'Shift', 'Alt', 'Control', 'Meta'].includes(e.key)) atla(); };
    acilisTl = gsap.timeline({
      defaults: { ease: 'expo.out' },
      onComplete: () => {
        removeEventListener('keydown', tus);
        el.removeEventListener('pointerdown', atla);
        html.classList.remove('acilista');
        gsap.set(el, { clearProps: 'all' });
        kaydirici()?.start();
        acilisTl = null;
        birak();
      },
    });
    acilisTl
      .from(hepsi('.b-hucre i', el), { scale: 0, duration: 0.7, ease: 'back.out(3)', stagger: { each: 0.018, from: 'random' } }, 0)
      .from(hepsi('.b-yazi', el), { yPercent: 110, opacity: 0, duration: 0.8, stagger: 0.07 }, 0.35)
      .from(hepsi('.acilis-ad span, .acilis-slogan span', el), { yPercent: 110, duration: 1.1, stagger: 0.1 }, 0.5)
      .to(deger, { n: 100, duration: 1.8, ease: 'power2.inOut', onUpdate: () => { if (sayac) sayac.textContent = String(Math.round(deger.n)); } }, 0)
      .addLabel('cik', 2.05)
      .to(hepsi('.acilis-orta, .acilis-alt', el), { yPercent: -25, opacity: 0, duration: 0.6, ease: 'power3.in' }, 'cik')
      .to(el, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1, ease: 'expo.inOut' }, 'cik+=0.15')
      .add(birak, 'cik+=0.45');
    addEventListener('keydown', tus);
    el.addEventListener('pointerdown', atla);
  });
}

/* ---------- Giriş ekranı ---------- */
let girisCtx: gsap.Context | null = null;
function heroGiris() {
  if (!hero) return;
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.from(hepsi('.hb-ic', hero), { yPercent: 115, duration: 1.4, stagger: 0.11 }, 0)
    .from(hepsi('.hero-cip', hero), { y: 18, opacity: 0, duration: 1 }, 0.15)
    .from(hepsi('.hero-tuval', hero), { opacity: 0, duration: 1.4, ease: 'power2.out' }, 0.1)
    .from(hepsi('.hero-giris', hero), { y: 26, opacity: 0, duration: 1.2 }, 0.5)
    .from(hepsi('.hero-btn > *', hero), { y: 26, opacity: 0, duration: 1.1, stagger: 0.08 }, 0.6)
    .from(hepsi('.hero-kontrol', hero), { y: 16, opacity: 0, duration: 1 }, 1)
    .from(hepsi('.hero-asagi', hero), { opacity: 0, duration: 1 }, 1.3);
  // Satır içi başlangıç değerleri yazıldıktan sonra CSS'teki gizleme kalkar
  hero.classList.add('hazir');
}

/* ---------- Bölümler ---------- */
function heroKaydirma() {
  if (!hero) return;
  const st = () => ({ trigger: hero, start: 'top top', end: 'bottom top', scrub: true });
  gsap.to(hepsi('.hero-metin', hero), { yPercent: -14, ease: 'none', scrollTrigger: st() });
  gsap.to(hepsi('.hero-sahne', hero), { yPercent: 10, scale: 0.9, opacity: 0.35, ease: 'none', scrollTrigger: st() });
}

function bantKur() {
  const bant = tek('.bant');
  if (!bant) return;
  hepsi('.bant-ray', bant).forEach((ray) => {
    const sola = (Number(ray.dataset.bant) || -1) < 0;
    gsap.fromTo(ray.children, { xPercent: sola ? 0 : -45 }, {
      xPercent: sola ? -45 : 0, ease: 'none',
      scrollTrigger: { trigger: bant, start: 'top bottom', end: 'bottom top', scrub: 0.5 },
    });
  });
}

function manifestoKur() {
  const p = tek('[data-manifesto]');
  if (!p) return;
  // Yüksek kontrastta soluk sözcükler okunmayı zorlaştırır: yalnızca resimler canlanır
  if (!kontrastVar()) {
    const bol = SplitText.create(p, { type: 'words', wordsClass: 'mk', tag: 'span', aria: 'none' });
    gsap.fromTo(bol.words, { opacity: 0.14 }, {
      opacity: 1, ease: 'none', stagger: 0.1,
      scrollTrigger: { trigger: p, start: 'top 80%', end: 'bottom 45%', scrub: true },
    });
  }
  const em = tek('em', p);
  if (em) gsap.fromTo(em, { '--vurgu': '0%' }, { '--vurgu': '100%', ease: 'none', scrollTrigger: { trigger: em, start: 'top 72%', end: 'top 45%', scrub: true } });
  gsap.from(hepsi('.hap', p), {
    scale: 0, rotate: -12, ease: 'back.out(2)', stagger: 0.15,
    scrollTrigger: { trigger: p, start: 'top 82%', end: 'center 50%', scrub: true },
  });
}

/** Bölüm başlıkları: satırlar maskenin altından yükselir */
function basliklarKur() {
  hepsi('[data-satir]').forEach((h) => {
    SplitText.create(h, {
      type: 'lines',
      mask: 'lines',
      linesClass: 'satir',
      aria: 'auto',
      autoSplit: true,
      onSplit: (s) => gsap.from(s.lines, {
        yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.1,
        scrollTrigger: { trigger: h, start: 'top 88%', once: true },
      }),
    });
  });
}

/* ---------- Engelleri kaldırıyoruz: dört sahne ---------- */
const MERDIVEN = '200,380 200,350 245,350 245,320 290,320 290,290 335,290 335,260 480,260 480,380';
const RAMPA = '80,380 140,356 190,336 240,316 265,306 290,296 315,286 380,260 480,260 480,380';

function rampaTl(s: HTMLElement) {
  const kisi = tek('.r-kisi', s);
  const engel = tek('.r-engel', s);
  const tamam = tek('.r-tamam', s);
  gsap.set(engel, { svgOrigin: '270 214' });
  gsap.set(tamam, { svgOrigin: '430 58' });
  return gsap.timeline({ defaults: { ease: 'power2.inOut' } })
    .fromTo(engel, { opacity: 1, scale: 1 }, { opacity: 0, scale: 0.4, duration: 0.2 }, 0.05)
    .fromTo(tek('.r-yuzey', s), { attr: { points: MERDIVEN } }, { attr: { points: RAMPA }, duration: 0.35 }, 0.1)
    .fromTo(hepsi('.r-tirabzan, .r-direk', s), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.3, stagger: 0.05 }, 0.3)
    .fromTo(tek('.r-kapi', s), { attr: { transform: 'translate(402 160) scale(1 1)' } }, { attr: { transform: 'translate(402 160) scale(0.16 1)' }, duration: 0.2 }, 0.42)
    .fromTo(kisi, { attr: { transform: 'translate(10 380) rotate(0)' } }, { attr: { transform: 'translate(80 380) rotate(0)' }, duration: 0.1, ease: 'none' }, 0.5)
    .to(kisi, { attr: { transform: 'translate(92 375.2) rotate(-21.8)' }, duration: 0.04, ease: 'none' })
    .to(kisi, { attr: { transform: 'translate(380 260) rotate(-21.8)' }, duration: 0.3, ease: 'none' })
    .to(kisi, { attr: { transform: 'translate(398 260) rotate(0)' }, duration: 0.05, ease: 'none' })
    .fromTo(tamam, { scale: 0 }, { scale: 1, duration: 0.12, ease: 'back.out(3)' });
}

function yaziTl(s: HTMLElement, temizle: Temizlik) {
  const ornek = tek('.yazi-ornek', s)!;
  const oran = tek('[data-oran]', s)!;
  const rozet = tek('[data-rozet]', s)!;
  const ilk = { oran: oran.textContent, rozet: rozet.textContent };
  const d = { v: 1.6 };
  const yaz = () => {
    oran.textContent = d.v.toFixed(1).replace('.', ',');
    rozet.textContent = d.v >= 7 ? 'AAA' : d.v >= 4.5 ? 'AA' : 'Yetersiz';
    rozet.classList.toggle('kotu', d.v < 4.5);
  };
  yaz();
  temizle.push(() => { oran.textContent = ilk.oran; rozet.textContent = ilk.rozet; rozet.classList.remove('kotu'); });
  return gsap.timeline({ defaults: { ease: 'power2.inOut' } })
    .fromTo(ornek, { color: kontrastVar() ? '#4d4d4d' : '#c9ccd8', scale: 0.8 }, { color: getComputedStyle(ornek).color, scale: 1, duration: 0.55 }, 0.1)
    .fromTo(d, { v: 1.6 }, { v: 18.4, duration: 0.55, onUpdate: yaz }, 0.1)
    .fromTo(tek('.yazi-boyut b', s), { scaleX: 0.3 }, { scaleX: 0.85, duration: 0.55 }, 0.1);
}

function videoTl(s: HTMLElement) {
  return gsap.timeline({ defaults: { ease: 'power2.out' } })
    .fromTo(tek('.video-ilerleme b', s), { scaleX: 0.04 }, { scaleX: 0.62, duration: 0.9, ease: 'none' }, 0)
    .fromTo(tek('.video-cc', s), { backgroundColor: 'rgba(255,255,255,0)', color: '#ffffff', boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.8)' },
      { backgroundColor: 'rgba(255,255,255,1)', color: '#000000', boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0)', duration: 0.12 }, 0.12)
    .fromTo(tek('.video-altyazi', s), { opacity: 0, filter: 'blur(6px)' }, { opacity: 1, filter: 'blur(0px)', duration: 0.25 }, 0.2)
    .fromTo(tek('.video-tid', s), { opacity: 0, xPercent: 60, scale: 0.85 }, { opacity: 1, xPercent: 0, scale: 1, duration: 0.3, ease: 'back.out(1.6)' }, 0.45);
}

function betimTl(s: HTMLElement) {
  const once = tek('.betim-once', s)!;
  const stil = getComputedStyle(once);
  const bol = SplitText.create(tek('.betim-sonra', s)!, { type: 'words,chars', tag: 'span', aria: 'none' });
  return gsap.timeline()
    .fromTo(tek('.betim-foto img', s), { filter: 'blur(14px) grayscale(1)', scale: 1.12 }, { filter: 'blur(0px) grayscale(0)', scale: 1, duration: 0.55, ease: 'power2.out' }, 0.05)
    .fromTo(once, { color: '#ffffff', textDecorationColor: 'rgba(255,62,138,0)' }, { color: stil.color, textDecorationColor: stil.textDecorationColor, duration: 0.2 }, 0.3)
    .fromTo(bol.chars, { opacity: 0 }, { opacity: 1, duration: 0.02, stagger: 0.5 / Math.max(1, bol.chars.length), ease: 'none' }, 0.45);
}

function engelKur(sabitle: boolean, temizle: Temizlik) {
  const engel = tek('[data-engel]');
  if (!engel) return;
  const adimlar = hepsi('.engel-adim', engel);
  const sahneTl = (a: HTMLElement) => {
    const s = tek('.engel-sahne', a)!;
    switch (a.dataset.adim) {
      case 'rampa': return rampaTl(s);
      case 'yazi': return yaziTl(s, temizle);
      case 'video': return videoTl(s);
      case 'betim': return betimTl(s);
      default: return gsap.timeline();
    }
  };

  if (!sabitle) {
    // Dar ekran: her sahne kendi kaydırma aralığında oynar
    adimlar.forEach((a) => {
      const tl = sahneTl(a).pause();
      ScrollTrigger.create({ trigger: tek('.engel-sahne', a), start: 'top 85%', end: 'bottom 55%', scrub: 0.6, animation: tl });
      gsap.from(tek('.engel-metin', a)!.children, { y: 40, opacity: 0, stagger: 0.08, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: a, start: 'top 82%', once: true } });
    });
    return;
  }

  // Geniş ekran: bölüm sabitlenir, adımlar sırayla değişir; adımlar erişilebilirlik ağacında kalır (yalnızca saydamlık)
  engel.classList.add('pinli');
  const gosterge = hepsi('.engel-gosterge li', engel);
  temizle.push(() => {
    engel.classList.remove('pinli');
    gosterge.forEach((li) => li.classList.remove('aktif'));
    adimlar.forEach((a) => stilSil([a, tek('.engel-sahne', a), ...(tek('.engel-metin', a)?.children ?? [])]));
    stilSil(gosterge.map((li) => tek('b', li)));
  });
  const L = 1.8;
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  adimlar.forEach((a, i) => {
    const metin = tek('.engel-metin', a)!;
    const sahne = tek('.engel-sahne', a)!;
    const t0 = i * L;
    if (i > 0) {
      tl.fromTo(a, { opacity: 0 }, { opacity: 1, duration: 0.01 }, t0 - 0.01)
        .fromTo(metin.children, { y: 60, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.05, duration: 0.3, ease: 'power3.out' }, t0)
        .fromTo(sahne, { y: 80, opacity: 0, scale: 0.94 }, { y: 0, opacity: 1, scale: 1, duration: 0.35, ease: 'power3.out' }, t0);
    }
    tl.add(sahneTl(a), t0 + 0.3);
    if (i < adimlar.length - 1) {
      tl.to(metin.children, { y: -50, opacity: 0, stagger: 0.04, duration: 0.25, ease: 'power2.in' }, t0 + L - 0.3)
        .to(sahne, { y: -60, opacity: 0, scale: 0.96, duration: 0.3, ease: 'power2.in' }, t0 + L - 0.3)
        .set(a, { opacity: 0 }, t0 + L);
    }
    const b = gosterge[i] && tek('b', gosterge[i]);
    if (b) tl.fromTo(b, { scaleX: 0 }, { scaleX: 1, duration: L }, t0);
  });
  ScrollTrigger.create({
    trigger: tek('[data-engel-pin]', engel),
    start: 'top top',
    end: () => '+=' + Math.round(innerHeight * adimlar.length * 1.1),
    pin: true,
    scrub: 0.7,
    anticipatePin: 1,
    invalidateOnRefresh: true,
    animation: tl,
    onUpdate: (st) => {
      const k = Math.min(adimlar.length - 1, Math.floor(st.progress * adimlar.length));
      gosterge.forEach((li, i) => li.classList.toggle('aktif', i === k));
    },
  });
}

/* ---------- Neler yapıyoruz: yatay kayan paneller ---------- */
function yatayKur(yatayli: boolean, temizle: Temizlik) {
  const yatay = tek('[data-yatay]');
  if (!yatay) return;
  const ray = tek('[data-yatay-ray]', yatay)!;
  const paneller = hepsi('.panel', ray);
  if (!yatayli) {
    paneller.forEach((p) => gsap.from(p, { y: 70, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: p, start: 'top 90%', once: true } }));
    return;
  }
  yatay.classList.add('yatayli');
  const bar = tek('.yatay-ilerleme i', yatay);
  temizle.push(() => { yatay.classList.remove('yatayli'); stilSil([ray, bar]); });
  const mesafe = () => Math.max(0, ray.scrollWidth - document.documentElement.clientWidth);
  const tw = gsap.to(ray, {
    x: () => -mesafe(),
    ease: 'none',
    scrollTrigger: {
      trigger: tek('.yatay-pin', yatay),
      start: 'top top',
      end: () => '+=' + mesafe(),
      pin: true,
      scrub: 0.6,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (st) => { if (bar) bar.style.transform = `scaleX(${st.progress})`; },
    },
  });
  paneller.forEach((p) => {
    const img = tek('.panel-gorsel img', p);
    if (img) gsap.fromTo(img, { xPercent: -6, scale: 1.18 }, { xPercent: 6, scale: 1.18, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: tw, start: 'left right', end: 'right left', scrub: true } });
    gsap.from(tek('.panel-metin', p)!.children, { y: 40, opacity: 0, stagger: 0.06, ease: 'power2.out', scrollTrigger: { trigger: p, containerAnimation: tw, start: 'left 88%', end: 'left 50%', scrub: true } });
  });
  // Klavyeyle bir panele gelinince o panel görünecek noktaya kaydır
  const odak = (e: FocusEvent) => {
    const panel = (e.target as HTMLElement).closest<HTMLElement>('.panel');
    const st = tw.scrollTrigger;
    if (!panel || !st) return;
    const pay = parseFloat(getComputedStyle(ray).paddingLeft) || 0;
    const oran = gsap.utils.clamp(0, 1, (panel.offsetLeft - pay) / (mesafe() || 1));
    const y = st.start + (st.end - st.start) * oran;
    const l = kaydirici();
    if (l) l.scrollTo(y, { immediate: true, force: true });
    else scrollTo({ top: y, behavior: aninda });
    requestAnimationFrame(() => { if (scrollX) scrollTo({ left: 0, top: scrollY, behavior: aninda }); });
  };
  ray.addEventListener('focusin', odak);
  temizle.push(() => ray.removeEventListener('focusin', odak));
}

/* ---------- Kalkış panosu ---------- */
function panoKur(c: gsap.Context) {
  const pano = tek('[data-firsatlar]');
  if (!pano) return;
  const liste = tek('.pano-liste', pano)!;
  const harfler = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ0123456789';
  karistir = (satirlar) => c.add(() => {
    const hedefler = satirlar.flatMap((s) => hepsi('[data-karistir]', s));
    if (!hedefler.length) return;
    liste.setAttribute('aria-busy', 'true');
    const tl = gsap.timeline({ onComplete: () => liste.removeAttribute('aria-busy') });
    hedefler.forEach((el, i) => {
      const metin = (el.dataset.metin ??= el.textContent ?? '');
      tl.to(el, { duration: Math.min(1.4, 0.5 + metin.length * 0.012), ease: 'none', scrambleText: { text: metin, chars: harfler, revealDelay: 0.25, speed: 0.5 } }, i * 0.025);
    });
  });
  gsap.from(pano, { y: 70, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: pano, start: 'top 92%', once: true } });
  ScrollTrigger.create({ trigger: pano, start: 'top 72%', once: true, onEnter: () => karistir?.(hepsi('.pano-satir', liste).filter((s) => !s.hidden)) });
}

/* ---------- Sayaç tamburları ---------- */
function sayaclariHazirla(kok: HTMLElement, temizle: Temizlik) {
  const sayaclar = hepsi('[data-sayac]', kok);
  const seritler: { el: HTMLElement; adet: number; sira: number }[] = [];
  sayaclar.forEach((s) => {
    const deger = s.dataset.sayac || s.textContent || '';
    s.textContent = '';
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = deger;
    s.append(sr);
    [...deger].forEach((d, i, tum) => {
      const tambur = document.createElement('span');
      tambur.className = 'tambur';
      tambur.setAttribute('aria-hidden', 'true');
      const serit = document.createElement('span');
      serit.className = 'tambur-serit';
      const tur = 1 + i; // sağdaki basamak daha çok döner
      const rakamlar = /\d/.test(d) ? [...Array.from({ length: tur * 10 }, (_, k) => String(k % 10)), ...Array.from({ length: Number(d) + 1 }, (_, k) => String(k))] : [d];
      rakamlar.forEach((x) => { const sp = document.createElement('span'); sp.textContent = x; serit.append(sp); });
      tambur.append(serit);
      s.append(tambur);
      seritler.push({ el: serit, adet: rakamlar.length, sira: tum.length - 1 - i });
    });
  });
  temizle.push(() => sayaclar.forEach((s) => { s.textContent = s.dataset.sayac || ''; }));
  let dondu = false;
  return () => {
    if (dondu) return;
    dondu = true;
    seritler.forEach(({ el, adet, sira }, i) => {
      if (adet > 1) gsap.fromTo(el, { yPercent: 0 }, { yPercent: -((adet - 1) / adet) * 100, duration: 1.6 + sira * 0.15, delay: (i % 3) * 0.05, ease: 'power3.inOut' });
    });
  };
}

/* ---------- Birlikte güçlüyüz ---------- */
function zoomKur(sabitle: boolean, temizle: Temizlik) {
  const zoom = tek('[data-zoom]');
  if (!zoom) return;
  const foto = tek('.zoom-foto', zoom)!;
  const [zb1, zb2] = hepsi('.zb', zoom);
  const cevir = sayaclariHazirla(zoom, temizle);
  if (!sabitle) {
    gsap.fromTo(foto, { clipPath: 'inset(8% 7% 8% 7% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: zoom, start: 'top bottom', end: 'top 10%', scrub: true } });
    gsap.from([zb1, zb2], { yPercent: 50, opacity: 0, stagger: 0.12, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: zoom, start: 'top 55%', once: true } });
    ScrollTrigger.create({ trigger: tek('.zoom-sayilar', zoom), start: 'top 88%', once: true, onEnter: cevir });
    return;
  }
  const koyu = getComputedStyle(html).getPropertyValue('--metin').trim() || '#0f1130';
  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: { trigger: tek('.zoom-pin', zoom), start: 'top top', end: '+=160%', pin: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true },
  });
  tl.fromTo(foto, { clipPath: 'inset(33% 36% 33% 36% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1 }, 0)
    .fromTo(tek('img', foto), { scale: 1.4 }, { scale: 1, duration: 1 }, 0)
    .fromTo(foto, { '--karart': 0 }, { '--karart': 1, duration: 0.5 }, 0.45)
    .fromTo(zb1, { y: () => -innerHeight * 0.2 }, { y: 0, duration: 1 }, 0)
    .fromTo(zb2, { y: () => innerHeight * 0.2 }, { y: 0, duration: 1 }, 0)
    // Yazı rengi, fotoğraf karardıkça koyudan açığa döner (arada gri kalmasın)
    .fromTo(zb1, { color: koyu }, { color: getComputedStyle(zb1).color, duration: 0.4 }, 0.5)
    .fromTo(zb2, { color: koyu }, { color: getComputedStyle(zb2).color, duration: 0.4 }, 0.5)
    .fromTo(hepsi('.zoom-sayilar li', zoom), { y: 50, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.06, duration: 0.3, ease: 'power3.out' }, 0.95)
    .call(cevir, [], 1.05)
    .to({}, { duration: 0.35 });
}

/* ---------- Eurodesk: örnek yazışma ---------- */
function sohbetKur(c: gsap.Context) {
  const tel = tek('[data-sohbet]');
  if (!tel) return;
  const mesajlar = hepsi('.mesaj', tel);
  const yaziyor = tek('.yaziyor', tel);
  gsap.set(mesajlar, { opacity: 0, y: 18, scale: 0.96 });
  gsap.from(tel, { y: 90, rotate: 4, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: tel, start: 'top 88%', once: true } });
  ScrollTrigger.create({
    trigger: tel, start: 'top 62%', once: true,
    onEnter: () => c.add(() => {
      const tl = gsap.timeline({ delay: 0.3 });
      mesajlar.forEach((m) => {
        const giden = m.classList.contains('giden');
        if (giden && yaziyor) {
          tl.add(() => m.before(yaziyor)).set(yaziyor, { display: 'inline-flex' }).to({}, { duration: 0.9 }).set(yaziyor, { display: 'none' });
        }
        tl.to(m, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'back.out(1.8)', transformOrigin: giden ? '100% 100%' : '0% 100%' }, giden ? '>' : '>+=0.45');
      });
    }),
  });
}

/* ---------- Projeler: alttaki kart küçülüp kararır ---------- */
function projelerKur(temizle: Temizlik) {
  const katmanlar = hepsi('.proje-katman');
  const ciftler = katmanlar.slice(0, -1).map((li, i) => ({ kart: tek('.proje-kart', li)!, sonraki: katmanlar[i + 1] }));
  if (!ciftler.length) return;
  let kare = 0;
  const guncelle = () => {
    kare = 0;
    const vh = innerHeight;
    ciftler.forEach(({ kart, sonraki }) => {
      const ust = parseFloat(getComputedStyle(sonraki).top) || 0;
      const p = Math.min(1, Math.max(0, (vh - sonraki.getBoundingClientRect().top) / Math.max(1, vh - ust)));
      kart.style.transform = p ? `scale(${(1 - 0.06 * p).toFixed(4)})` : '';
      kart.style.setProperty('--karart', (0.2 * p).toFixed(3));
    });
  };
  const iste = () => { if (!kare) kare = requestAnimationFrame(guncelle); };
  addEventListener('scroll', iste, { passive: true });
  addEventListener('resize', iste);
  guncelle();
  temizle.push(() => {
    removeEventListener('scroll', iste);
    removeEventListener('resize', iste);
    cancelAnimationFrame(kare);
    ciftler.forEach(({ kart }) => { kart.style.transform = ''; kart.style.removeProperty('--karart'); });
  });
}

function okumaKur() {
  const k = tek('[data-kaydirak]');
  if (!k) return;
  gsap.from(hepsi('.okuma-kart', k), { x: 140, opacity: 0, duration: 1.3, ease: 'expo.out', stagger: 0.07, scrollTrigger: { trigger: k, start: 'top 88%', once: true } });
}

/* ---------- Mıknatıslı düğmeler ve çağrı ışığı (yalnızca fare ile) ---------- */
function miknatisKur(temizle: Temizlik) {
  if (!incePointer.matches) return;
  hepsi('[data-miknatis]').forEach((b) => {
    const xTo = gsap.quickTo(b, 'x', { duration: 0.7, ease: 'elastic.out(1, 0.45)' });
    const yTo = gsap.quickTo(b, 'y', { duration: 0.7, ease: 'elastic.out(1, 0.45)' });
    const hareket = (e: PointerEvent) => {
      const r = b.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.3);
      yTo((e.clientY - r.top - r.height / 2) * 0.4);
    };
    const birak = () => { xTo(0); yTo(0); };
    b.addEventListener('pointermove', hareket);
    b.addEventListener('pointerleave', birak);
    temizle.push(() => { b.removeEventListener('pointermove', hareket); b.removeEventListener('pointerleave', birak); });
  });
}

function cagriKur(temizle: Temizlik) {
  const c = tek('[data-cagri]');
  if (!c) return;
  gsap.fromTo(c, { clipPath: 'inset(10% 5% 10% 5% round 64px)' }, { clipPath: 'inset(0% 0% 0% 0% round 48px)', ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'top 35%', scrub: true } });
  const isik = tek('.cagri-isik', c);
  if (!isik || !incePointer.matches) return;
  const xTo = gsap.quickTo(isik, 'x', { duration: 0.9, ease: 'power3' });
  const yTo = gsap.quickTo(isik, 'y', { duration: 0.9, ease: 'power3' });
  const hareket = (e: PointerEvent) => {
    const r = c.getBoundingClientRect();
    xTo(e.clientX - r.left - r.width * 0.5);
    yTo(e.clientY - r.top - r.height * 0.45);
  };
  c.addEventListener('pointermove', hareket);
  temizle.push(() => c.removeEventListener('pointermove', hareket));
}

/* ---------- Kurulum ve geri alma ---------- */
let mm: gsap.MatchMedia | null = null;
let sonKontrast = kontrastVar();

function hareketiKur() {
  if (mm) return;
  mm = gsap.matchMedia();
  // Bölümler sayfadaki sırayla kurulur ki sabitlenen bölümlerin payı doğru hesaplansın
  mm.add({ genis: '(min-width: 960px) and (min-height: 620px)', orta: '(min-width: 761px) and (min-height: 560px)', her: '(min-width: 0px)' }, (c) => {
    const { genis, orta } = (c.conditions ?? {}) as Record<string, boolean>;
    const temizle: Temizlik = [];
    heroKaydirma();
    bantKur();
    manifestoKur();
    basliklarKur();
    engelKur(genis, temizle);
    yatayKur(genis, temizle);
    panoKur(c);
    zoomKur(orta, temizle);
    sohbetKur(c);
    projelerKur(temizle);
    okumaKur();
    miknatisKur(temizle);
    cagriKur(temizle);
    return () => {
      temizle.forEach((f) => f());
      karistir = null;
    };
  });
}

function hareketiKaldir() {
  girisCtx?.revert();
  girisCtx = null;
  mm?.revert();
  mm = null;
  karistir = null;
}

document.addEventListener('kged:hareket', (e) => {
  const acik = !!(e as CustomEvent<{ acik?: boolean }>).detail?.acik;
  acilisTl?.progress(1, false);
  hareketiKaldir();
  hero?.classList.add('hazir');
  if (acik) { hareketiKur(); parcacikOynat(); }
  else parcacikSabit();
});
// Yazı boyutu gibi ayarlar sayfa yüksekliğini, kontrast ise başlangıç renklerini değiştirir
document.addEventListener('kged:ayar', () => {
  const k = kontrastVar();
  if (k !== sonKontrast) {
    sonKontrast = k;
    if (mm) { hareketiKaldir(); hareketiKur(); }
  } else if (mm) ScrollTrigger.refresh();
  parca?.yenile();
});

async function baslat() {
  const hareketsizBasla = () => { hero?.classList.add('hazir'); parcacikSabit(); };
  if (!hareketVar()) return hareketsizBasla();
  // Başlık yazı tipi yüklenmeden ölçülürse satırlar ve sabitlemeler kayar
  await Promise.race([document.fonts?.ready ?? Promise.resolve(), bekle(700)]);
  if (!hareketVar()) return hareketsizBasla();
  const acilisVar = html.classList.contains('acilista');
  // Yedek CSS gösterimi içeriği açmaya başladıysa girişi yeniden oynatma
  const ornek = hero && tek('.hero-giris', hero);
  const gec = !acilisVar && ornek ? parseFloat(getComputedStyle(ornek).opacity) > 0.05 : false;
  const asagida = hero ? scrollY > hero.offsetHeight * 0.6 : true;
  hareketiKur();
  if (acilisVar) {
    await acilisOynat();
    // Açılış sırasında kaydırma çubuğu gizli olabilir: ölçüleri yenile
    ScrollTrigger.refresh();
  }
  if (!hareketVar()) return;
  if (hero && !gec && !asagida) girisCtx = gsap.context(() => heroGiris());
  else hero?.classList.add('hazir');
  parcacikOynat();
}
baslat();
