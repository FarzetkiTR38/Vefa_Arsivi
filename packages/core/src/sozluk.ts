// İl, kurum ve rütbe sözlükleri. Tanınmayan değer uydurulmaz: null döner, ham hâli korunur.
import { adBicimi, anahtar, temizle } from "./metin.ts";

/** Plaka sırasıyla 81 il. */
export const ILLER = (
  "Adana,Adıyaman,Afyonkarahisar,Ağrı,Amasya,Ankara,Antalya,Artvin,Aydın,Balıkesir,Bilecik,Bingöl,Bitlis,Bolu," +
  "Burdur,Bursa,Çanakkale,Çankırı,Çorum,Denizli,Diyarbakır,Edirne,Elazığ,Erzincan,Erzurum,Eskişehir,Gaziantep," +
  "Giresun,Gümüşhane,Hakkari,Hatay,Isparta,Mersin,İstanbul,İzmir,Kars,Kastamonu,Kayseri,Kırklareli,Kırşehir," +
  "Kocaeli,Konya,Kütahya,Malatya,Manisa,Kahramanmaraş,Mardin,Muğla,Muş,Nevşehir,Niğde,Ordu,Rize,Sakarya,Samsun," +
  "Siirt,Sinop,Sivas,Tekirdağ,Tokat,Trabzon,Tunceli,Şanlıurfa,Uşak,Van,Yozgat,Zonguldak,Aksaray,Bayburt,Karaman," +
  "Kırıkkale,Batman,Şırnak,Bartın,Ardahan,Iğdır,Yalova,Karabük,Kilis,Osmaniye,Düzce"
).split(",");

const IL_TAKMA: Record<string, string> = {
  afyon: "Afyonkarahisar",
  icel: "Mersin",
  maras: "Kahramanmaraş",
  "k maras": "Kahramanmaraş",
  urfa: "Şanlıurfa",
  "s urfa": "Şanlıurfa",
  antep: "Gaziantep",
  "g antep": "Gaziantep",
  izmit: "Kocaeli",
  adapazari: "Sakarya",
  antakya: "Hatay",
};

const IL_ANAHTAR = new Map([...ILLER.map((il) => [anahtar(il), il] as const), ...Object.entries(IL_TAKMA)]);

export function ilBul(ham: string): string | null {
  return IL_ANAHTAR.get(anahtar(ham).replace(/ (ili|valiligi)$/, "")) ?? null;
}

/**
 * "VAN-ERCİŞ-KOZLUCA MAH. 43.KM" → "Erciş, Van". Mahalle, mevki, yol ve kilometre yayınlanmaz.
 * İl tanınmıyorsa null: yer gösterilmez.
 */
export function yerKisa(ham: string): string | null {
  const parcalar = temizle(ham)
    .split(/\s*[-–/,]\s*/)
    .filter(Boolean);
  const il = ilBul(parcalar[0] ?? "");
  if (!il) return null;
  const ilce = parcalar[1] ?? "";
  // İlçe yalnız tek/iki sözcüklü düz ad ise alınır; mahalle, köy, yol, sınır, kilometre değilse.
  // "Mlerkez" gibi yazım hatalı "Merkez" de ilçe sayılmaz.
  const merkez = /^m[a-z]{0,2}e?rkez[a-z]*$/.test(anahtar(ilce));
  const duz = !merkez && /^[\p{L}]+( [\p{L}]+)?$/u.test(ilce) && !ilBul(ilce);
  const yasak =
    /(^| )(mah|mahalle|mahallesi|koy|koyu|mevki|mevkii|yol|yolu|otoyolu|karayolu|km|sinir|siniri|sinirlari|bolge|bolgesi|alan|alani|dag|dagi|merkez|us|ussu)( |$)/;
  return duz && anahtar(ilce) && !yasak.test(anahtar(ilce)) ? `${adBicimi(ilce)}, ${il}` : il;
}

export const KURUMLAR = {
  kkk: "Kara Kuvvetleri Komutanlığı",
  dzkk: "Deniz Kuvvetleri Komutanlığı",
  hvkk: "Hava Kuvvetleri Komutanlığı",
  tsk: "Türk Silahlı Kuvvetleri",
  jgk: "Jandarma Genel Komutanlığı",
  egm: "Emniyet Genel Müdürlüğü",
  sgk: "Sahil Güvenlik Komutanlığı",
  korucu: "Güvenlik Korucusu",
  meb: "Millî Eğitim Bakanlığı",
  saglik: "Sağlık Bakanlığı",
  ogm: "Orman Genel Müdürlüğü",
  itfaiye: "İtfaiye",
  disisleri: "Dışişleri Bakanlığı",
  adalet: "Adalet Bakanlığı",
  mit: "Millî İstihbarat Teşkilatı",
  diger_kamu: "Diğer Kamu Kurumu",
  sivil_15t: "15 Temmuz (Sivil)",
} as const;
export type KurumKodu = keyof typeof KURUMLAR;

