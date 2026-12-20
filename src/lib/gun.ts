// Son başvuru hesapları Türkiye takvim gününe göre yapılır. Böylece sayfa GitHub'da (UTC)
// derlense de, ziyaretçi başka bir saat diliminde olsa da "kaç gün kaldı" hep aynı çıkar.
// Bu dosya hem derlemede hem tarayıcıda kullanılır; veri dosyası içe aktarmaz.

const trTakvim = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
});

/** Türkiye saatine göre bugünün tarihi (YYYY-AA-GG). */
export function bugunTR(an: Date = new Date()): string {
  const p = Object.fromEntries(trTakvim.formatToParts(an).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

const gunNo = (s: string) => {
  const [y, a, g] = s.split('-').map(Number);
  return Date.UTC(y, a - 1, g) / 86400000;
};

/** Son başvuru gününe kalan takvim günü: 0 = son gün bugün, eksi = süresi geçmiş. */
export function kalanGun(son?: string, bugun: string = bugunTR()): number | null {
  return son ? gunNo(son) - gunNo(bugun) : null;
}

export function kalanMetni(n: number): string {
  if (n <= 0) return 'Son gün bugün';
  if (n === 1) return 'Son gün yarın';
  return `${n} gün kaldı`;
}
