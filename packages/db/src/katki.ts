// Düzeltme, belge ve kaldırma talepleri. Başvuru verisi denetim kaydına girmez; karardan 6 ay sonra tamamen silinir.
import type { ClientBase } from "pg";
import { OnayHatasi } from "./onay.ts";
import { resimTemizle } from "./resim.ts";

export const TURLER = ["duzeltme", "belge", "kaldirma"] as const;
export type KatkiTuru = (typeof TURLER)[number];

export interface Katki {
  tur: KatkiTuru;
  mesaj: string;
  iletisim: string | null;
  slug: string | null;
}

/** Form alanlarından katkı; hatalıysa kullanıcıya gösterilecek ileti. */
export function katkiOku(al: (ad: string) => unknown): Katki | { hata: string } | { otomatik: true } {
  const metin = (ad: string): string => {
    const v = al(ad);
    // Denetim karakterleri atılır; satır sonu kalır.
    return typeof v === "string"
      ? v
          .replace(/\r\n?/g, "\n")
          .replace(/[^\P{C}\n]/gu, "")
          .trim()
      : "";
  };
  if (metin("web")) return { otomatik: true };
  const tur = TURLER.find((t) => t === metin("tur"));
  if (!tur) return { hata: "Talep türünü seç." };
  const mesaj = metin("mesaj");
  if (mesaj.length < 10 || mesaj.length > 4000)
    return { hata: "Açıklama 10 ile 4000 karakter arasında olmalı." };
  const iletisim = metin("iletisim");
  if (iletisim.length > 200) return { hata: "İletişim bilgisi çok uzun." };
  const slug = metin("slug");
  if (slug && !/^[a-z0-9-]{1,200}$/.test(slug)) return { hata: "Kayıt adresi geçersiz." };
  return { tur, mesaj, iletisim: iletisim || null, slug: slug || null };
}

export interface Ek {
  yol: string;
  sha256: string;
}

export async function katkiEkle(c: ClientBase, k: Katki, ekler: Ek[]): Promise<string> {
  const r = await c.query<{ id: string }>(
    `insert into contribution (person_id, kind, message, contact, attachments)
     values ((select id from person where slug = $1), $2, $3, $4, $5) returning id`,
    [k.slug, k.tur, k.slug ? `[${k.slug}] ${k.mesaj}` : k.mesaj, k.iletisim, JSON.stringify(ekler)],
  );
  const id = r.rows[0]?.id;
  if (!id) throw new OnayHatasi("Talep kaydedilemedi");
  return id;
}

/** Bekleyen talep sayısı sınırı: form kötüye kullanılırsa disk dolmasın. */
export const EN_COK_BEKLEYEN = 500;
export async function yerVar(c: ClientBase): Promise<boolean> {
  const r = await c.query<{ n: number }>(
    "select count(*)::int as n from contribution where status = 'bekliyor'",
  );
  return (r.rows[0]?.n ?? 0) < EN_COK_BEKLEYEN;
}

export async function katkiKapat(c: ClientBase, id: string, kabul: boolean): Promise<void> {
  const r = await c.query(
    `update contribution set status = $2::decision, delete_after = (now() + interval '6 months')::date
     where id = $1 and status = 'bekliyor'`,
    [id, kabul ? "kabul" : "ret"],
  );
  if (!r.rowCount) throw new OnayHatasi("Talep yok ya da kapatılmış");
}

/** Süresi dolanları siler; silinecek ek dosyaların yollarını döndürür. */
export async function suresiDolanlar(c: ClientBase): Promise<string[]> {
  const r = await c.query<{ attachments: Ek[] }>(
    "delete from contribution where delete_after < current_date returning attachments",
  );
  return r.rows.flatMap((x) => x.attachments.map((e) => e.yol));
}

export { resimTemizle as ekTemizle };
