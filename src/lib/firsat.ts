// SALTO-YOUTH Avrupa Eğitim Takvimi'nden (scripts/salto.mjs) her gün çekilen fırsatlar.
import salto from '../data/salto.json';
import { bugunTR, kalanGun, kalanMetni } from './gun';

export { bugunTR, kalanGun, kalanMetni };

export type Firsat = {
  id: string;
  baslik: string;
  url: string;
  tur: string;
  baslangic?: string;
  bitis?: string;
  yer?: string;
  ulke?: string;
  sonBasvuru?: string;
  katilimcilar?: string;
  ozet?: string;
  dil?: string;
  kimler?: string;
  ucret?: string;
  erisilebilir?: boolean;
};

export const TURLER: Record<string, { ad: string; renk: string; ikon: string }> = {
  'egitim-kursu': { ad: 'Eğitim kursu', renk: 'mor', ikon: 'education' },
  seminer: { ad: 'Seminer', renk: 'mavi', ikon: 'users' },
  konferans: { ad: 'Konferans', renk: 'turuncu', ikon: 'landmark' },
  ortaklik: { ad: 'Ortaklık kurma', renk: 'yesil', ikon: 'handshake' },
  'calisma-ziyareti': { ad: 'Çalışma ziyareti', renk: 'pembe', ikon: 'plane' },
  ag: { ad: 'Ağ etkinliği', renk: 'sari', ikon: 'link' },
  cevrimici: { ad: 'Çevrim içi eğitim', renk: 'sari', ikon: 'idea' },
  degerlendirme: { ad: 'Değerlendirme', renk: 'mavi', ikon: 'check' },
  diger: { ad: 'Diğer', renk: 'mavi', ikon: 'sparkles' },
};
export const tur = (k: string) => TURLER[k] ?? TURLER.diger;

/** Son başvuru günü (Türkiye saatiyle) geçmemiş fırsatlar, en yakın son tarih önce. */
export function acikFirsatlar(bugun: string = bugunTR()): Firsat[] {
  const t = (salto.firsatlar as Firsat[]).filter((f) => f.sonBasvuru && f.sonBasvuru >= bugun);
  return t.sort((a, b) => (a.sonBasvuru ?? '9999').localeCompare(b.sonBasvuru ?? '9999'));
}

const ay = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
const ayKisa = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long' });
export const trTarih = (s?: string) => (s ? ay.format(new Date(s + 'T12:00:00')) : '');
/** Yıl bu yılsa yazmadan kısa tarih: "21 Aralık" ya da "5 Ocak 2027". */
export function kisaTarih(s?: string, bugun: string = bugunTR()) {
  if (!s) return '';
  return s.slice(0, 4) === bugun.slice(0, 4) ? ayKisa.format(new Date(s + 'T12:00:00')) : trTarih(s);
}
export function tarihAraligi(a?: string, b?: string) {
  if (!a) return '';
  // Bitiş başlangıçtan önceyse (düzenleyicinin yazım hatası) yalnız başlangıcı göster
  if (!b || b <= a) return trTarih(a);
  const A = new Date(a + 'T12:00:00'), B = new Date(b + 'T12:00:00');
  if (A.getFullYear() === B.getFullYear()) {
    if (A.getMonth() === B.getMonth()) return `${A.getDate()}–${ay.format(B)}`;
    return `${ayKisa.format(A)} – ${ay.format(B)}`;
  }
  return `${ay.format(A)} – ${ay.format(B)}`;
}

export const saltoGuncelleme: string | null = salto.guncelleme;
export const saltoKaynak: string = salto.kaynak;
