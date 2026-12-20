const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Kök göreli bir adresi sitenin base yoluna göre düzeltir. */
export function url(path?: string | null): string {
  if (!path) return '';
  if (/^(https?:|mailto:|tel:|#)/.test(path)) return path;
  return BASE + (path.startsWith('/') ? path : '/' + path);
}

const fmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
export const tarih = (d: Date) => fmt.format(d);
export const isoTarih = (d: Date) => d.toISOString().slice(0, 10);

const TR: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', '&': '' };
export function slugify(s: string) {
  return s.toLocaleLowerCase('tr-TR').replace(/[çğıöşü&]/g, (c) => TR[c]).normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Markdown gövdesinden kısa özet çıkarır. */
export function ozet(text: string | undefined, n = 180) {
  if (!text) return '';
  const t = text.replace(/<[^>]+>/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#*_>`|-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t;
}
