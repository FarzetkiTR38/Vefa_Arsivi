// Testler ve tasarım için uydurma arşiv. Gerçek kişi içermez.
import { ILLER, slug, type Tarih } from "@vefa/core";
import type { Kisi, Paket } from "./model.ts";

const ADLAR = ["Örnek", "Deneme", "Uydurma", "Işıl", "İnci", "Çağrı", "Şükrü", "Ömür", "Güven", "Ülkü"];
const SOYADLAR = ["Kişi", "Örnekoğlu", "Denemeci", "Uydurur", "Kurgu", "Taslak", "Yapay", "Temsil"];
const KURUMLAR = ["Jandarma Genel Komutanlığı", "Emniyet Genel Müdürlüğü", "Türk Silahlı Kuvvetleri"];
const RUTBELER = ["Uzman Çavuş", "Polis Memuru", "Üsteğmen", null];

export function uydurmaKisi(i: number, ek: Partial<Kisi> = {}): Kisi {
  const ad = `${ADLAR[i % ADLAR.length] ?? ""} ${SOYADLAR[(i * 7) % SOYADLAR.length] ?? ""} ${harf(i)}`;
  const gun = new Date(Date.UTC(1996, 0, 1 + ((i * 37) % 11_200)));
  const tarih: Tarih = { deger: gun.toISOString().slice(0, 10), hassasiyet: "gun", tur: "sehadet" };
  const il = ILLER[(i * 11) % ILLER.length] ?? "Ankara";
  const kurum = KURUMLAR[i % KURUMLAR.length] ?? "";
  const rutbe = RUTBELER[i % RUTBELER.length] ?? null;
  const k = (alan: string, deger: string) => ({
    alan,
    deger,
    kaynak: "Uydurma Kaynak",
    url: "https://ornek.invalid/",
    alindi: "2026-12-01",
    secilen: true,
  });
  return {
    id: `00000000-0000-7000-8000-${String(i).padStart(12, "0")}`,
    slug: slug(`${ad} ${tarih.deger.slice(0, 4)}`),
    ad,
    rutbe,
    kurum,
    tarih,
    yer: `Uydurma, ${il}`,
    il,
    dogum: null,
    dogumYeri: null,
    memleket: null,
    defin: null,
    biyografi: null,
    gorev: null,
    olay: null,
    foto: null,
    kaynakSayisi: 1,
    celiski: false,
    aileKatkisi: false,
    kunye: [
      k("ad", ad),
      k("kurum", kurum),
      k("sehadet_tarihi", tarih.deger),
      k("sehadet_yeri", `Uydurma, ${il}`),
      ...(rutbe ? [k("rutbe", rutbe)] : []),
    ],
    ...ek,
  };
}

function harf(i: number): string {
  let s = "";
  for (let n = i; ; n = Math.floor(n / 26) - 1) {
    s = String.fromCharCode(65 + (n % 26)) + s;
    if (n < 26) return s;
  }
}

/** Aynı gün + aynı yer olan ilk 3 kişi ortak olayda. */
export function uydurmaPaket(n: number): Paket {
  const kisiler = Array.from({ length: n }, (_, i) => uydurmaKisi(i));
  const olay = kisiler.slice(0, 3);
  for (const k of olay) {
    const ilk = olay[0] ?? k;
    k.tarih = ilk.tarih;
    k.yer = ilk.yer;
    k.il = ilk.il;
    k.olay = "uydurma-olay";
  }
  kisiler.sort((a, b) => b.tarih.deger.localeCompare(a.tarih.deger) || a.ad.localeCompare(b.ad, "tr"));
  return {
    kisiler,
    olaylar:
      olay.length < 2
        ? []
        : [
            {
              slug: "uydurma-olay",
              baslik: olay[0]?.yer ?? "",
              tarih: olay[0]?.tarih.deger ?? null,
              ozet: null,
              kisiler: olay.map((k) => k.slug),
            },
          ],
  };
}
