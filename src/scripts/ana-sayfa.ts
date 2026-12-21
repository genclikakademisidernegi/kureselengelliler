// Ana sayfa (v4 “Akış”): arkadaki parçacık sahnesini yönetir, bölümleri kaydırmayla kurgular.
// Kural: sayfanın son görünümü CSS'tedir. Hareket kapalıysa (kullanıcı ayarı ya da işletim sistemi
// tercihi) ne parçacık sahnesi ne GSAP çalışır: yuvalarda durağan simgeler görünür. Hareket açıksa
// her şey yalnızca bu son görünüme doğru canlandırılır ve kapatıldığı anda geri alınır
// (gsap.matchMedia / gsap.context → revert, sahne → yoket).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Flip } from 'gsap/Flip';
import { firsatlariTazele } from '../lib/firsat-tarayici';
import { akisKur, type Akis, type KareTanim } from './akis';
import { kaydirici, kaydiriciDinle } from './sahne';

gsap.registerPlugin(ScrollTrigger, SplitText, Flip);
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

let akis: Akis | null = null;
let mm: gsap.MatchMedia | null = null;

// Yumuşak kaydırma açıkken ScrollTrigger her karede onunla eşitlenir
let lenisBirak: (() => void) | null = null;
kaydiriciDinle((l) => {
  lenisBirak?.();
  lenisBirak = l ? l.on('scroll', () => ScrollTrigger.update()) : null;
});
// Sabitlemeler ve yerleşim yeniden ölçüldüğünde sahnenin anahtar kareleri de ölçülür
ScrollTrigger.addEventListener('refresh', () => akis?.olc());
document.fonts?.ready.then(() => ScrollTrigger.refresh());
/** Sayfa boyu değişti (ör. liste süzüldü): kaydırmaya bağlı her şeyin ölçüsünü yenile */
const olculeriYenile = () => { if (mm) ScrollTrigger.refresh(); else akis?.olc(); };

/* =====================================================================
   1) Hareketten bağımsız davranışlar (her zaman çalışır)
   ===================================================================== */

/* ---------- Ortak şeridi: kaydırmayı durdur / sürdür ---------- */
const serit = tek('.serit');
const seritDugme = serit ? tek<HTMLButtonElement>('[data-serit-durdur]', serit) : null;
// Klavye odağı şeritten çıkınca kaydırma başa döner (şerit yeniden akmaya başlar)
const seritPencere = serit ? tek<HTMLElement>('.serit-pencere', serit) : null;
seritPencere?.addEventListener('focusout', (e) => {
  if (!seritPencere.contains(e.relatedTarget as Node | null)) seritPencere.scrollLeft = 0;
});
/* ---------- Yatay sıralar: klavyeyle odaklanılan kart tümüyle görünsün ---------- */
// Tarayıcı yalnızca tümüyle gizli öğeyi kaydırır; kenarda yarım kalan kart öyle kalırdı.
hepsi<HTMLElement>('.serit-pencere, [data-kaydirak]').forEach((kap) => {
  kap.addEventListener('focusin', (e) => {
    const hedef = e.target as HTMLElement;
    if (!hedef.matches(':focus-visible')) return;
    const k = kap.getBoundingClientRect(), r = (hedef.closest('li') ?? hedef).getBoundingClientRect();
    const pay = Math.max(0, Math.min(28, (k.width - r.width) / 2));
    const fark = r.left < k.left + pay ? r.left - k.left - pay : r.right > k.right - pay ? r.right - k.right + pay : 0;
    if (Math.abs(fark) > 1) kap.scrollBy({ left: fark, behavior: hareketVar() ? 'smooth' : aninda });
  });
});

/* ---------- Kaydırınca beliren bloklar: odak içeri girerse beklemeden görünür ---------- */
document.addEventListener('focusin', (e) => {
  for (let n = e.target as HTMLElement | null; n && n !== document.body; n = n.parentElement) {
    if (n.style.opacity === '' || Number(n.style.opacity) >= 1) continue;
    gsap.getTweensOf(n).forEach((t) => { t.scrollTrigger?.kill(); t.progress(1); });
    if (n.style.opacity !== '' && Number(n.style.opacity) < 1) gsap.set(n, { clearProps: 'opacity,transform,visibility' });
  }
});

seritDugme?.addEventListener('click', () => {
  const durdu = serit!.classList.toggle('durdu');
  seritDugme.querySelector('span')!.textContent = durdu ? 'Kaydırmayı sürdür' : 'Kaydırmayı durdur';
});

