// Künye levhası: fotoğrafı olmayan profilin görseli. Yüz, siluet, sembol içermez; addan ve tarihten
// üretilen taş damarları. Aynı kişi her yerde aynı levhayı görür.

export const LEVHA = { en: 320, boy: 400 } as const;

/** FNV-1a + xorshift: platformdan bağımsız, tekrarlanabilir. */
function uretec(tohum: string): () => number {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(tohum)) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  let x = h || 1;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 0x1_0000_0000;
  };
}

/** Taş damarları: kenardan kenara akan, birbirini kesmeyen yumuşak çizgiler. */
export function damarlar(tohum: string): string[] {
  const r = uretec(tohum);
  const adet = 9 + Math.floor(r() * 5);
  const egim = (r() - 0.5) * 60;
  const faz = r() * Math.PI * 2;
  const dalga = 8 + r() * 14;
  const yollar: string[] = [];
  for (let i = 0; i < adet; i++) {
    const y = ((i + 0.5) / adet) * LEVHA.boy;
    const n = (k: number) =>
      (y + egim * (k - 0.5) + Math.sin(faz + k * Math.PI * 1.6 + i * 0.22) * dalga).toFixed(1);
    const e = (k: number) => (LEVHA.en * k).toFixed(1);
    yollar.push(`M0 ${n(0)} C${e(0.3)} ${n(0.25)} ${e(0.6)} ${n(0.6)} ${e(1)} ${n(1)}`);
  }
  return yollar;
}

export interface Satirlar {
  satirlar: string[];
  boy: number;
}

// Serif yazı tipinde en geniş Türkçe harfler (Ğ, Ş, M, W, İ dahil) için ortalama üst sınır: em başına genişlik.
const EN_GENIS = 0.74;

/** Adı levhaya sığdırır: önce satırlara böler, sığmazsa küçültür, gerekirse sözcüğü tireyle böler. */
export function adSigdir(
  ad: string,
  en = LEVHA.en - 56,
  enBuyuk = 40,
  enKucuk = 18,
  enCokSatir = 4,
): Satirlar {
  const sozcukler = ad.trim().split(/\s+/);
  for (let boy = enBuyuk; boy >= enKucuk; boy -= 2) {
    const sigan = Math.floor(en / (boy * EN_GENIS));
    if (sozcukler.some((s) => Array.from(s).length > sigan)) continue;
    const satirlar: string[] = [];
    for (const s of sozcukler) {
      const son = satirlar.at(-1);
      if (son !== undefined && Array.from(`${son} ${s}`).length <= sigan)
        satirlar[satirlar.length - 1] = `${son} ${s}`;
      else satirlar.push(s);
    }
    if (satirlar.length <= enCokSatir) return { satirlar, boy };
  }
  const sigan = Math.floor(en / (enKucuk * EN_GENIS));
  const satirlar: string[] = [];
  let kalan = Array.from(sozcukler.join(" "));
  while (kalan.length > sigan) {
    const bosluk = kalan.slice(0, sigan + 1).lastIndexOf(" ");
    if (bosluk > 0) {
      satirlar.push(kalan.slice(0, bosluk).join(""));
      kalan = kalan.slice(bosluk + 1);
    } else {
      satirlar.push(`${kalan.slice(0, sigan - 1).join("")}-`);
      kalan = kalan.slice(sigan - 1);
    }
  }
  satirlar.push(kalan.join(""));
  return { satirlar, boy: enKucuk };
}
