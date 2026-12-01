import "server-only";
import { KURUMLAR, tarihYaz, type KurumKodu, type Tarih } from "@vefa/core";
import pg from "pg";

const kuresel = globalThis as { vefaHavuz?: pg.Pool };
const havuz = (): pg.Pool =>
  (kuresel.vefaHavuz ??= new pg.Pool({
    host: "127.0.0.1",
    port: Number(process.env.POSTGRES_PORT ?? 5433),
    user: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    database: process.env.PANEL_DB ?? process.env.POSTGRES_DB,
    connectionTimeoutMillis: 5000,
    max: 4,
  }));

export async function sorgu<T extends pg.QueryResultRow>(q: string, p: unknown[] = []): Promise<T[]> {
  return (await havuz().query<T>(q, p)).rows;
}

export async function baglantiyla<T>(is: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await havuz().connect();
  try {
    return await is(c);
  } finally {
    c.release();
  }
}

export const ALAN_ADI: Record<string, string> = {
  ad: "Ad",
  soyad: "Soyad",
  baba_adi: "Baba adı (yayınlanmaz)",
  rutbe: "Rütbe / unvan",
  kurum: "Kurum",
  birlik: "Birlik",
  gorev_yeri: "Görev yeri",
  dogum_tarihi: "Doğum tarihi",
  dogum_yeri: "Doğum yeri",
  memleket: "Memleket",
  sehadet_tarihi: "Şehadet tarihi",
  sehadet_yeri: "Şehadet yeri",
  olay: "Olay (kaynak metni)",
  olay_turu: "Olay türü",
  defin_yeri: "Defin yeri",
  biyografi: "Biyografi",
  gorev_gecmisi: "Görev geçmişi",
};

const TUR: Record<string, string> = {
  duyuru: " (kaynaktaki liste tarihi)",
  olay: " (olay tarihi)",
  defin: " (defin)",
};

export function degerYaz(alan: string, v: unknown): string {
  if (alan.endsWith("_tarihi")) return tarihYaz(v as Tarih) + (TUR[(v as Tarih).tur] ?? "");
  if (alan === "kurum" && String(v) in KURUMLAR) return KURUMLAR[String(v) as KurumKodu];
  return typeof v === "string" ? v : JSON.stringify(v);
}

export interface Iddia {
  id: string;
  field: string;
  value: unknown;
  quote: string | null;
  status: "bekliyor" | "kabul" | "ret";
  decided_by: string | null;
  kaynak: string;
  url: string | null;
  kunye: string | null;
  alindi: Date;
  yayinda: boolean;
}

export const iddialar = (kisi: string): Promise<Iddia[]> =>
  sorgu<Iddia>(
    `select c.id, c.field::text, c.value, c.quote, c.status::text, c.decided_by, s.name as kaynak, d.url,
            d.citation as kunye, d.fetched_at as alindi, p.claim_id is not null as yayinda
     from claim c join raw_record r on r.id = c.raw_record_id join raw_document d on d.id = r.document_id
     join source s on s.id = d.source_id left join published_field p on p.claim_id = c.id
     where c.person_id = $1 order by c.field, d.fetched_at, c.id`,
    [kisi],
  );

/** Kişinin ekranda görünen adı: yayındaki, yoksa ilk iddia. */
export const AD_SQL = `(select string_agg(x.v, ' ' order by x.field) from (
  select distinct on (c.field) c.field, c.value #>> '{}' as v from claim c left join published_field p on p.claim_id = c.id
  where c.person_id = k.id and c.field in ('ad', 'soyad') and c.status <> 'ret'
  order by c.field, (p.claim_id is null), c.id) x)`;

export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
