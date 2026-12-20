// Sitenin menü ağacı. Henüz içeriği olmayan sayfalar /kurumsal/... altında "hazırlanıyor" sayfası olarak üretilir.
export type Baglanti = { baslik: string; href: string; aciklama?: string; hazir?: boolean };
export type Grup = { baslik: string; ikon: string; renk: string; ozet: string; ogeler: Baglanti[] };

export const blogUrl = '/blog/'; // İleride: https://blog.girisimciengelli.org.tr

export const hakkimizda: Baglanti = {
  baslik: 'Hakkımızda',
  href: '/hakkinda/',
  hazir: true,
  aciklama: '2013’ten beri engelli bireylerin toplumsal yaşama tam katılımı için çalışıyoruz.',
};

export const kurumsal: Grup[] = [
  {
    baslik: 'Kurumsal Kimlik', ikon: 'compass', renk: 'mor', ozet: 'Bizi biz yapan değerler',
    ogeler: [
      { baslik: 'Misyon', href: '/kurumsal/kurumsal-kimlik/misyon/' },
      { baslik: 'Vizyon', href: '/kurumsal/kurumsal-kimlik/vizyon/' },
      { baslik: 'Değerlerimiz', href: '/kurumsal/kurumsal-kimlik/degerlerimiz/' },
      { baslik: 'Çalışma İlkelerimiz', href: '/kurumsal/kurumsal-kimlik/calisma-ilkelerimiz/' },
    ],
  },
  {
    baslik: 'Yönetim ve Organizasyon', ikon: 'users', renk: 'mavi', ozet: 'Derneği yürüten ekip',
    ogeler: [
      { baslik: 'Yönetim Kurulu', href: '/yonetim-kurulu/', hazir: true },
      { baslik: 'Ekibimiz', href: '/ekibimiz/', hazir: true },
      { baslik: 'Organizasyon Yapısı', href: '/kurumsal/yonetim-ve-organizasyon/organizasyon-yapisi/' },
      { baslik: 'Temsilcilikler / Çalışma Ekipleri', href: '/kurumsal/yonetim-ve-organizasyon/temsilcilikler-calisma-ekipleri/' },
    ],
  },
  {
    baslik: 'Akreditasyonlar ve Yetkinlikler', ikon: 'award', renk: 'turuncu', ozet: 'Avrupa ağlarındaki yerimiz',
    ogeler: [
      { baslik: 'Erasmus+ Gençlik Akreditasyonu', href: '/kurumsal/akreditasyonlar/erasmus-genclik-akreditasyonu/' },
      { baslik: 'Eurodesk Temas Noktası', href: '/kurumsal/akreditasyonlar/eurodesk-temas-noktasi/' },
      { baslik: 'ESC Kalite Sertifikası', href: '/kurumsal/akreditasyonlar/esc-kalite-sertifikasi/' },
    ],
  },
  {
    baslik: 'Stratejik Belgeler', ikon: 'target', renk: 'yesil', ozet: 'Yol haritamız ve politikalarımız',
    ogeler: [
      { baslik: 'Stratejik Plan', href: '/kurumsal/stratejik-belgeler/stratejik-plan/' },
      { baslik: 'Gençlik Politikası', href: '/kurumsal/stratejik-belgeler/genclik-politikasi/' },
      { baslik: 'Erişilebilirlik Politikası', href: '/kurumsal/stratejik-belgeler/erisilebilirlik-politikasi/' },
      { baslik: 'Gönüllülük Politikası', href: '/kurumsal/stratejik-belgeler/gonulluluk-politikasi/' },
      { baslik: 'Diğer Kurumsal Politikalar', href: '/kurumsal/stratejik-belgeler/diger-kurumsal-politikalar/' },
    ],
  },
  {
    baslik: 'Şeffaflık', ikon: 'shield', renk: 'pembe', ozet: 'Açık ve hesap verebilir yönetim',
    ogeler: [
      { baslik: 'Faaliyet Raporları', href: '/kurumsal/seffaflik/faaliyet-raporlari/' },
      { baslik: 'Kurumsal Belgeler', href: '/kurumsal/seffaflik/kurumsal-belgeler/' },
      { baslik: 'Mali / İdari Belgeler', href: '/kurumsal/seffaflik/mali-idari-belgeler/' },
    ],
  },
];

/** Hazırlanıyor sayfalarında gösterilecek, sitede zaten var olan ilgili içerikler. */
export const ilgili: Record<string, Baglanti[]> = {
  '/kurumsal/seffaflik/kurumsal-belgeler/': [{ baslik: 'Tüzüğümüz', href: '/tuzugumuz/' }],
  '/kurumsal/stratejik-belgeler/diger-kurumsal-politikalar/': [
    { baslik: 'KVKK Metni', href: '/kvkk-metni/' },
    { baslik: 'Gizlilik Politikası', href: '/gizlilik-politikasi/' },
    { baslik: 'Çerez Politikası', href: '/cerez-politikasi/' },
    { baslik: 'Kullanım Koşulları', href: '/kullanim-kosullari/' },
  ],
  '/kurumsal/akreditasyonlar/eurodesk-temas-noktasi/': [{ baslik: 'Eurodesk bölümü', href: '/eurodesk/' }],
  '/kurumsal/akreditasyonlar/esc-kalite-sertifikasi/': [{ baslik: 'Haber: KGED ESC Kalite Sertifikası Eğitimi’nde', href: '/kged-esc-kalite-sertifikasi-egitiminde/' }],
  '/kurumsal/kurumsal-kimlik/misyon/': [{ baslik: 'Hakkımızda', href: '/hakkinda/' }, { baslik: 'Başkanın Mesajı', href: '/baskanin-mesaji/' }],
  '/kurumsal/kurumsal-kimlik/vizyon/': [{ baslik: 'Hakkımızda', href: '/hakkinda/' }, { baslik: 'Başkanın Mesajı', href: '/baskanin-mesaji/' }],
  '/kurumsal/stratejik-belgeler/erisilebilirlik-politikasi/': [{ baslik: 'Bu sitenin erişilebilirlik özellikleri', href: '/#erisilebilirlik' }],
};

