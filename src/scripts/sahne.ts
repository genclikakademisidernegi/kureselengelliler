// Site geneli sahne: yumuşak kaydırma (Lenis), sayfalar arası perde geçişi ve imleç halkası.
// Üçü de yalnızca hareket açıkken çalışır. "Animasyonları durdur" ya da işletim sisteminin
// "hareketi azalt" tercihi seçiliyse hiçbiri kurulmaz; sayfa açıkken seçilirse hemen kaldırılır.
// Klavye ile kaydırma (ok tuşları, boşluk, Page Down) her zaman tarayıcının kendi davranışıdır.
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

const html = document.documentElement;
const hareketVar = () => !html.classList.contains('hareketsiz');
const oturum = {
  koy: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* depolama kapalı */ } },
  sil: (k: string) => { try { sessionStorage.removeItem(k); } catch { /* depolama kapalı */ } },
};

/* ---------------- Yumuşak kaydırma ---------------- */
let lenis: Lenis | null = null;
const aboneler = new Set<(l: Lenis | null) => void>();

/** Kaydırıcı kurulunca ya da kaldırılınca haber verir (ör. ScrollTrigger eşitlemesi için). */
export function kaydiriciDinle(f: (l: Lenis | null) => void) {
  aboneler.add(f);
  f(lenis);
}
export const kaydirici = () => lenis;

function lenisKur() {
  if (lenis || !hareketVar()) return;
  lenis = new Lenis({
    autoRaf: true,
    lerp: 0.1,
    allowNestedScroll: true,
    stopInertiaOnNavigate: true,
    prevent: (n) => !!n.closest?.('dialog, .tid-pencere, [data-lenis-prevent]'),
  });
  aboneler.forEach((f) => f(lenis));
}
function lenisKaldir() {
  if (!lenis) return;
  lenis.destroy();
  lenis = null;
  aboneler.forEach((f) => f(null));
}

/* ---------------- Perde: sayfalar arasında sütunlu geçiş ----------------
   Bağlantıya basınca sütunlar aşağıdan yükselip sayfayı kapatır, ardından yeni sayfaya gidilir.
   Yeni sayfa ilk çizimde perdenin arkasında açılır (html.perde-giris, başlıktaki küçük betik)
   ve perde CSS animasyonuyla kendiliğinden kalkar: betik yüklenmese de sayfa açılır. */
const perde = document.querySelector<HTMLElement>('[data-perde]');
const perdeYazi = perde?.querySelector<HTMLElement>('[data-perde-yazi]');
const KAPANMA = 620; // ms, CSS'teki kapanma süresi + son sütunun gecikmesi
let gidiliyor = false;

function perdeTemizle() {
  html.classList.remove('perde-giris');
}
if (html.classList.contains('perde-giris')) {
  perde?.querySelector('i:last-of-type')?.addEventListener('animationend', perdeTemizle, { once: true });
  setTimeout(perdeTemizle, 1800);
}

function sayfaAdresi(a: HTMLAnchorElement): URL | null {
  if ((a.target && a.target !== '_self') || a.hasAttribute('download') || a.hasAttribute('data-perde-yok')) return null;
  let u: URL;
  try { u = new URL(a.href, location.href); } catch { return null; }
  if (u.origin !== location.origin || !/^https?:$/.test(u.protocol)) return null;
  // Aynı sayfadaki çapa bağlantıları (#…) tarayıcıya kalsın
  if (u.pathname === location.pathname && u.search === location.search) return null;
  // Yalnızca sayfalar: PDF, görsel gibi dosyalarda perde kapanıp kalmasın
  if (!/(\/|\.html?)$/.test(u.pathname)) return null;
  return u;
}