/* ---------- Fırsat listesi: türe ve erişilebilirliğe göre süz ---------- */
const LISTE = 6;
const firsatKutu = tek('[data-firsatlar]');
if (firsatKutu) {
  firsatlariTazele(firsatKutu);
  const liste = tek('[data-fs-liste]', firsatKutu)!;
  const bos = tek('[data-bos]', firsatKutu)!;
  const durumYazi = tek('[data-firsat-durum]', firsatKutu);
  const erisimBtn = tek<HTMLButtonElement>('[data-erisim-filtre]', firsatKutu);
  let secili = '';
  let flip: gsap.core.Timeline | null = null;
  const goster = (tur: string, duyur: boolean) => {
    secili = tur;
    flip?.progress(1).kill();
    flip = null;
    const erisim = erisimBtn?.getAttribute('aria-pressed') === 'true';
    const satirlar = hepsi('.fs', liste);
    const once = duyur && hareketVar() ? Flip.getState(satirlar) : null;
    let n = 0;
    satirlar.forEach((s) => {
      const uygun = (!tur || s.dataset.tur === tur) && (!erisim || s.hasAttribute('data-erisilebilir'));
      s.hidden = !(uygun && n < LISTE);
      if (uygun) n++;
    });
    bos.hidden = n > 0;
    if (duyur && durumYazi) {
      durumYazi.textContent = n === 0 ? 'Bu seçimde açık fırsat yok.' : n > LISTE ? `${n} fırsattan ilk ${LISTE}’sı gösteriliyor.` : `${n} fırsat gösteriliyor.`;
    }
    if (!once) { if (duyur) olculeriYenile(); return; }
    liste.classList.add('flipte');
    flip = Flip.from(once, {
      duration: 0.6,
      ease: 'power3.inOut',
      absoluteOnLeave: true,
      onEnter: (el) => gsap.fromTo(el, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.04, ease: 'power3.out' }),
      onLeave: (el) => gsap.to(el, { opacity: 0, scale: 0.96, duration: 0.25, ease: 'power2.in' }),
      onComplete: () => {
        liste.classList.remove('flipte');
        gsap.set(satirlar, { clearProps: 'transform,opacity,scale' });
        olculeriYenile();
      },
    });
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

/* ---------- Küre: listede üzerine gelinen fırsatın ülkesi işaretlenir, küre o ülkeye döner ---------- */
type Isaret = { el: HTMLElement; ad: string; adet: number; enlem: number; boylam: number };
const kureYuva = tek('[data-yuva="kure"]');
const isaretOku = (el: HTMLElement): Isaret => ({ el, ad: el.dataset.ulke ?? '', adet: Number(el.dataset.adet) || 0, enlem: Number(el.dataset.enlem), boylam: Number(el.dataset.boylam) });
const evIsaret = kureYuva ? hepsi('.kure-ev', kureYuva).map(isaretOku)[0] ?? null : null;
const ulkeIsaretleri = kureYuva ? hepsi('.kure-isaret[data-ulke]', kureYuva).map(isaretOku) : [];
const tumIsaretler = evIsaret ? [evIsaret, ...ulkeIsaretleri] : ulkeIsaretleri;
const yaySvg = kureYuva ? tek<SVGSVGElement>('.kure-yay', kureYuva) : null;
const yayYol = yaySvg ? tek<SVGPathElement>('[data-kure-yay]', yaySvg) : null;
const yayRenk = yaySvg ? tek<SVGLinearGradientElement>('linearGradient', yaySvg) : null;
const kureUlke = tek('[data-kure-ulke]');
const kureEk = tek('[data-kure-ek]');
let seciliUlke: Isaret | null = null;
let elleSecim = false;
let kureGorunur = false;
/** Bursa'dan seçili ülkeye uzanan yayın örnek noktaları: [enlem, boylam, yükseklik] */
let yayNoktalar: [number, number, number][] = [];
/** Etkin ülke etiketinin açıldığı taraf: "Bursa" etiketine ve noktasına değmeyecek olan seçilir */
type Yon = 'sag' | 'sol' | 'alt' | 'ust';
const YONLER: Yon[] = ['sag', 'sol', 'alt', 'ust'];
let etiketYon: Yon | null = null;
let evUstte = false;
let etiketOlcu = { en: 0, boy: 0, evEn: 0, evBoy: 0 };

const RAD = Math.PI / 180;
function yayHesapla(a: Isaret, b: Isaret) {
  const vek = (i: Isaret) => { const e = i.enlem * RAD, bo = i.boylam * RAD; return [Math.cos(e) * Math.cos(bo), Math.cos(e) * Math.sin(bo), Math.sin(e)]; };
  const p = vek(a), q = vek(b);
  const aci = Math.acos(Math.min(1, Math.max(-1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
  const tepe = Math.min(0.24, aci * 0.5); // kısa yolculuk alçak, uzun yolculuk yüksek yay çizer
  const N = 32;
  const noktalar: [number, number, number][] = [];
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const s1 = aci < 1e-4 ? 1 - t : Math.sin((1 - t) * aci) / Math.sin(aci);
    const s2 = aci < 1e-4 ? t : Math.sin(t * aci) / Math.sin(aci);
    const x = p[0] * s1 + q[0] * s2, y = p[1] * s1 + q[1] * s2, z = p[2] * s1 + q[2] * s2;
    const boy = Math.hypot(x, y, z) || 1;
    noktalar.push([Math.asin(z / boy) / RAD, Math.atan2(y, x) / RAD, tepe * Math.sin(Math.PI * t)]);
  }
  return noktalar;
}

function ulkeSec(ad: string | null) {
  const yeni = ad ? ulkeIsaretleri.find((i) => i.ad === ad) ?? null : null;
  if (yeni === seciliUlke) return;
  seciliUlke = yeni;
  ulkeIsaretleri.forEach((i) => i.el.classList.toggle('aktif', i === yeni));
  etiketYon = null;
  if (yeni) {
    const b = tek<HTMLElement>('b', yeni.el), evB = evIsaret ? tek<HTMLElement>('b', evIsaret.el) : null;
    etiketOlcu = { en: b?.offsetWidth ?? 0, boy: b?.offsetHeight ?? 0, evEn: evB?.offsetWidth ?? 0, evBoy: evB?.offsetHeight ?? 0 };
  } else if (evUstte) {
    evUstte = false;
    evIsaret?.el.classList.remove('ustte');
  }
  if (kureUlke) kureUlke.textContent = yeni ? yeni.ad : kureUlke.dataset.varsayilan ?? '';
  if (kureEk) kureEk.textContent = yeni ? `${yeni.adet} açık fırsat` : kureEk.dataset.varsayilan ?? '';
  akis?.kureHedef(yeni ? yeni.enlem : null, yeni?.boylam);
  if (!yaySvg || !yayYol) return;
  // Yay her seçimde baştan çizilir
  yayYol.style.transition = 'none';
  yaySvg.classList.remove('cizili');
  void getComputedStyle(yayYol).strokeDashoffset;
  yayYol.style.transition = '';
  yayNoktalar = yeni && evIsaret && akis ? yayHesapla(evIsaret, yeni) : [];
  if (yayNoktalar.length) yaySvg.classList.add('cizili');
  else yayYol.setAttribute('d', '');
}

type Nokta = { x: number; y: number };
type Kutu = [number, number, number, number]; // sol, üst, sağ, alt (Bursa noktasına göre)
/**
 * İki etiketi birbirine, noktalara ve yaya değmeyecek biçimde yerleştirir:
 * "Bursa" etiketi, etkin ülkenin noktası ya da yay altında kalacaksa noktasının üstüne geçer;
 * ülke etiketi Bursa'dan uzağa açılır, orası doluysa en az örtüşen tarafa.
 */
function etiketYerlestir(el: HTMLElement, p: Nokta, ev: Nokta | null, yay: Nokta[]) {
  const { en, boy, evEn, evBoy } = etiketOlcu;
  const dx = ev ? p.x - ev.x : 0, dy = ev ? p.y - ev.y : 0;
  const evKutu = (ust: boolean): Kutu => (ust ? [-evEn / 2, -13 - evBoy, evEn / 2, -13] : [-evEn / 2, 13, evEn / 2, 13 + evBoy]);
  if (ev && evEn && evIsaret) {
    // Etkin nokta (halesiyle) ya da yayın bir noktası kutunun içinde mi?
    const dolu = (k: Kutu, pay: number) =>
      (dx > k[0] - 16 - pay && dx < k[2] + 16 + pay && dy > k[1] - 16 - pay && dy < k[3] + 16 + pay)
      || yay.some((n) => { const x = n.x - ev.x, y = n.y - ev.y; return x > k[0] - 3 - pay && x < k[2] + 3 + pay && y > k[1] - 3 - pay && y < k[3] + 3 + pay; });
    const ust = dolu(evKutu(false), evUstte ? 8 : 0) && !dolu(evKutu(true), 0);
    if (ust !== evUstte) { evUstte = ust; evIsaret.el.classList.toggle('ustte', ust); }
  }
  const kutu = (y: Yon): Kutu =>
    y === 'sag' ? [dx + 14, dy - boy / 2, dx + 14 + en, dy + boy / 2]
    : y === 'sol' ? [dx - 14 - en, dy - boy / 2, dx - 14, dy + boy / 2]
    : y === 'alt' ? [dx - en / 2, dy + 13, dx + en / 2, dy + 13 + boy]
    : [dx - en / 2, dy - 13 - boy, dx + en / 2, dy - 13];
  const alan = (k: Kutu, m: Kutu, pay: number) =>
    Math.max(0, Math.min(k[2], m[2] + pay) - Math.max(k[0], m[0] - pay)) * Math.max(0, Math.min(k[3], m[3] + pay) - Math.max(k[1], m[1] - pay));
  const evNokta: Kutu = [-11, -11, 11, 11];
  const ortusme = (y: Yon) => alan(kutu(y), evKutu(evUstte), 4) + alan(kutu(y), evNokta, 0);
  let yon: Yon = etiketYon ?? (dx < 0 ? 'sol' : 'sag');
  if (ev && en && ortusme(yon) > 0) yon = YONLER.reduce((iyi, y) => (ortusme(y) < ortusme(iyi) ? y : iyi), yon);
  if (yon === etiketYon) return;
  etiketYon = yon;
  if (yon === 'sag') delete el.dataset.yon; else el.dataset.yon = yon;
}

/** Sahnenin her karesinde: işaretleri ve yayı kürenin o anki duruşuna göre yerleştirir */
function kureCiz() {
  const a = akis;
  if (!a || !kureYuva || !tumIsaretler.length) return;
  const ilk = a.kureIzdusum(tumIsaretler[0].enlem, tumIsaretler[0].boylam);
  if (!ilk) {
    if (kureGorunur) {
      kureGorunur = false;
      tumIsaretler.forEach((i) => { i.el.style.opacity = '0'; });
      if (!elleSecim) ulkeSec(null);
    }
    return;
  }
  kureGorunur = true;
  const r = kureYuva.getBoundingClientRect();
  let evYer: Nokta | null = null;
  let seciliYer: Nokta | null = null;
  for (const i of tumIsaretler) {
    const p = a.kureIzdusum(i.enlem, i.boylam);
    if (!p) continue;
    i.el.style.transform = `translate(${(p.x - r.left).toFixed(1)}px,${(p.y - r.top).toFixed(1)}px)`;
    i.el.style.opacity = p.on ? p.agirlik.toFixed(2) : '0';
    if (i === evIsaret) { if (p.on) evYer = p; } else if (i === seciliUlke) seciliYer = p;
  }
  const yayEkran: Nokta[] = [];
  let d = '';
  let acik = false;
  let bas: Nokta | null = null;
  let bit: Nokta | null = null;
  if (yayYol) for (const [enlem, boylam, yukseklik] of yayNoktalar) {
    const p = a.kureIzdusum(enlem, boylam, yukseklik);
    if (!p || !p.on) { acik = false; continue; }
    yayEkran.push(p);
    const x = p.x - r.left, y = p.y - r.top;
    d += `${acik ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    acik = true;
    bas ??= { x, y };
    bit = { x, y };
  }
  if (seciliUlke && seciliYer) etiketYerlestir(seciliUlke.el, seciliYer, evYer, yayEkran);
  if (!yayYol || !yayNoktalar.length) return;
  yayYol.setAttribute('d', d);
  yayYol.style.opacity = ilk.agirlik.toFixed(2);
  if (yayRenk && bas && bit) {
    yayRenk.setAttribute('x1', bas.x.toFixed(1)); yayRenk.setAttribute('y1', bas.y.toFixed(1));
    yayRenk.setAttribute('x2', bit.x.toFixed(1)); yayRenk.setAttribute('y2', bit.y.toFixed(1));
  }
}

const fsListe = tek('[data-fs-liste]');
if (fsListe && ulkeIsaretleri.length) {
  let birakZaman = 0;
  const gir = (e: Event) => {
    const satir = (e.target as Element).closest<HTMLElement>('.fs');
    if (!satir?.dataset.ulke) return;
    clearTimeout(birakZaman);
    elleSecim = true;
    ulkeSec(satir.dataset.ulke);
  };
  const cik = () => {
    clearTimeout(birakZaman);
    birakZaman = window.setTimeout(() => { elleSecim = false; ulkeSec(null); }, 700);
  };
  fsListe.addEventListener('pointerover', gir);
  fsListe.addEventListener('pointerleave', cik);
  fsListe.addEventListener('focusin', gir);
  fsListe.addEventListener('focusout', cik);
}

/** Kimse bir satırın üzerinde değilken küre ülkeleri sırayla gezer */
let turZaman = 0;
let turSira = -1;
function kureTuru() {
  if (elleSecim || !akis || akis.durdu || !kureGorunur || document.hidden || !ulkeIsaretleri.length) return;
  turSira = (turSira + 1) % ulkeIsaretleri.length;
  ulkeSec(ulkeIsaretleri[turSira].ad);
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
  const kartGenisligi = () => (tek('li', kaydirak)?.getBoundingClientRect().width ?? 300) + 18;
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
const giris = tek('[data-giris]');
type Sekil = { ad: string; kelime: string; aciklama: string };
const sekiller: Sekil[] = (() => { try { return JSON.parse(giris?.dataset.sekiller || '[]'); } catch { return []; } })();
const kelimeEl = tek('[data-kelime]');
const noEl = tek('[data-sekil-no]');
const adEl = tek('[data-sekil-ad]');
const seritler = hepsi('.giris-seritler i');
const durdurBtn = tek<HTMLButtonElement>('[data-akis-durdur]');
const durdurYazi = tek('[data-durdur-yazi]');
let aktifSekil = 0;
let kelimeTl: gsap.core.Timeline | null = null;

const seritleriYaz = (i: number, oran: number) =>
  seritler.forEach((s, j) => { s.style.transform = `scaleX(${j < i ? 1 : j === i ? oran : 0})`; });

function sekilGoster(i: number, hemen = false) {
  const s = sekiller[i];
  if (!s) return;
  seritleriYaz(i, 0);
  if (i === aktifSekil) return;
  aktifSekil = i;
  if (noEl) noEl.textContent = String(i + 1).padStart(2, '0');
  if (!kelimeEl || !adEl) return;
  kelimeTl?.progress(1).kill();
  kelimeTl = null;
  const ic = kelimeEl.parentElement!;
  if (hemen || !hareketVar()) {
    kelimeEl.textContent = s.kelime;
    adEl.textContent = s.aciklama;
    stilSil([ic, adEl]);
    return;
  }
  kelimeTl = gsap.timeline()
    .to(ic, { yPercent: -118, duration: 0.45, ease: 'power3.in' })
    .to(adEl, { opacity: 0, y: -6, duration: 0.25, ease: 'power2.in' }, 0)
    .add(() => { kelimeEl.textContent = s.kelime; adEl.textContent = s.aciklama; })
    .fromTo(ic, { yPercent: 118 }, { yPercent: 0, duration: 1, ease: 'expo.out' })
    .fromTo(adEl, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' }, '<0.1');
}

function durdurDurumu(durdu: boolean) {
  durdurBtn?.classList.toggle('durdu', durdu);
  if (durdurYazi) durdurYazi.textContent = durdu ? 'Animasyonu sürdür' : 'Animasyonu durdur';
}
durdurBtn?.addEventListener('click', () => {
  if (!akis) return;
  if (akis.durdu) { akis.devam(); durdurDurumu(false); }
  else { akis.durdur(); durdurDurumu(true); }
});

/* =====================================================================
   2) Parçacık sahnesi
   ===================================================================== */
function akisBaslat() {
  if (akis || !hareketVar() || html.classList.contains('akis-yok')) return;
  try { akis = akisKur(); } catch { akis = null; }
  // WebGL yoksa yuvalardaki durağan simgeler görünür kalır
  if (!akis) { html.classList.add('akis-yok'); return; }
  akis.onSekil = (i) => sekilGoster(i);
  akis.onIlerleme = (i, oran) => { const s = seritler[i]; if (s) s.style.transform = `scaleX(${oran.toFixed(3)})`; };
  akis.onKare = kureCiz;
  durdurDurumu(false);
  turZaman = window.setInterval(kureTuru, 3600);
}

function akisKapat() {
  clearInterval(turZaman);
  turZaman = 0;
  elleSecim = false;
  ulkeSec(null);
  kureGorunur = false;
  yayNoktalar = [];
  yayYol?.setAttribute('d', '');
  tumIsaretler.forEach((i) => stilSil([i.el]));
  akis?.yoket();
  akis = null;
  // Durağan görünümde yuvadaki simge ilk biçimdir: başlıktaki kelime de ona döner
  kelimeTl?.progress(1).kill();
  kelimeTl = null;
  sekilGoster(0, true);
  seritleriYaz(0, 0);
  durdurDurumu(false);
}

/** Anahtar kareler: sayfadaki sırayla, her yuvada noktaların alacağı biçim */
let engelSt: ScrollTrigger | null = null;
function kareleriKur(pinli: boolean) {
  const a = akis;
  if (!a) return;
  const liste: KareTanim[] = [];
  const yuva = (ad: string) => tek(`[data-yuva="${ad}"]`);
  const bolum = (ad: string, olcu: HTMLElement | null, sekil: string, ek: Partial<KareTanim> = {}) => {
    if (olcu) liste.push({ ad, el: null, olcu, sekil, toz: true, ...ek });
  };

  const girisYuva = yuva('giris');
  if (girisYuva && sekiller.length) liste.push({ ad: 'giris', el: girisYuva, sekil: sekiller[0].ad, dongu: sekiller.map((s) => s.ad) });

  const seritYuva = yuva('serit');
  if (seritYuva) liste.push({ ad: 'serit', el: seritYuva, sekil: 'dalga', esnek: true, doldur: 1 });

  // Engel adımları: bölüm sabitliyken hepsi aynı yuvada sırayla belirir
  const adimlar = hepsi('.engel-adim');
  adimlar.forEach((adim, i) => {
    const el = tek('.engel-yuva', adim);
    if (!el) return;
    const kare: KareTanim = { ad: `engel-${i}`, el, sekil: adim.dataset.sekil || 'kalp' };
    if (pinli && engelSt) {
      kare.aralik = () => {
        const st = engelSt;
        if (!st) return [0, 0];
        const dilim = (st.end - st.start) / adimlar.length;
        return [
          i === 0 ? st.start - innerHeight * 0.35 : st.start + (i + 0.16) * dilim,
          i === adimlar.length - 1 ? st.end + innerHeight * 0.2 : st.start + (i + 0.84) * dilim,
        ];
      };
    }
    liste.push(kare);
  });

  bolum('alanlar', tek('[data-alanlar]'), 'toz');

  const kureEl = yuva('kure');
  if (kureEl) {
    const sutun = tek('[data-kure-sutun]');
    const yapis = tek('.kure-yapis');
    const kare: KareTanim = { ad: 'kure', el: kureEl, sekil: 'dunya' };
    // Küre liste boyunca ekrana yapışıksa o aralıkta bütün kalır
    if (sutun && yapis && getComputedStyle(yapis).position === 'sticky') {
      kare.aralik = () => {
        const ust = parseFloat(getComputedStyle(yapis).top) || 0;
        const bas = sutun.getBoundingClientRect().top + scrollY - ust;
        return [bas - innerHeight * 0.25, bas + Math.max(0, sutun.offsetHeight - yapis.offsetHeight)];
      };
    }
    liste.push(kare);
  }

  bolum('etki', tek('[data-etki]'), 'toz2', { opak: 0.3 });

  const insanYuva = yuva('insan');
  if (insanYuva) liste.push({ ad: 'insan', el: insanYuva, sekil: 'insan' });

  const yildizYuva = yuva('yildiz');
  if (yildizYuva) liste.push({ ad: 'yildiz', el: yildizYuva, sekil: 'yildizlar', doldur: 1 });

  bolum('projeler', tek('[data-proje-bolum]'), 'toz');

  const birlikteYuva = yuva('birlikte');
  if (birlikteYuva) liste.push({ ad: 'birlikte', el: birlikteYuva, sekil: 'birlikte' });

  a.kareler(liste);
}

/* =====================================================================
   3) Hareket açıkken: açılış, giriş ve kaydırma kurgusu
   ===================================================================== */

/* ---------- Giriş ekranı ---------- */
let girisCtx: gsap.Context | null = null;
function girisOynat() {
  if (!giris) return;
  girisCtx?.revert();
  girisCtx = gsap.context(() => {
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .from(hepsi('.gb-ic', giris), { yPercent: 118, duration: 1.5, stagger: 0.1, clearProps: 'transform' }, 0)
      .from(hepsi('[data-gir]:not(.giris-asagi)', giris), { y: 28, opacity: 0, duration: 1.2, stagger: 0.09, clearProps: 'transform,opacity' }, 0.25)
      .from(hepsi('.giris-asagi', giris), { opacity: 0, duration: 1, ease: 'power2.out', clearProps: 'opacity' }, 1.2);
    // Satır içi başlangıç değerleri yazıldıktan sonra CSS'teki gizleme kalkar
    giris.classList.add('hazir');
  });
}

/* ---------- Açılış: noktalar toplanıp "KGED" yazar, sonra girişteki ilk biçime akar ---------- */
let acilisBitir: (() => void) | null = null;
function acilisOynat(): Promise<void> {
  const a = akis;
  if (!a) return Promise.resolve();
  const yazi = tek('.acilis-yazi');
  const satir = yazi ? tek('span', yazi) : null;
  const gecis = () => a.acilisiGec();
  const tus = (e: KeyboardEvent) => { if (!['Tab', 'Shift', 'Alt', 'Control', 'Meta'].includes(e.key)) gecis(); };
  let bitti = false;
  yazi?.classList.add('gorunur');
  kaydirici()?.stop();
  const yaziGir = satir ? gsap.fromTo(satir, { opacity: 0, yPercent: 110 }, { opacity: 1, yPercent: 0, duration: 0.9, ease: 'expo.out', delay: 0.7 }) : null;
  addEventListener('keydown', tus);
  addEventListener('pointerdown', gecis);
  /** Açılışı kapatır; `oynat` verilirse sayfa canlanarak açılır */
  const bitir = (oynat: boolean) => {
    if (bitti) return;
    bitti = true;
    acilisBitir = null;
    removeEventListener('keydown', tus);
    removeEventListener('pointerdown', gecis);
    yaziGir?.kill();
    html.classList.remove('acilista');
    kaydirici()?.start();
    if (!oynat) {
      yazi?.classList.remove('gorunur');
      stilSil([satir]);
      return;
    }
    if (satir && yazi) {
      gsap.to(satir, { opacity: 0, yPercent: -110, duration: 0.4, ease: 'power2.in', onComplete: () => { yazi.classList.remove('gorunur'); stilSil([satir]); } });
    }
    gsap.fromTo(hepsi('.site-header, .manifesto, .erisim-yuzen'), { opacity: 0 }, { opacity: 1, duration: 0.9, ease: 'power2.out', clearProps: 'opacity' });
    girisOynat();
  };
  acilisBitir = () => bitir(false);
  return a.acilis('KGED', () => bitir(true)).then(() => bitir(true));
}

/* ---------- Bölümler ---------- */
/** CSS geçişi olan öğeleri getirirken geçişi kapatır; bitince satır içi stilleri siler */
function getir(els: HTMLElement[], vars: gsap.TweenVars, st: ScrollTrigger.Vars, temizle: Temizlik) {
  if (!els.length) return;
  const birak = () => els.forEach((e) => e.classList.remove('gecissiz'));
  els.forEach((e) => e.classList.add('gecissiz'));
  gsap.from(els, { duration: 1.2, ease: 'expo.out', ...vars, clearProps: 'transform,opacity', scrollTrigger: { once: true, ...st }, onComplete: birak });
  temizle.push(birak);
}

function girisKaydirma() {
  if (!giris) return;
  gsap.to(tek('.giris-metin', giris), { yPercent: -10, ease: 'none', scrollTrigger: { trigger: giris, start: 'top top', end: 'bottom top', scrub: true } });
}

function manifestoKur(temizle: Temizlik) {
  const p = tek('[data-manifesto]');
  if (!p) return;
  // Yüksek kontrastta soluk sözcükler okumayı zorlaştırır: metin olduğu gibi kalır
  if (!kontrastVar()) {
    const bol = SplitText.create(p, { type: 'words', wordsClass: 'mk', tag: 'span', aria: 'none' });
    gsap.fromTo(bol.words, { opacity: 0.16 }, {
      opacity: 1, ease: 'none', stagger: 0.1,
      scrollTrigger: { trigger: p, start: 'top 80%', end: 'bottom 48%', scrub: true },
    });
  }
  getir(hepsi('.manifesto-etiket li, .manifesto-alt .ok-link'), { y: 22, opacity: 0, duration: 1, stagger: 0.08 }, { trigger: tek('.manifesto-alt'), start: 'top 90%' }, temizle);
}

/** Bölüm başlıkları: satırlar maskenin altından yükselir; giriş yazıları ardından belirir */
function basliklarKur(temizle: Temizlik) {
  hepsi('[data-satir]').forEach((h) => {
    SplitText.create(h, {
      type: 'lines',
      mask: 'lines',
      linesClass: 'satir',
      aria: 'auto',
      autoSplit: true,
      onSplit: (s) => gsap.from(s.lines, {
        yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.1,
        scrollTrigger: { trigger: h, start: 'top 88%', once: true },
      }),
    });
  });
  hepsi('.b-giris, .eurodesk-konular, .eurodesk-ust .btn-grup, .cagri .btn-grup, .engel-son, .kure-bilgi, .firsat-filtre, .firsat-alt, .okuma-araclar').forEach((el) => {
    getir([el], { y: 26, opacity: 0, duration: 1.1, delay: 0.1 }, { trigger: el, start: 'top 92%' }, temizle);
  });
}

/* ---------- Engelleri kaldırıyoruz: dört sahne ---------- */
const MERDIVEN = '200,380 200,350 245,350 245,320 290,320 290,290 335,290 335,260 480,260 480,380';
const RAMPA = '80,380 140,356 190,336 240,316 265,306 290,296 315,286 380,260 480,260 480,380';

function rampaTl(s: HTMLElement) {
  const kisi = tek('.r-kisi', s);
  const engel = tek('.r-engel', s);
  const tamam = tek('.r-tamam', s);
  gsap.set([engel, tamam], { transformOrigin: '50% 50%' });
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
    engelSt = null;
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
  engelSt = ScrollTrigger.create({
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

/* ---------- Neler yapıyoruz: kartlar sırayla gelir, imleç kartın içinde ışık bırakır ---------- */
function bentoKur(temizle: Temizlik) {
  const bento = tek('[data-bento]');
  if (!bento) return;
  const kartlar = hepsi('.bk', bento);
  getir(kartlar, { y: 70, opacity: 0, stagger: 0.07 }, { trigger: bento, start: 'top 84%' }, temizle);
  if (!incePointer.matches) return;
  const hareket = (e: PointerEvent) => {
    const k = (e.target as Element).closest<HTMLElement>('.bk');
    if (!k) return;
    const r = k.getBoundingClientRect();
    k.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(0)}px`);
    k.style.setProperty('--my', `${(e.clientY - r.top).toFixed(0)}px`);
  };
  bento.addEventListener('pointermove', hareket);
  temizle.push(() => {
    bento.removeEventListener('pointermove', hareket);
    kartlar.forEach((k) => { k.style.removeProperty('--mx'); k.style.removeProperty('--my'); });
  });
}

/* ---------- Avrupa fırsatları: satırlar sırayla gelir ---------- */
function firsatKur(temizle: Temizlik) {
  const liste = tek('[data-fs-liste]');
  if (!liste) return;
  getir(hepsi('.fs', liste).filter((s) => !s.hidden), { x: 60, opacity: 0, stagger: 0.07 }, { trigger: liste, start: 'top 86%' }, temizle);
}

/* ---------- Sayaç tamburları ---------- */
function sayaclariHazirla(kok: HTMLElement, temizle: Temizlik) {
  const sayaclar = hepsi('[data-sayac]', kok);
  const tamburlar: { el: HTMLElement; adet: number; sira: number }[] = [];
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
      const sr2 = document.createElement('span');
      sr2.className = 'tambur-serit';
      const tur = 1 + i; // sağdaki basamak daha çok döner
      const rakamlar = /\d/.test(d) ? [...Array.from({ length: tur * 10 }, (_, k) => String(k % 10)), ...Array.from({ length: Number(d) + 1 }, (_, k) => String(k))] : [d];
      rakamlar.forEach((x) => { const sp = document.createElement('span'); sp.textContent = x; sr2.append(sp); });
      tambur.append(sr2);
      s.append(tambur);
      tamburlar.push({ el: sr2, adet: rakamlar.length, sira: tum.length - 1 - i });
    });
  });
  temizle.push(() => sayaclar.forEach((s) => { s.textContent = s.dataset.sayac || ''; }));
  let dondu = false;
  return () => {
    if (dondu) return;
    dondu = true;
    tamburlar.forEach(({ el, adet, sira }, i) => {
      if (adet > 1) gsap.fromTo(el, { yPercent: 0 }, { yPercent: -((adet - 1) / adet) * 100, duration: 1.6 + sira * 0.15, delay: (i % 3) * 0.05, ease: 'power3.inOut' });
    });
  };
}

