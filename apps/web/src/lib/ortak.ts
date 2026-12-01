// Tarayıcıda ve derlemede ortak, yan etkisiz yardımcılar.
import { AYLAR, anahtar, tarihYaz, type Tarih } from "@vefa/core";

export interface Ozet {
  slug: string;
  ad: string;
  rutbe: string | null;
  kurum: string;
  tarih: Tarih;
  yer: string | null;
  il: string | null;
  foto: string | null;
}

export const gunAdi = (gun: string): string => {
  const [a, g] = gun.split("-").map(Number);
  return `${String(g)} ${AYLAR[(a ?? 1) - 1] ?? ""}`;
};

const TUR_NOTU: Partial<Record<Tarih["tur"], string>> = {
  duyuru: "kaynaktaki liste tarihi",
  olay: "olay tarihi",
  defin: "defin tarihi",
};
export const tarihNotu = (t: Tarih): string | null => TUR_NOTU[t.tur] ?? null;
export const tarihMetni = (t: Tarih): string => {
  const not = tarihNotu(t);
  return not ? `${tarihYaz(t)} (${not})` : tarihYaz(t);
};

/** Cihazın yerel takvimiyle bugün. */
export function bugun(d = new Date()): { yil: number; ay: number; gun: number; anahtar: string } {
  const [yil, ay, gun] = [d.getFullYear(), d.getMonth() + 1, d.getDate()];
  return { yil, ay, gun, anahtar: `${String(ay).padStart(2, "0")}-${String(gun).padStart(2, "0")}` };
}

export interface Suzgec {
  yazi: string;
  kurum: string;
  il: string;
  rutbe: string;
  ilkYil: string;
  sonYil: string;
}
export const BOS_SUZGEC: Suzgec = { yazi: "", kurum: "", il: "", rutbe: "", ilkYil: "", sonYil: "" };

/** Her sözcük bir alanın sözcük başında geçmeli. Aksan, büyük/küçük harf ve sıra önemsiz. */
export function suz(kisiler: Ozet[], s: Suzgec): Ozet[] {
  const sozcukler = anahtar(s.yazi).split(" ").filter(Boolean);
  return kisiler.filter((k) => {
    const yil = k.tarih.deger.slice(0, 4);
    if (s.kurum && k.kurum !== s.kurum) return false;
    if (s.il && k.il !== s.il) return false;
    if (s.rutbe && k.rutbe !== s.rutbe) return false;
    if (s.ilkYil && yil < s.ilkYil) return false;
    if (s.sonYil && yil > s.sonYil) return false;
    if (!sozcukler.length) return true;
    const metin = ` ${anahtar([k.ad, k.rutbe, k.kurum, k.yer, yil].join(" "))}`;
    return sozcukler.every((w) => metin.includes(` ${w}`));
  });
}

/** Ay başlıklarıyla Zaman Nehri. Girdi zaten en yeniden eskiye sıralıdır. */
export function nehir(kisiler: Ozet[]): { baslik: string; kimlik: string; kisiler: Ozet[] }[] {
  const b: { baslik: string; kimlik: string; kisiler: Ozet[] }[] = [];
  for (const k of kisiler) {
    const kimlik = k.tarih.hassasiyet === "yil" ? `${k.tarih.deger}-00` : k.tarih.deger.slice(0, 7);
    if (b.at(-1)?.kimlik !== kimlik) {
      const [y, a] = kimlik.split("-");
      b.push({
        kimlik,
        baslik: a === "00" ? `${y ?? ""}, günü bilinmeyen` : `${AYLAR[Number(a) - 1] ?? ""} ${y ?? ""}`,
        kisiler: [],
      });
    }
    b.at(-1)?.kisiler.push(k);
  }
  return b;
}

const EMANET = "vefa-emanet-1";
/** Emanet yalnız bu cihazda. Depo kapalıysa (gizli pencere) boş davranır. */
export function emanetOku(depo: Pick<Storage, "getItem"> = globalThis.localStorage): string[] {
  try {
    const v: unknown = JSON.parse(depo.getItem(EMANET) ?? "[]");
    return Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string" && /^[a-z0-9-]{1,200}$/.test(x))
      : [];
  } catch {
    return [];
  }
}
export function emanetYaz(
  slug: string,
  var_: boolean,
  depo: Pick<Storage, "getItem" | "setItem"> = globalThis.localStorage,
): boolean {
  try {
    const kalan = emanetOku(depo).filter((s) => s !== slug);
    depo.setItem(EMANET, JSON.stringify(var_ ? [...kalan, slug] : kalan));
    return true;
  } catch {
    return false;
  }
}