// Kısaltma parçaları. Sıra önemli değil; parça parça çözülür.
const RUTBE_PARCA: Record<string, string> = {
  j: "Jandarma",
  p: "Piyade",
  plt: "Pilot",
  tnk: "Tankçı",
  top: "Topçu",
  ist: "İstihkâm",
  is: "İstihkâm",
  muh: "Muhabere",
  ulş: "Ulaştırma",
  uls: "Ulaştırma",
  kd: "Kıdemli",
  kad: "Kademeli",
  asb: "Astsubay",
  uzm: "Uzman",
  söz: "Sözleşmeli",
  er: "Er",
  onb: "Onbaşı",
  çvş: "Çavuş",
  üçvş: "Üstçavuş",
  bçvş: "Başçavuş",
  atğm: "Asteğmen",
  tğm: "Teğmen",
  ütğm: "Üsteğmen",
  yzb: "Yüzbaşı",
  bnb: "Binbaşı",
  yb: "Yarbay",
  alb: "Albay",
  tuğg: "Tuğgeneral",
  tümg: "Tümgeneral",
  korg: "Korgeneral",
};

/** Aynı kısaltmanın birden çok anlamı varsa çözülmez, olduğu gibi kalır. */
const BELIRSIZ = new Set(["is", "ist"]);

export interface Rutbe {
  ham: string;
  /** Tüm parçalar tanındıysa açık yazımı, yoksa null. */
  acik: string | null;
}

/** "J. Uzm.J.VIII.Kad.Çvş." → "Jandarma Uzman Jandarma VIII Kademeli Çavuş" */
export function rutbeOku(ham: string): Rutbe {
  const temiz = temizle(ham);
  const acik: string[] = [];
  for (const parca of temiz.split(/[\s.]+/).filter(Boolean)) {
    if (/^[IVX]+$/.test(parca)) {
      acik.push(parca);
      continue;
    }
    const k = parca.replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase();
    const anlam = BELIRSIZ.has(k) ? undefined : RUTBE_PARCA[k];
    if (anlam) acik.push(anlam);
    // Kısaltma değil, zaten açık yazılmış sözcük
    else if (parca.length >= 4 && !temiz.includes(`${parca}.`)) acik.push(parca);
    else return { ham: temiz, acik: null };
  }
  return { ham: temiz, acik: acik.length ? acik.join(" ") : null };
}

// services/collector/metin.py ile aynı liste; vektorler.json ikisini de sınar.
const UNVAN =
  /^(?:şehidimiz|şehit|sehit|[1-4]\. ?sınıf emniyet(?: müdürü)?|kıdemli başpolis memuru|başpolis memuru|polis memuru|polis memur|polis|pilot|komiser yardımcısı|başkomiser|komiser|emniyet müdürü|emniyet amiri|çarşı ve mahalle bekçisi|bekçi|güvenlik korucusu|köy korucusu|teknisyen|teknisyen yardımcısı|sivil memur|memur|işçi|aşçı|hizmetli)(?=\s)/u;

/** Baştaki "Şehit", "Polis Memuru" gibi unvanları ayırır. Ad hiçbir zaman boş kalmaz. */
export function unvanAyir(ham: string): { unvan: string | null; ad: string } {
  let kalan = temizle(ham);
  const unvanlar: string[] = [];
  for (;;) {
    const kucuk = kalan.replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase();
    const m = UNVAN.exec(kucuk);
    if (!m) break;
    const parca = kalan.slice(0, m[0].length);
    kalan = kalan.slice(m[0].length).trim();
    if (!/^(şehit|sehit|şehidimiz)$/.test(m[0])) unvanlar.push(parca);
  }
  return { unvan: unvanlar.length ? unvanlar.join(" ") : null, ad: kalan };
}

/** Son sözcük(ler) tümü büyük harfse soyaddır: "Mehmet Ali ÖRNEK" → Mehmet Ali / Örnek. Emin değilse soyad null. */
export function adSoyadAyir(ham: string): { ad: string; soyad: string | null } {
  const sozcukler = temizle(ham).split(" ");
  const buyuk = (s: string) => /\p{Lu}/u.test(s) && !/\p{Ll}/u.test(s) && s.replace(/\P{L}/gu, "").length > 1;
  let i = sozcukler.length;
  while (i > 0 && buyuk(sozcukler[i - 1] ?? "")) i--;
  if (i === 0 || i === sozcukler.length) return { ad: temizle(ham), soyad: null };
  return { ad: sozcukler.slice(0, i).join(" "), soyad: sozcukler.slice(i).join(" ") };
}
