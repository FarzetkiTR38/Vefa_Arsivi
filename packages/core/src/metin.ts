// Türkçe metin normalleştirme. Standart toLowerCase İ/I'yı bozar; burada yerel kurallar geçerlidir.

const DUZ: Record<string, string> = {
  ı: "i",
  ş: "s",
  ğ: "g",
  ç: "c",
  ö: "o",
  ü: "u",
  â: "a",
  î: "i",
  û: "u",
};

/** Görünmez karakterleri ve tekrar boşlukları temizler, Unicode biçimini birleştirir. */
export function temizle(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[\u200B-\u200F\u2060\uFEFF\u00AD]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function kucukHarf(s: string): string {
  // Tarayıcıda/telefonda ICU eksik olsa bile doğru çalışsın diye İ ve I elle çevrilir.
  return s.normalize("NFC").replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase().normalize("NFC");
}

export function buyukHarf(s: string): string {
  return s.normalize("NFC").replace(/i/g, "İ").replace(/ı/g, "I").toUpperCase().normalize("NFC");
}

/** "mehmet ALİ" → "Mehmet Ali". Kesme işaretinden sonrası küçük kalır. */
export function adBicimi(s: string): string {
  return kucukHarf(temizle(s)).replace(
    /(^|[\s.(-])(\p{L})/gu,
    (_, once: string, harf: string) => once + buyukHarf(harf),
  );
}

/** Aksansız, küçük harfli, yalnız harf/rakam ve tek boşluk. Arama ve eşleştirme anahtarı. */
export function anahtar(s: string): string {
  return kucukHarf(temizle(s))
    .replace(/[ışğçöüâîû]/g, (h) => DUZ[h] ?? h)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/['’`´]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function slug(s: string): string {
  return anahtar(s).replace(/ /g, "-");
}