/* ---------- Birlikte güçlüyüz: fotoğraf büyüyüp ekranı doldurur ---------- */
function etkiKur(sabitle: boolean, temizle: Temizlik) {
  const etki = tek('[data-etki]');
  if (!etki) return;
  const foto = tek('.etki-foto', etki)!;
  const [eb1, eb2] = hepsi('.eb', etki);
  const cevir = sayaclariHazirla(etki, temizle);
  if (!sabitle) {
    gsap.fromTo(foto, { clipPath: 'inset(8% 7% 8% 7% round 36px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: etki, start: 'top bottom', end: 'top 10%', scrub: true } });
    gsap.from([eb1, eb2], { yPercent: 50, opacity: 0, stagger: 0.12, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: etki, start: 'top 55%', once: true } });
    ScrollTrigger.create({ trigger: tek('.etki-sayilar', etki), start: 'top 88%', once: true, onEnter: cevir });
    return;
  }
  const koyu = getComputedStyle(html).getPropertyValue('--metin').trim() || '#0f1130';
  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: { trigger: tek('.etki-pin', etki), start: 'top top', end: '+=160%', pin: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true },
  });
  tl.fromTo(foto, { clipPath: 'inset(31% 35% 31% 35% round 44px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1 }, 0)
    .fromTo(tek('img', foto), { scale: 1.4 }, { scale: 1, duration: 1 }, 0)
    .fromTo(foto, { '--karart': 0 }, { '--karart': 1, duration: 0.5 }, 0.45)
    .fromTo(eb1, { y: () => -innerHeight * 0.21 }, { y: 0, duration: 1 }, 0)
    .fromTo(eb2, { y: () => innerHeight * 0.21 }, { y: 0, duration: 1 }, 0)
    // Yazı rengi, fotoğraf karardıkça koyudan açığa döner (arada gri kalmasın)
    .fromTo(eb1, { color: koyu }, { color: getComputedStyle(eb1).color, duration: 0.4 }, 0.5)
    .fromTo(eb2, { color: koyu }, { color: getComputedStyle(eb2).color, duration: 0.4 }, 0.5)
    .fromTo(hepsi('.etki-sayilar li', etki), { y: 50, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.06, duration: 0.3, ease: 'power3.out' }, 0.95)
    .call(cevir, [], 1.05)
    .to({}, { duration: 0.35 });
}

/* ---------- Laboratuvar ---------- */
function labKur(temizle: Temizlik) {
  const izgara = tek('.lab-izgara');
  if (izgara) getir([izgara], { y: 80, opacity: 0, duration: 1.3 }, { trigger: izgara, start: 'top 90%' }, temizle);
}

/* ---------- Eurodesk: örnek yazışma ---------- */
function sohbetKur(c: gsap.Context, temizle: Temizlik) {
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
  getir(hepsi('.eurodesk-linkler li'), { y: 24, opacity: 0, duration: 1, stagger: 0.08 }, { trigger: tek('.eurodesk-linkler'), start: 'top 92%' }, temizle);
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

function okumaKur(temizle: Temizlik) {
  const k = tek('[data-kaydirak]');
  if (k) getir(hepsi('.okuma-kart', k), { x: 140, opacity: 0, duration: 1.3, stagger: 0.07 }, { trigger: k, start: 'top 88%' }, temizle);
}

/* ---------- Mıknatıslı düğmeler (yalnızca fare ile) ---------- */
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
  if (c) getir([c], { y: 90, opacity: 0, scale: 0.96, duration: 1.4 }, { trigger: c, start: 'top 88%' }, temizle);
}

/* ---------- Kurulum ve geri alma ---------- */
let sonKontrast = kontrastVar();

function hareketiKur() {
  if (mm) return;
  mm = gsap.matchMedia();
  mm.add({ genis: '(min-width: 960px) and (min-height: 620px)', orta: '(min-width: 761px) and (min-height: 560px)', her: '(min-width: 0px)' }, (c) => {
    const { genis, orta } = (c.conditions ?? {}) as Record<string, boolean>;
    const temizle: Temizlik = [];
    girisKaydirma();
    manifestoKur(temizle);
    basliklarKur(temizle);
    engelKur(genis, temizle);
    bentoKur(temizle);
    firsatKur(temizle);
    etkiKur(orta, temizle);
    labKur(temizle);
    sohbetKur(c, temizle);
    projelerKur(temizle);
    okumaKur(temizle);
    miknatisKur(temizle);
    cagriKur(temizle);
    // Sabitlenen bölümlerin payı doğru hesaplansın diye tetikleyiciler sayfa sırasına dizilip yeniden ölçülür
    ScrollTrigger.sort();
    kareleriKur(genis);
    gsap.delayedCall(0.05, () => ScrollTrigger.refresh());
    return () => temizle.forEach((f) => f());
  });
}

function hareketiKaldir() {
  girisCtx?.revert();
  girisCtx = null;
  mm?.revert();
  mm = null;
}

document.addEventListener('kged:hareket', (e) => {
  const acik = !!(e as CustomEvent<{ acik?: boolean }>).detail?.acik;
  acilisBitir?.();
  html.classList.remove('acilista');
  hareketiKaldir();
  giris?.classList.add('hazir');
  if (acik) { akisBaslat(); hareketiKur(); }
  else akisKapat();
});
// Yazı boyutu gibi ayarlar sayfa yüksekliğini, kontrast ise başlangıç renklerini değiştirir
document.addEventListener('kged:ayar', () => {
  const k = kontrastVar();
  if (k !== sonKontrast) {
    sonKontrast = k;
    akis?.kontrast(k);
    if (mm) { hareketiKaldir(); hareketiKur(); }
  } else olculeriYenile();
});

async function baslat() {
  const duragan = () => { html.classList.remove('acilista'); giris?.classList.add('hazir'); };
  if (!hareketVar()) return duragan();
  // Başlık yazı tipi yüklenmeden ölçülürse satırlar ve sabitlemeler kayar
  await Promise.race([document.fonts?.ready ?? Promise.resolve(), bekle(700)]);
  if (!hareketVar()) return duragan();
  // Betik geç geldiyse CSS yedeği içeriği açmaya başlamıştır: ne açılışı ne girişi yeniden oynat
  const acilisVar = html.classList.contains('acilista') && performance.now() < 3500;
  const ornek = giris && tek('.giris-yazi', giris);
  const gec = !acilisVar && ornek ? parseFloat(getComputedStyle(ornek).opacity) > 0.05 : false;
  const asagida = giris ? scrollY > giris.offsetHeight * 0.6 : true;
  akisBaslat();
  hareketiKur();
  if (acilisVar && akis && !asagida) {
    await acilisOynat();
    if (mm) ScrollTrigger.refresh();
    return;
  }
  html.classList.remove('acilista');
  if (giris && !gec && !asagida) girisOynat();
  else giris?.classList.add('hazir');
}
baslat();