export const anaMenu = [
  { baslik: 'Ana Sayfa', href: '/' },
  { baslik: 'Kurumsal', mega: true },
  { baslik: 'Projeler', href: '/projeler/' },
  { baslik: 'Avrupa Fırsatları', href: '/avrupa-firsatlari/' },
  { baslik: 'Eurodesk', href: '/eurodesk/' },
  { baslik: 'Hak Rehberi', href: '/engelli-haklari-rehberi/' },
  { baslik: 'Blog', href: blogUrl },
  { baslik: 'Haberler', href: '/haberler/' },
  { baslik: 'İletişim', href: '/iletisim/' },
] as const;

/** Engelli Hakları Rehberi başlıkları (içerik hazırlanıyor). */
export const rehberKonulari = [
  { id: 'egitim', kisa: 'Eğitim', baslik: 'Eğitim', ikon: 'education', renk: 'mor', ozet: 'Özel eğitim, kaynaştırma ve Rehberlik ve Araştırma Merkezi (RAM) süreçleri.' },
  { id: 'saglik', kisa: 'Sağlık', baslik: 'Sağlık ve Rehabilitasyon', ikon: 'health', renk: 'pembe', ozet: 'Sağlık kurulu raporu, tıbbi cihaz ve rehabilitasyon hizmetlerine erişim.' },
  { id: 'istihdam', kisa: 'İstihdam', baslik: 'İstihdam', ikon: 'work', renk: 'mavi', ozet: 'Kamuda ve özel sektörde engelli istihdamı, EKPSS ve iş arama.' },
  { id: 'sosyal-destek', kisa: 'Sosyal destek', baslik: 'Sosyal Destekler', ikon: 'support', renk: 'yesil', ozet: 'Engelli aylığı, evde bakım desteği ve sosyal yardımlar.' },
  { id: 'erisilebilirlik', kisa: 'Ulaşım', baslik: 'Erişilebilirlik ve Ulaşım', ikon: 'bus', renk: 'turuncu', ozet: 'Toplu taşıma hakları, erişilebilir yapılar ve engelli kimlik kartı.' },
  { id: 'mali-haklar', kisa: 'Mali haklar', baslik: 'Vergi ve Mali Haklar', ikon: 'receipt', renk: 'sari', ozet: 'Vergi indirimi, ÖTV muafiyeti ve diğer mali haklar.' },
];

/** Tüm "hazırlanıyor" sayfaları (getStaticPaths için). */
export function hazirlanan() {
  return kurumsal.flatMap((g) => g.ogeler.filter((o) => !o.hazir).map((o) => ({ ...o, grup: g })));
}

/** İç sayfa başlıklarında gösterilen simge. `vt`, ana sayfadaki aynı simgeyle sayfa geçişinde birleşir. */
export const sayfaIkonlari: Record<string, { ikon: string; renk: string; vt?: string }> = {
  '/avrupa-firsatlari/': { ikon: 'globe', renk: 'mor', vt: 'ikon-firsat' },
  '/projeler/': { ikon: 'rocket', renk: 'yesil', vt: 'ikon-proje' },
  '/engelli-haklari-rehberi/': { ikon: 'scale', renk: 'turuncu', vt: 'ikon-rehber' },
  '/ekibimiz/': { ikon: 'users', renk: 'mavi', vt: 'ikon-ekip' },
  '/eurodesk/': { ikon: 'compass', renk: 'sari', vt: 'ikon-eurodesk' },
  '/blog/': { ikon: 'pen', renk: 'pembe', vt: 'ikon-blog' },
  '/haberler/': { ikon: 'news', renk: 'mavi' },
  '/iletisim/': { ikon: 'mail', renk: 'pembe' },
  '/kurumsal/': { ikon: 'building', renk: 'mor' },
  '/hakkinda/': { ikon: 'info', renk: 'sari' },
  '/yonetim-kurulu/': { ikon: 'users', renk: 'mor' },
  '/kurumsal-ortaklarimiz/': { ikon: 'handshake', renk: 'turuncu' },
  '/uye-ol/': { ikon: 'idcard', renk: 'yesil' },
  '/proje-basvuru/': { ikon: 'idea', renk: 'sari' },
};

export function sayfaIkonu(yol: string): { ikon: string; renk: string; vt?: string } {
  if (sayfaIkonlari[yol]) return sayfaIkonlari[yol];
  if (yol.startsWith('/haberler/') || yol.startsWith('/kategori/')) return { ikon: 'news', renk: 'mavi' };
  for (const g of kurumsal) if (g.ogeler.some((o) => o.href === yol)) return { ikon: g.ikon, renk: g.renk };
  return { ikon: 'file', renk: 'mor' };
}