// Perdede gidilen sayfanın adı yazar: önce açıkça verilen ad, sonra kart başlığı, bağlantı metni, en son görselin adı.
// innerText satır kırılımlarını boşluğa çevirir (textContent "GirişimciEngelliler" gibi sözcükleri yapıştırır);
// ama gizli bir öğede boş döner, o zaman textContent'e düşülür.
function baglantiAdi(a: HTMLAnchorElement) {
  const baslik = a.querySelector<HTMLElement>('h2, h3, b');
  const adaylar = [a.dataset.perdeAd, baslik?.innerText, baslik?.textContent, a.innerText, a.textContent, a.querySelector('img')?.alt];
  const ad = adaylar.map((s) => (s ?? '').replace(/\s+/g, ' ').trim()).find(Boolean) ?? '';
  if (ad.length <= 42) return ad;
  // Uzun başlıklar sözcük ortasından değil, son tam sözcükten kısalır
  const kes = ad.slice(0, 41);
  const bosluk = kes.lastIndexOf(' ');
  return `${(bosluk > 20 ? kes.slice(0, bosluk) : kes).replace(/[\s\-–—:;,.·/]+$/, '')}…`;
}

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (!hareketVar() || !perde || gidiliyor) return;
  const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
  const u = a ? sayfaAdresi(a) : null;
  if (!a || !u) return;
  e.preventDefault();
  gidiliyor = true;
  const ad = baglantiAdi(a);
  if (perdeYazi) perdeYazi.textContent = ad;
  oturum.koy('perde', String(Date.now()));
  oturum.koy('perde-yazi', ad);
  html.classList.remove('perde-giris');
  html.classList.add('perde-kapan');
  lenis?.stop();
  setTimeout(() => { location.href = u.href; }, KAPANMA);
  // Gezinme gerçekleşmezse (bağlantı iptal edildi, ağ yok) perdeyi geri aç
  setTimeout(perdeyiGeriAc, KAPANMA + 5000);
});

function perdeyiGeriAc() {
  gidiliyor = false;
  html.classList.remove('perde-kapan', 'perde-giris');
  lenis?.start();
}
// Geri/ileri ile önbellekten dönülürse sayfa perde kapalı hâlde kalmasın
addEventListener('pageshow', (e) => { if (e.persisted) perdeyiGeriAc(); });

/* ---------------- İmleç halkası ----------------
   Yalnızca fareli cihazlarda; sistemin imleci hep görünür kalır, halka yalnızca süstür.
   Büyük imleç ya da yüksek kontrast açıkken CSS gizler. [data-imlec="Oku"] üzerinde etiket gösterir. */
const ince = matchMedia('(hover: hover) and (pointer: fine)');
let halkaKaldir: (() => void) | null = null;

function halkaKur() {
  if (halkaKaldir || !ince.matches || !hareketVar()) return;
  const halka = document.createElement('div');
  halka.className = 'imlec-halka';
  halka.setAttribute('aria-hidden', 'true');
  const etiket = document.createElement('span');
  halka.append(etiket);
  document.body.append(halka);

  let x = 0, y = 0, hx = 0, hy = 0, kare = 0, gorunur = false;
  const ciz = () => {
    hx += (x - hx) * 0.22;
    hy += (y - hy) * 0.22;
    halka.style.transform = `translate3d(${hx.toFixed(1)}px, ${hy.toFixed(1)}px, 0)`;
    kare = Math.abs(x - hx) + Math.abs(y - hy) > 0.2 ? requestAnimationFrame(ciz) : 0;
  };
  const hareket = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    if (!gorunur) { hx = x; hy = y; gorunur = true; halka.classList.add('gorunur'); }
    const hedef = (e.target as Element | null)?.closest?.('a, button, label, select, summary, input, [data-imlec]');
    const ad = hedef?.closest<HTMLElement>('[data-imlec]')?.dataset.imlec ?? '';
    halka.classList.toggle('uzerinde', !!hedef);
    halka.classList.toggle('etiketli', !!ad);
    if (etiket.textContent !== ad) etiket.textContent = ad;
    if (!kare) kare = requestAnimationFrame(ciz);
  };
  const cik = (e: MouseEvent) => { if (!e.relatedTarget) { gorunur = false; halka.classList.remove('gorunur'); } };
  const bas = () => halka.classList.add('basili');
  const birak = () => halka.classList.remove('basili');
  addEventListener('pointermove', hareket, { passive: true });
  addEventListener('pointerdown', bas, { passive: true });
  addEventListener('pointerup', birak, { passive: true });
  document.addEventListener('mouseout', cik);
  halkaKaldir = () => {
    removeEventListener('pointermove', hareket);
    removeEventListener('pointerdown', bas);
    removeEventListener('pointerup', birak);
    document.removeEventListener('mouseout', cik);
    cancelAnimationFrame(kare);
    halka.remove();
    halkaKaldir = null;
  };
}

/* ---------------- Hareket ayarı değişince ---------------- */
function kur() { lenisKur(); halkaKur(); }
function kaldir() { lenisKaldir(); halkaKaldir?.(); }
document.addEventListener('kged:hareket', (e) => ((e as CustomEvent<{ acik?: boolean }>).detail?.acik ? kur() : kaldir()));
ince.addEventListener?.('change', () => { halkaKaldir?.(); if (hareketVar()) halkaKur(); });
kur();
