// Veritabanından yayın modeline. Yalnız published_field okunur; onaysız hiçbir şey buradan geçemez.
import {
  KURUMLAR,
  ILLER,
  adBicimi,
  rutbeOku,
  tarihYaz,
  yerKisa,
  type KurumKodu,
  type Tarih,
} from "@vefa/core";
import type { ClientBase } from "pg";
import type { Foto, Kisi, Kunye, Olay, Paket } from "./model.ts";

export type Tur = "yerel" | "acik";

interface Satir {
  kisi: string;
  slug: string;
  alan: string;
  deger: unknown;
  kaynak: string;
  sinif: string;
  kaynak_id: number;
  url: string | null;
  alindi: Date;
  secilen: boolean;
}

/**
 * yerel: onaylı her şey (devredilen onay dahil), yalnız bu bilgisayarda.
 * acik: herkese açık. Yalnız proje sahibinin onayladığı kişi; ilk kaynak görülmesinden 24 saat sonra.
 */
const KISI_KOSULU: Record<Tur, string> = {
  yerel: "true",
  acik: `not exists (
      select 1 from published_field x join claim y on y.id = x.claim_id
      where x.person_id = p.id and y.decided_by is distinct from 'sahip')
    and not exists (
      select 1 from person_merge b where b.into_person = p.id and b.undone_at is null and b.decided_by <> 'sahip')
    and (select min(d.fetched_at) from claim c join raw_record r on r.id = c.raw_record_id
         join raw_document d on d.id = r.document_id where c.person_id = p.id) < now() - interval '24 hours'`,
};

const FOTO_KOSULU: Record<Tur, string> = {
  yerel: "true",
  acik: "m.decided_by = 'sahip' and (m.rights_basis <> 'resmi_kaynakli' or m.publish_after <= current_date)",
};

const OLAY_KOSULU: Record<Tur, string> = { yerel: "true", acik: "e.decided_by = 'sahip'" };

export function degerYaz(alan: string, v: unknown): string {
  if (alan === "sehadet_tarihi" || alan === "dogum_tarihi") return tarihYaz(v as Tarih);
  if (alan === "kurum") return String(v) in KURUMLAR ? KURUMLAR[String(v) as KurumKodu] : String(v);
  if (alan === "rutbe") return rutbeOku(String(v)).acik ?? String(v);
  if (alan === "ad" || alan === "soyad") return adBicimi(String(v));
  // Mahalle, mevki ve kilometre künyede de görünmez.
  if (alan === "sehadet_yeri") return yerKisa(String(v)) ?? "";
  return String(v);
}

