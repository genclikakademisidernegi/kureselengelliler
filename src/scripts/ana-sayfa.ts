// Ana sayfa: etkileşimler ve kurgulu animasyonlar.
// Kural: sayfanın son görünümü CSS'tedir. Hareket kapalıysa (kullanıcı ya da işletim sistemi ayarı)
// GSAP hiçbir şey yapmaz; açıksa yalnızca bu son görünüme doğru canlandırır ve kapatıldığı anda
// her şeyi geri alır (gsap.context → revert).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Flip } from 'gsap/Flip';
import { firsatlariTazele } from '../lib/firsat-tarayici';

gsap.registerPlugin(ScrollTrigger, SplitText, Flip);

const html = document.documentElement;
const hareketVar = () => !html.classList.contains('hareketsiz');
const incePointer = matchMedia('(hover: hover) and (pointer: fine)');
const tek = <T extends Element = HTMLElement>(s: string, k: ParentNode = document) => k.querySelector<T>(s);
const hepsi = <T extends Element = HTMLElement>(s: string, k: ParentNode = document) => [...k.querySelectorAll<T>(s)];
const bekle = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
type Temizlik = (() => void)[];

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

/* ---------- Avrupa fırsatları: süzgeç (hareket açıksa kartlar yer değiştirerek kayar) ---------- */
const firsatKutu = tek('[data-firsatlar]');
if (firsatKutu) {
  firsatlariTazele(firsatKutu);
  const izgara = tek('.firsat-izgara', firsatKutu)!;
  const bos = tek('[data-bos]', firsatKutu)!;
  const durumYazi = tek('[data-firsat-durum]', firsatKutu);
  const erisimBtn = tek<HTMLButtonElement>('[data-erisim-filtre]', firsatKutu);
  let secili = '';
  let flip: gsap.core.Timeline | null = null;
  const goster = (tur: string, duyur: boolean) => {
    secili = tur;
    flip?.progress(1).kill();
    const erisim = erisimBtn?.getAttribute('aria-pressed') === 'true';
    const kartlar = hepsi('.firsat', izgara);
    const once = duyur && hareketVar() ? Flip.getState(kartlar) : null;
    let n = 0;
    kartlar.forEach((k) => {
      const uygun = (!tur || k.dataset.tur === tur) && (!erisim || k.hasAttribute('data-erisilebilir'));
      k.hidden = !(uygun && n < 6);
      if (uygun) n++;
    });
    bos.hidden = n > 0;
    if (duyur && durumYazi) {
      durumYazi.textContent = n === 0 ? 'Bu seçimde açık fırsat yok.' : n > 6 ? `${n} fırsattan ilk 6’sı gösteriliyor.` : `${n} fırsat gösteriliyor.`;
    }
    if (!once) return;
    izgara.classList.add('flipte');
    flip = Flip.from(once, {
      duration: 0.6,
      ease: 'power3.inOut',
      absoluteOnLeave: true,
      stagger: 0.025,
      onEnter: (el) => gsap.fromTo(el, { opacity: 0, scale: 0.9, y: 18 }, { opacity: 1, scale: 1, y: 0, duration: 0.45, delay: 0.12, stagger: 0.04, ease: 'power3.out' }),
      onLeave: (el) => gsap.to(el, { opacity: 0, scale: 0.9, duration: 0.25, ease: 'power2.in' }),
      onComplete: () => {
        izgara.classList.remove('flipte');
        gsap.set(hepsi('.firsat', izgara), { clearProps: 'transform,opacity' });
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

/* ---------- Erişilebilirlik laboratuvarı: önce önizlemede dene, sonra tüm siteye uygula ---------- */
const denetci = tek<HTMLFormElement>('[data-denetci]');
const onizleme = tek('[data-onizleme]');
if (denetci && onizleme) {
  const aralik = tek<HTMLInputElement>('[data-lab-yazi]', denetci)!;
  const cikti = tek('[data-lab-cikti]', denetci)!;
  const anahtarlar = hepsi<HTMLInputElement>('[data-lab]', denetci);
  const labDurum = tek('[data-lab-durum]', denetci)!;
  const dinleBtn = tek<HTMLButtonElement>('[data-lab-dinle]', denetci)!;
  const labSecim = tek('.lab-secim', onizleme);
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
  // Ayar değişince seçim kutusunun tutamaçları "yeniden ölçülür" gibi kısa bir sıçrama yapar
  const tutamacSicrat = () => {
    if (!labSecim || !hareketVar() || onizleme.classList.contains('hareketsiz')) return;
    gsap.fromTo(labSecim.querySelectorAll('i'), { scale: 1.9 }, { scale: 1, duration: 0.45, ease: 'back.out(3)', stagger: 0.03, overwrite: true, clearProps: 'transform' });
  };
  const degisti = () => { yansit(); labDurum.textContent = ''; tutamacSicrat(); };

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

/* ---------- Hak rehberi: kaydırdıkça etkin katman ---------- */
const katmanBag = hepsi<HTMLAnchorElement>('[data-katman]');
const katmanCerceve = hepsi('[data-cerceve]');
if (katmanBag.length && 'IntersectionObserver' in window) {
  const sec = (id: string) => {
    katmanCerceve.forEach((c) => c.classList.toggle('aktif', c.dataset.cerceve === id));
    katmanBag.forEach((a) => {
      const aktif = a.dataset.katman === id;
      a.classList.toggle('aktif', aktif);
      if (aktif) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  };
  const io = new IntersectionObserver(
    (g) => g.forEach((x) => { if (x.isIntersecting) sec((x.target as HTMLElement).dataset.cerceve!); }),
    { rootMargin: '-42% 0px -48% 0px' },
  );
  katmanCerceve.forEach((c) => io.observe(c));
}

/* ---------- Canlı ölçü rozetleri: tasarım aracındaki gibi genişlik × yükseklik ---------- */
if ('ResizeObserver' in window) {
  const hedefler = new Map<Element, HTMLElement>();
  hepsi('[data-olcu]').forEach((y) => {
    if (y.textContent?.trim()) return; // sabit yazılı olanlar ("canlı") kalsın
    const h = y.closest('.cerceve-ad')?.nextElementSibling;
    if (h) hedefler.set(h, y);
  });
  hepsi('[data-olcu-hedef]').forEach((y) => { if (y.parentElement) hedefler.set(y.parentElement, y); });
  const ro = new ResizeObserver((g) => g.forEach((x) => {
    const y = hedefler.get(x.target);
    if (!y) return;
    const b = x.borderBoxSize?.[0];
    const w = b ? b.inlineSize : x.contentRect.width;
    const h = b ? b.blockSize : x.contentRect.height;
    y.textContent = `${Math.round(w)} × ${Math.round(h)}`;
  }));
  hedefler.forEach((_, h) => ro.observe(h));
}

/* =====================================================================
   2) Hareket: yalnızca hareket açıkken kurulur, kapatılınca geri alınır
   ===================================================================== */

const hero = tek('[data-hero]');
const oynatBtn = tek<HTMLButtonElement>('[data-oynat]');
const bastanBtn = tek<HTMLButtonElement>('[data-bastan]');
const oynatYazi = tek('[data-oynat-yazi]');
let ctx: gsap.Context | null = null;
let heroTl: gsap.core.Timeline | null = null;
let notKlon: HTMLElement | null = null;
const heroEkleri: HTMLElement[] = [];

function oynaticiDurum(d: 'oynuyor' | 'durdu' | 'bitti') {
  if (oynatBtn) oynatBtn.dataset.durum = d;
  if (oynatYazi) oynatYazi.textContent = d === 'oynuyor' ? 'Durdur' : 'Oynat';
  if (hero) hero.dataset.durum = d;
}

function heroTemizle() {
  notKlon?.remove();
  notKlon = null;
  heroEkleri.splice(0).forEach((e) => e.remove());
  hero?.querySelector('.cta-sar .btn')?.classList.remove('dokun');
}

/** İmleç "tıklar": ok küçülüp büyür, ucundan bir halka yayılır. */
function tikla(tl: gsap.core.Timeline, imlec: HTMLElement, t: number) {
  const ok = imlec.querySelector('svg');
  const halka = document.createElement('span');
  halka.className = 'tik';
  imlec.append(halka);
  heroEkleri.push(halka);
  if (ok) tl.to(ok, { scale: 0.78, duration: 0.09, yoyo: true, repeat: 1, transformOrigin: '2px 2px', ease: 'power2.inOut' }, t);
  tl.fromTo(halka, { scale: 0.3, opacity: 1 }, { scale: 1.8, opacity: 0, duration: 0.55, ease: 'power2.out', immediateRender: false }, t + 0.05);
}

/**
 * Giriş koreografisi: başlık kelimeleri yükselir, tuval çerçevesi çizilir, görseller yerleşir;
 * ardından dört "ortak tasarımcı" imleci sırayla işe koyulur:
 *  Gönüllü vurguyu seçip renklendirir · Eğitmen yuvarlak fotoğrafı hizalar ·
 *  Genç yapışkan nota yazar (altında Braille) · Sen düğmeye uzanırsın.
 */
function heroKur(): gsap.core.Timeline | null {
  if (!hero) return null;
  const q = (s: string) => tek(s, hero)!;
  const qq = (s: string) => hepsi(s, hero);

  const kelimeler = qq('.kelime .ic');
  const cip = q('.hero-metin > .cip');
  const sonraGelen = [...qq('.hero-metin > .h-gir:not(.cip)'), q('.oynatici')];
  const cerceveAd = q('.hero-tuval > .cerceve-ad');
  const cerceve = q('.artboard-cerceve');
  const fotoAna = q('.foto-ana'), fotoKucuk = q('.foto-kucuk'), fotoYuv = q('.foto-yuvarlak');
  const not = q('.not'), notYazi = q('.not-yazi'), bilesen = q('.bilesen');
  const vurguKutu = q('.vurgu > .secim-kutu'), renkli = q('.vurgu .renkli');
  const imGonullu = q('.imlec-gonullu'), imEgitmen = q('.imlec-egitmen'), imGenc = q('.imlec-genc'), imSen = q('.imlec-sen');
  const yuvKutu = q('.foto-yuvarlak > .secim-kutu'), yuvOlcu = q('.foto-yuvarlak > .olcu');
  const kilavuzlar = qq('.kilavuz');
  const brailleNokta = qq('.not-braille i.d');
  const cta = q('.cta-sar .btn');

  // Ölçüler, hiçbir başlangıç durumu uygulanmadan önce alınır
  const r = (el: Element) => el.getBoundingClientRect();
  const fark = (el: Element, x: number, y: number) => { const a = r(el); return { x: x - a.left, y: y - a.top }; };
  const kutuR = r(vurguKutu);
  const gBas = fark(imGonullu, kutuR.left, kutuR.top);
  const gSon = fark(imGonullu, kutuR.right, kutuR.bottom);
  const ctaR = r(cta);
  const sHedef = fark(imSen, ctaR.left + ctaR.width * 0.62, ctaR.top + ctaR.height * 0.55);

  // Yapışkan notun yazılışı: ekran okuyucular gerçek metni okur, görünen "yazılan" kopya gizlidir
  heroTemizle();
  notKlon = document.createElement('div');
  notKlon.className = 'not-yazi not-klon';
  notKlon.setAttribute('aria-hidden', 'true');
  notKlon.textContent = notYazi.textContent;
  Object.assign(notKlon.style, { left: `${notYazi.offsetLeft}px`, top: `${notYazi.offsetTop}px`, width: `${notYazi.offsetWidth}px` });
  notYazi.before(notKlon);
  const harfler = SplitText.create(notKlon, { type: 'words,chars', aria: 'none' }).chars;

  const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: () => oynaticiDurum('bitti') });

  // 1 · Başlık ve metin
  tl.from(kelimeler, { yPercent: 118, rotate: 5, transformOrigin: '0% 100%', duration: 1.05, ease: 'expo.out', stagger: 0.075 }, 0)
    .from(cip, { y: 14, opacity: 0, duration: 0.6 }, 0.05)
    .from(sonraGelen, { y: 22, opacity: 0, duration: 0.8, stagger: 0.08 }, 0.55);

  // 2 · Tuval: çerçeve çizilir, parçalar yerine oturur
  tl.from(cerceveAd, { opacity: 0, x: -10, duration: 0.5 }, 0.15)
    .fromTo(cerceve, { clipPath: 'inset(0% 100% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'power3.inOut' }, 0.15)
    .from(fotoAna, { scale: 0.55, opacity: 0, duration: 1.1, ease: 'back.out(1.3)' }, 0.45)
    .from(fotoKucuk, { scale: 0.5, opacity: 0, rotation: -12, duration: 0.9, ease: 'back.out(1.6)' }, 0.65)
    .fromTo(fotoYuv, { x: -46, y: 34, scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.8, ease: 'back.out(1.7)' }, 0.8)
    .from(not, { scale: 0.4, opacity: 0, rotation: -14, duration: 0.9, ease: 'back.out(1.8)' }, 1.0)
    .from(bilesen, { y: 12, scale: 0.85, opacity: 0, duration: 0.6, ease: 'back.out(2)' }, 1.3)
    .fromTo(notYazi, { opacity: 0 }, { opacity: 0, duration: 0 }, 0);

  // 3 · Gönüllü: "eşit yaşam"ı sürükleyerek seçer, renk soldan sağa dolar
  tl.fromTo(imGonullu, { x: gBas.x + 240, y: gBas.y - 110, opacity: 0 }, { x: gBas.x, y: gBas.y, opacity: 1, duration: 0.8 }, 1.05);
  tikla(tl, imGonullu, 1.86);
  tl.fromTo(vurguKutu, { scaleX: 0, scaleY: 0, transformOrigin: '0% 0%' }, { scaleX: 1, scaleY: 1, duration: 0.7, ease: 'power2.inOut' }, 1.92)
    .to(imGonullu, { x: gSon.x, y: gSon.y, duration: 0.7, ease: 'power2.inOut' }, 1.92)
    .fromTo(qq('.vurgu > .secim-kutu > i'), { scale: 0 }, { scale: 1, duration: 0.35, ease: 'back.out(3)', stagger: 0.04 }, 2.6)
    .fromTo(vurguKutu, { '--eo': 0 }, { '--eo': 1, duration: 0.3 }, 2.65)
    .fromTo(renkli, { backgroundPosition: '100% 0%' }, { backgroundPosition: '0% 0%', duration: 1, ease: 'power2.inOut' }, 2.55)
    .to(imGonullu, { x: 0, y: 0, duration: 0.65, ease: 'power2.out' }, 2.8);

  // 4 · Eğitmen: yuvarlak fotoğrafı seçip hizaya çeker, pembe kılavuzlar belirir
  tl.fromTo(imEgitmen, { x: 190, y: 150, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: 0.75 }, 2.4);
  tikla(tl, imEgitmen, 3.15);
  tl.fromTo(yuvKutu, { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: 0.3, ease: 'power2.out' }, 3.2)
    .fromTo(yuvOlcu, { opacity: 0, y: -6, xPercent: -50 }, { opacity: 1, y: 0, xPercent: -50, duration: 0.3 }, 3.3)
    .to(fotoYuv, { x: 0, y: 0, duration: 0.75, ease: 'power2.inOut' }, 3.4)
    .fromTo(kilavuzlar, { opacity: 0 }, { opacity: 1, duration: 0.12, stagger: 0.08 }, 3.85)
    .to(kilavuzlar, { opacity: 0, duration: 0.3 }, 4.7);

  // 5 · Genç: nota yazar, altındaki Braille noktaları kabarır
  const yaziBas = 4.1;
  const yaziBit = yaziBas + harfler.length * 0.045 + 0.1;
  tl.fromTo(imGenc, { x: -150, y: 170, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: 0.75 }, 3.45)
    .fromTo(harfler, { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: 0.045, ease: 'none' }, yaziBas)
    .set(notYazi, { opacity: 1 }, yaziBit)
    .set(notKlon, { opacity: 0 }, yaziBit)
    .fromTo(brailleNokta, { scale: 0 }, { scale: 1, duration: 0.3, ease: 'back.out(3)', stagger: 0.025 }, yaziBit);

  // 6 · Yorum pimi ve balonu
  tl.from(q('.yorum-pin'), { scale: 0, rotation: -30, transformOrigin: '0% 100%', duration: 0.55, ease: 'back.out(2.2)' }, 5.2)
    .from(q('.yorum-balon'), { opacity: 0, x: -10, scale: 0.9, transformOrigin: '0% 0%', duration: 0.5, ease: 'back.out(1.8)' }, 5.38);

  // 7 · Sen: düğmeye uzanır, düğme "basılır"
  tl.fromTo(imSen, { x: sHedef.x - 170, y: sHedef.y + 120, opacity: 0 }, { x: sHedef.x, y: sHedef.y, opacity: 1, duration: 0.8 }, 5.35);
  tikla(tl, imSen, 6.15);
  tl.call(() => cta.classList.add('dokun'), undefined, 6.2)
    .call(() => cta.classList.remove('dokun'), undefined, 7.3)
    .to(imSen, { x: 0, y: 0, duration: 0.7, ease: 'power2.inOut' }, 6.9);

  // 8 · Kısa bir "düşünme" salınımı, sonra her şey durur
  tl.to([imGonullu, imEgitmen, imGenc, imSen], {
    x: (i: number) => [7, -6, 8, -5][i],
    y: (i: number) => [-5, 6, -4, 5][i],
    duration: 0.8, ease: 'sine.inOut', yoyo: true, repeat: 1, stagger: 0.12,
  }, 7.5);

  return tl;
}

function heroYeniden() {
  if (!ctx || !hero) return;
  heroTl?.revert();
  heroTl = null;
  ctx.add(() => { heroTl = heroKur(); });
  oynaticiDurum('oynuyor');
}

oynatBtn?.addEventListener('click', () => {
  if (!hareketVar() || !ctx) return;
  if (!heroTl || heroTl.progress() === 1) { heroYeniden(); return; }
  if (heroTl.paused()) { heroTl.play(); oynaticiDurum('oynuyor'); }
  else { heroTl.pause(); oynaticiDurum('durdu'); }
});
bastanBtn?.addEventListener('click', () => { if (hareketVar()) heroYeniden(); });

/* ---------- Tuvalde fare ile derinlik (yalnız ince imleçli cihazlar) ---------- */
function paralaksKur(temizle: Temizlik) {
  const artboard = hero ? tek('.artboard', hero) : null;
  if (!hero || !artboard || !incePointer.matches) return;
  let kare = 0, px = 0, py = 0;
  const yaz = () => {
    kare = 0;
    artboard.style.setProperty('--px', px.toFixed(3));
    artboard.style.setProperty('--py', py.toFixed(3));
  };
  const hareket = (e: PointerEvent) => {
    const b = hero.getBoundingClientRect();
    px = ((e.clientX - b.left) / b.width - 0.5) * 2;
    py = ((e.clientY - b.top) / b.height - 0.5) * 2;
    if (!kare) kare = requestAnimationFrame(yaz);
  };
  const birak = () => { px = 0; py = 0; if (!kare) kare = requestAnimationFrame(yaz); };
  hero.addEventListener('pointermove', hareket);
  hero.addEventListener('pointerleave', birak);
  temizle.push(() => {
    hero.removeEventListener('pointermove', hareket);
    hero.removeEventListener('pointerleave', birak);
    cancelAnimationFrame(kare);
    artboard.style.removeProperty('--px');
    artboard.style.removeProperty('--py');
  });
}

/* ---------- Sayaçlar: rakam tamburları döner (ekran okuyucu sayıyı tek seferde duyar) ---------- */
function sayaclarKur(temizle: Temizlik) {
  const sayaclar = hepsi('[data-sayac]');
  if (!sayaclar.length) return;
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
  const tl = gsap.timeline({ scrollTrigger: { trigger: '.sayilar', start: 'top 88%', once: true } });
  seritler.forEach(({ el, adet, sira }, i) => {
    if (adet < 2) return;
    tl.fromTo(el, { yPercent: 0 }, { yPercent: -((adet - 1) / adet) * 100, duration: 1.5 + sira * 0.15, ease: 'power3.inOut' }, (i % 3) * 0.05);
  });
  temizle.push(() => sayaclar.forEach((s) => { s.textContent = s.dataset.sayac || ''; }));
}

/* ---------- Bölüm başlıkları: satırlar maskenin altından yükselir ---------- */
function basliklarKur() {
  hepsi('[data-satir]').forEach((h) => {
    SplitText.create(h, {
      type: 'lines',
      mask: 'lines',
      linesClass: 'satir',
      aria: 'auto',
      autoSplit: true,
      onSplit: (s) => gsap.from(s.lines, {
        yPercent: 108, duration: 1, ease: 'expo.out', stagger: 0.09,
        scrollTrigger: { trigger: h, start: 'top 88%', once: true },
      }),
    });
  });
}

/* ---------- Çalışma alanları: her çerçeve tasarım aracındaki gibi sol üstten çizilir ---------- */
function bentoKur() {
  const izgara = tek('.bento');
  if (!izgara) return;
  const ir = izgara.getBoundingClientRect();
  hepsi(':scope > li', izgara).forEach((li) => {
    const kutu = tek('.bento-kutu', li), ad = tek('.cerceve-ad', li), secim = tek('.cerceve-kap > .secim-kutu', li);
    if (!kutu || !ad || !secim) return;
    const icerik = hepsi(':scope > *', kutu);
    const g = Math.max(0, (li.getBoundingClientRect().left - ir.left) / Math.max(ir.width, 1)) * 0.35;
    gsap.timeline({ scrollTrigger: { trigger: li, start: 'top 90%', once: true } })
      .from(ad, { opacity: 0, x: -10, duration: 0.45, ease: 'power2.out' }, g)
      .fromTo(secim, { opacity: 1, scaleX: 0, scaleY: 0, transformOrigin: '0% 0%' }, { scaleX: 1, scaleY: 1, duration: 0.75, ease: 'power3.inOut' }, g + 0.05)
      .fromTo(kutu, { clipPath: 'inset(0% 100% 100% 0% round 24px)' }, { clipPath: 'inset(0% 0% 0% 0% round 24px)', duration: 0.75, ease: 'power3.inOut' }, g + 0.05)
      .from(icerik, { opacity: 0, y: 16, duration: 0.6, ease: 'power3.out', stagger: 0.05 }, g + 0.45)
      .to(secim, { opacity: 0, duration: 0.35, ease: 'power1.out' }, g + 1.05)
      .set([kutu, secim, ...icerik], { clearProps: 'clipPath,opacity,transform' });
  });
}

/* ---------- Eurodesk: prototip akışı, kartlar ve bağlantı çizgileri sırayla ---------- */
function akisKur() {
  const akis = tek('.akis');
  if (!akis) return;
  const tl = gsap.timeline({ scrollTrigger: { trigger: akis, start: 'top 78%', once: true } });
  hepsi('.akis-adim', akis).forEach((a, i) => {
    const t = i * 0.85;
    const ad = tek('.cerceve-ad', a), kart = tek('.akis-kart', a), avatar = tek('.akis-avatar', a), noodle = tek('.noodle', a);
    if (ad) tl.from(ad, { opacity: 0, x: -8, duration: 0.35, ease: 'power2.out' }, t);
    if (kart) tl.from(kart, { opacity: 0, y: 26, scale: 0.94, duration: 0.6, ease: 'back.out(1.6)' }, t + 0.05);
    if (avatar) tl.from(avatar, { scale: 0, rotation: -40, duration: 0.5, ease: 'back.out(2.4)' }, t + 0.2);
    if (noodle) {
      tl.fromTo(a, { '--nd': 0, '--na': 0 }, { '--nd': 1, duration: 0.2 }, t + 0.45)
        .fromTo(noodle, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.45, ease: 'power2.inOut' }, t + 0.5)
        .to(a, { '--na': 1, duration: 0.2 }, t + 0.9);
    }
  });
}

/* ---------- Projeler: üstüne yenisi geldikçe alttaki kart geri çekilir ---------- */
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

/* ---------- Haber ve blog kartlarında imleci izleyen "Oku" etiketi ---------- */
function okuImleciKur(temizle: Temizlik) {
  const alan = tek('[data-oku-alan]');
  const etiket = alan ? tek('.oku-imleci', alan) : null;
  if (!alan || !etiket || !incePointer.matches) return;
  gsap.set(etiket, { opacity: 0, scale: 0.6 });
  const x = gsap.quickTo(etiket, 'x', { duration: 0.35, ease: 'power3' });
  const y = gsap.quickTo(etiket, 'y', { duration: 0.35, ease: 'power3' });
  const gorunur = gsap.to(etiket, { opacity: 1, scale: 1, duration: 0.22, ease: 'power2.out', paused: true });
  let acik = false;
  const hareket = (e: PointerEvent) => {
    const kart = (e.target as Element | null)?.closest?.('.haber-satir, .blog-kart');
    if (kart && !acik) { x(e.clientX + 16, e.clientX + 16); y(e.clientY + 18, e.clientY + 18); }
    else { x(e.clientX + 16); y(e.clientY + 18); }
    if (!!kart !== acik) { acik = !!kart; if (acik) gorunur.play(); else gorunur.reverse(); }
  };
  const gizle = () => { if (acik) { acik = false; gorunur.reverse(); } };
  alan.addEventListener('pointermove', hareket);
  alan.addEventListener('pointerleave', gizle);
  addEventListener('scroll', gizle, { passive: true });
  temizle.push(() => {
    alan.removeEventListener('pointermove', hareket);
    alan.removeEventListener('pointerleave', gizle);
    removeEventListener('scroll', gizle);
  });
}

/* ---------- Çağrı kutusu: "Sen de katıl" imleci fareni izler ---------- */
function cagriKur(temizle: Temizlik) {
  const cagri = tek('[data-cagri]');
  const im = cagri ? tek('.cagri-imlec', cagri) : null;
  if (!cagri || !im || !incePointer.matches) return;
  const x = gsap.quickTo(im, 'x', { duration: 0.55, ease: 'power3' });
  const y = gsap.quickTo(im, 'y', { duration: 0.55, ease: 'power3' });
  const hareket = (e: PointerEvent) => {
    const c = cagri.getBoundingClientRect();
    x(e.clientX - c.left - im.offsetLeft + 8);
    y(e.clientY - c.top - im.offsetTop + 8);
  };
  const birak = () => { x(0); y(0); };
  cagri.addEventListener('pointermove', hareket);
  cagri.addEventListener('pointerleave', birak);
  temizle.push(() => {
    cagri.removeEventListener('pointermove', hareket);
    cagri.removeEventListener('pointerleave', birak);
  });
}

function hareketiKur(giris: boolean) {
  if (ctx) return;
  const temizle: Temizlik = [];
  ctx = gsap.context(() => {
    if (hero) {
      if (giris) { heroTl = heroKur(); oynaticiDurum('oynuyor'); }
      else oynaticiDurum('bitti');
      hero.classList.add('hazir');
      paralaksKur(temizle);
    }
    sayaclarKur(temizle);
    basliklarKur();
    bentoKur();
    akisKur();
    projelerKur(temizle);
    okuImleciKur(temizle);
    cagriKur(temizle);
    return () => {
      temizle.forEach((f) => f());
      heroTemizle();
      heroTl = null;
    };
  });
}

function hareketiKaldir() {
  ctx?.revert();
  ctx = null;
  if (hero) delete hero.dataset.durum;
}

document.addEventListener('kged:hareket', (e) => {
  hareketiKaldir();
  if ((e as CustomEvent<{ acik?: boolean }>).detail?.acik) hareketiKur(false);
});
// Yazı boyutu gibi ayarlar sayfa yüksekliğini değiştirir
document.addEventListener('kged:ayar', () => { if (ctx) ScrollTrigger.refresh(); });

async function baslat() {
  if (!hareketVar()) return;
  // Başlık yazı tipi yüklenmeden ölçüm alınırsa imleçler yanlış yere gider
  await Promise.race([document.fonts?.ready ?? Promise.resolve(), bekle(600)]);
  if (!hareketVar() || ctx) return;
  // Yedek CSS gösterimi (2,5 sn) içeriği açmaya başladıysa girişi yeniden oynatma.
  // Saat yerine görünürlüğe bakılır: sunucu yavaşsa yedek sayaç da geç başlar.
  const ornek = hero?.querySelector<HTMLElement>('.h-gir');
  const gec = ornek ? parseFloat(getComputedStyle(ornek).opacity) > 0.05 : true;
  const asagida = hero ? scrollY > hero.offsetHeight * 0.6 : true;
  hareketiKur(!gec && !asagida);
}
baslat();
