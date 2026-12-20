// Fırsat listeleri için tarayıcı tarafı: sayfa derlendikten sonra geçen günleri hesaba katar.
import { bugunTR, kalanGun, kalanMetni } from './gun';

/**
 * Kartlardaki "kalan gün" yazısını bugüne göre tazeler, son başvurusu geçmiş kartları kaldırır
 * ve kart kaldırıldıysa süzgeç düğmelerindeki sayıları düzeltir.
 */
export function firsatlariTazele(kutu: HTMLElement) {
  const bugun = bugunTR();
  let kaldirildi = false;
  kutu.querySelectorAll<HTMLElement>('.firsat').forEach((k) => {
    const n = kalanGun(k.dataset.son, bugun);
    if (n === null) return;
    if (n < 0) { k.remove(); kaldirildi = true; return; }
    const yazi = k.querySelector('[data-kalan]');
    if (yazi) yazi.textContent = kalanMetni(n);
    yazi?.parentElement?.classList.toggle('acil', n <= 7);
  });
  if (!kaldirildi) return;
  const kartlar = [...kutu.querySelectorAll<HTMLElement>('.firsat')];
  kutu.querySelectorAll<HTMLElement>('[data-filtre]').forEach((b) => {
    const tur = b.dataset.filtre;
    const adet = b.querySelector('.adet');
    if (adet) adet.textContent = String(kartlar.filter((k) => !tur || k.dataset.tur === tur).length);
  });
  const erisim = kutu.querySelector('[data-erisim-filtre] .adet');
  if (erisim) erisim.textContent = String(kartlar.filter((k) => k.hasAttribute('data-erisilebilir')).length);
}