export async function yukle(c: ClientBase, tur: Tur): Promise<Paket> {
  const { rows } = await c.query<Satir>(
    `select p.id as kisi, p.slug, c.field::text as alan, c.value as deger, coalesce(d.citation, s.name) as kaynak,
            s.class::text as sinif, s.id as kaynak_id, d.url, d.fetched_at as alindi, f.claim_id is not null as secilen
     from person p join claim c on c.person_id = p.id and c.status = 'kabul' and c.field <> 'baba_adi'
     join raw_record r on r.id = c.raw_record_id join raw_document d on d.id = r.document_id
     join source s on s.id = d.source_id left join published_field f on f.claim_id = c.id
     where p.status = 'yayinda' and ${KISI_KOSULU[tur]}
       and c.field::text not in ('olay', 'olay_turu', 'birlik', 'gorev_yeri')
     order by p.id, f.claim_id is null, d.fetched_at, c.id`,
  );
  const gruplar = new Map<string, Satir[]>();
  for (const r of rows) gruplar.set(r.kisi, [...(gruplar.get(r.kisi) ?? []), r]);

  const fotolar = new Map<string, Foto>();
  const f = await c.query<{ kisi: string; sha: string; mime: string; atif: string; dayanak: string }>(
    `select distinct on (m.person_id) m.person_id as kisi, m.sha256 as sha, m.mime, m.attribution as atif,
            m.rights_basis::text as dayanak
     from media m where m.status = 'kabul' and ${FOTO_KOSULU[tur]}
     order by m.person_id, (m.rights_basis <> 'aile_izni'), m.created_at desc`,
  );
  const uzanti: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  for (const m of f.rows) {
    const u = uzanti[m.mime];
    if (u)
      fotolar.set(m.kisi, { yol: `media/${m.sha}.${u}`, sha256: m.sha, atif: m.atif, dayanak: m.dayanak });
  }

  const kisiler: Kisi[] = [];
  for (const [id, satirlar] of gruplar) {
    const ham = (alan: string): unknown => satirlar.find((s) => s.alan === alan && s.secilen)?.deger;
    const yaz = (alan: string): string | null => {
      const v = ham(alan);
      return v === undefined ? null : degerYaz(alan, v) || null;
    };
    const tarih = ham("sehadet_tarihi") as Tarih | undefined;
    const ad = [yaz("ad"), yaz("soyad")].filter(Boolean).join(" ");
    const kurum = yaz("kurum");
    const ilk = satirlar[0];
    if (!tarih || !ad || !kurum || !ilk) continue; // Zorunlu alanı olmayan kişi pakete girmez.
    const yer = yaz("sehadet_yeri");
    const kunye: Kunye[] = satirlar
      .filter((s) => s.secilen || degerYaz(s.alan, s.deger) !== "")
      .map((s) => ({
        alan: s.alan,
        deger: degerYaz(s.alan, s.deger),
        kaynak: s.kaynak,
        url: s.url?.startsWith("https://") ? (s.url.split("#")[0] ?? null) : null,
        alindi: s.alindi.toISOString().slice(0, 10),
        secilen: s.secilen,
      }))
      .filter((k) => k.deger !== "");
    kisiler.push({
      id,
      slug: ilk.slug,
      ad,
      rutbe: yaz("rutbe"),
      kurum,
      tarih,
      yer,
      il: yer ? (ILLER.find((il) => yer === il || yer.endsWith(`, ${il}`)) ?? null) : null,
      dogum: (ham("dogum_tarihi") as Tarih | undefined) ?? null,
      dogumYeri: yaz("dogum_yeri"),
      memleket: yaz("memleket"),
      defin: yaz("defin_yeri"),
      biyografi: yaz("biyografi"),
      gorev: yaz("gorev_gecmisi"),
      olay: null,
      foto: fotolar.get(id) ?? null,
      kaynakSayisi: new Set(satirlar.map((s) => s.kaynak_id)).size,
      celiski: satirlar.some((s) =>
        satirlar.some((x) => x.alan === s.alan && degerYaz(x.alan, x.deger) !== degerYaz(s.alan, s.deger)),
      ),
      aileKatkisi: satirlar.some((s) => s.sinif === "A"),
      kunye,
    });
  }
  kisiler.sort((a, b) => b.tarih.deger.localeCompare(a.tarih.deger) || a.ad.localeCompare(b.ad, "tr"));

  const slugOf = new Map(kisiler.map((k) => [k.id, k.slug]));
  const o = await c.query<{
    slug: string;
    baslik: string;
    tarih: string | null;
    ozet: string | null;
    kisiler: string[];
  }>(
    `select e.slug, e.title as baslik, e.date_value as tarih, e.summary as ozet,
            array_agg(x.person_id::text order by x.person_id) as kisiler
     from event e join event_person x on x.event_id = e.id where e.status = 'kabul' and ${OLAY_KOSULU[tur]}
     group by e.id order by e.date_value desc, e.slug`,
  );
  const olaylar: Olay[] = o.rows
    .map((e) => ({
      ...e,
      kisiler: e.kisiler.map((k) => slugOf.get(k)).filter((s): s is string => s !== undefined),
    }))
    .filter((e) => e.kisiler.length >= 2);
  for (const e of olaylar)
    for (const k of kisiler) if (k.olay === null && e.kisiler.includes(k.slug)) k.olay = e.slug;
  return { kisiler, olaylar };
}
