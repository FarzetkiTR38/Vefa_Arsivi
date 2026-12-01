// Onay, yayın, birleştirme. Panelin ve betiklerin tek yazma yolu; her işlem denetim kaydına girer.
import { portreYayinTarihi, slug, type Tarih } from "@vefa/core";
import type { ClientBase, QueryResultRow } from "pg";

/** sahip: proje sahibi (insan). claude: devredilen onay; herkese açık pakete girmez. */
export type Onaylayan = "sahip" | "claude";
export type Alan = string;

export class OnayHatasi extends Error {}

async function satirlar<T extends QueryResultRow>(c: ClientBase, q: string, p: unknown[] = []): Promise<T[]> {
  return (await c.query<T>(q, p)).rows;
}

async function tek<T extends QueryResultRow>(
  c: ClientBase,
  q: string,
  p: unknown[],
  yoksa: string,
): Promise<T> {
  const r = (await satirlar<T>(c, q, p))[0];
  if (!r) throw new OnayHatasi(yoksa);
  return r;
}

/** Tüm yazmalar tek işlemde ve kimlikle yapılır; hata olursa hiçbiri kalmaz. */
export async function islem<T>(c: ClientBase, kim: Onaylayan, is: () => Promise<T>): Promise<T> {
  await c.query("begin");
  try {
    await c.query("select set_config('vefa.actor', $1, true)", [kim]);
    await c.query("select pg_advisory_xact_lock(19960102)");
    const s = await is();
    await c.query("commit");
    return s;
  } catch (e) {
    await c.query("rollback");
    throw e;
  }
}

/** Devredilen onay MSB kaynaklı iddiaya uygulanamaz (robots.txt AI yasağı). */
async function llmYasagi(c: ClientBase, kim: Onaylayan, iddialar: string[]): Promise<void> {
  if (kim === "sahip") return;
  const yasak = await satirlar(
    c,
    `select 1 from claim c join raw_record r on r.id = c.raw_record_id join raw_document d on d.id = r.document_id
     join source s on s.id = d.source_id where c.id = any($1) and not s.llm_allowed limit 1`,
    [iddialar],
  );
  if (yasak.length) throw new OnayHatasi("Bu kaynağın kaydını yalnız proje sahibi onaylayabilir");
}

const ZORUNLU = ["ad", "kurum", "sehadet_tarihi"];

/** Zorunlu alanı kalmayan kişi yayından kendiliğinden düşer. */
async function yayinDenetle(c: ClientBase, kisi: string): Promise<void> {
  await c.query(
    `update person set status = 'taslak' where id = $1 and status = 'yayinda'
     and (select count(*) from published_field where person_id = $1 and field::text = any($2)) < $3`,
    [kisi, ZORUNLU, ZORUNLU.length],
  );
}

/** İddiayı kabul edip kişinin o alanında yayına seçer. Önceki seçim yerini bırakır. */
export async function kabulEt(c: ClientBase, kim: Onaylayan, iddia: string): Promise<void> {
  await llmYasagi(c, kim, [iddia]);
  const k = await tek<{ person_id: string; field: Alan; decided_by: string | null }>(
    c,
    "select person_id, field::text, decided_by from claim where id = $1 for update",
    [iddia],
    "İddia yok",
  );
  if (kim === "claude") {
    if (k.decided_by === "sahip") throw new OnayHatasi("İnsan kararı değiştirilemez");
    const insan = await satirlar(
      c,
      `select 1 from published_field p join claim c on c.id = p.claim_id
       where p.person_id = $1 and p.field = $2::field and c.decided_by = 'sahip'`,
      [k.person_id, k.field],
    );
    if (insan.length) throw new OnayHatasi("İnsan kararı değiştirilemez");
  }
  // İnsan onayı, aynı iddianın devredilen onayını da insan onayına yükseltir; tersi olmaz.
  await c.query(
    `update claim set status = 'kabul', decided_by = $2, decided_at = now()
     where id = $1 and (status <> 'kabul' or (decided_by <> 'sahip' and $2 = 'sahip'))`,
    [iddia, kim],
  );
  if (k.field === "baba_adi") return;
  await c.query(
    `insert into published_field (person_id, field, claim_id) values ($1, $2::field, $3)
     on conflict (person_id, field) do update set claim_id = excluded.claim_id, chosen_at = now()
     where published_field.claim_id <> excluded.claim_id`,
    [k.person_id, k.field, iddia],
  );
}

export async function reddet(c: ClientBase, kim: Onaylayan, iddia: string): Promise<void> {
  await llmYasagi(c, kim, [iddia]);
  const r = await tek<{ decided_by: string | null; person_id: string }>(
    c,
    "select decided_by, person_id from claim where id = $1 for update",
    [iddia],
    "İddia yok",
  );
  if (kim === "claude" && r.decided_by === "sahip") throw new OnayHatasi("İnsan kararı değiştirilemez");
  await c.query("delete from published_field where claim_id = $1", [iddia]);
  await c.query("update claim set status = 'ret', decided_by = $2, decided_at = now() where id = $1", [
    iddia,
    kim,
  ]);
  await yayinDenetle(c, r.person_id);
}

/** Kararı geri alır; iddia yeniden bekler, yayından çıkar. */
export async function kararGeriAl(c: ClientBase, kim: Onaylayan, iddia: string): Promise<void> {
  const r = await tek<{ decided_by: string | null; person_id: string }>(
    c,
    "select decided_by, person_id from claim where id = $1 for update",
    [iddia],
    "İddia yok",
  );
  if (kim === "claude" && r.decided_by === "sahip") throw new OnayHatasi("İnsan kararı değiştirilemez");
  await c.query("delete from published_field where claim_id = $1", [iddia]);
  await c.query("update claim set status = 'bekliyor', decided_by = null, decided_at = null where id = $1", [
    iddia,
  ]);
  await yayinDenetle(c, r.person_id);
}

export async function yayinla(c: ClientBase, kisi: string): Promise<string> {
  const p = await tek<{ slug: string | null; status: string }>(
    c,
    "select slug, status::text from person where id = $1 for update",
    [kisi],
    "Kişi yok",
  );
  if (p.status === "birlesti") throw new OnayHatasi("Birleşmiş kişi yayınlanamaz");
  const alanlar = new Map(
    (
      await satirlar<{ field: string; value: unknown }>(
        c,
        "select p.field::text, c.value from published_field p join claim c on c.id = p.claim_id where p.person_id = $1",
        [kisi],
      )
    ).map((r) => [r.field, r.value]),
  );
  const eksik = ZORUNLU.filter((z) => !alanlar.has(z));
  if (eksik.length) throw new OnayHatasi(`Onaylı alan eksik: ${eksik.join(", ")}`);
  let s = p.slug; // Kalıcı adres bir kez verilir, ad düzeltilse de değişmez.
  if (!s) {
    const yil = (alanlar.get("sehadet_tarihi") as Tarih).deger.slice(0, 4);
    const kok = slug([alanlar.get("ad"), alanlar.get("soyad"), yil].filter(Boolean).join(" "));
    for (let n = 1; ; n++) {
      s = n === 1 ? kok : `${kok}-${String(n)}`;
      if (!(await satirlar(c, "select 1 from person where slug = $1", [s])).length) break;
    }
  }
  await c.query("update person set slug = $2, status = 'yayinda' where id = $1", [kisi, s]);
  return s;
}

/** Aile talebi ya da şüphe: onay beklemeden, anında görünmez olur. Veri silinmez. */
export async function gizle(c: ClientBase, kisi: string): Promise<void> {
  const r = await c.query(
    "update person set status = 'gizli' where id = $1 and status in ('taslak', 'yayinda')",
    [kisi],
  );
  if (!r.rowCount) throw new OnayHatasi("Kişi gizlenemez");
}

interface BirlesmeKaydi {
  durum: string;
  iddialar: string[];
  medya: string[];
  olaylar: string[];
  /** Hedefte zaten olmayan, birleştirmeyle eklenen olaylar */
  eklenenOlaylar: string[];
  yayin: { field: string; claim_id: string }[];
}

/** `kaynak` kişisini `hedef` kişisine taşır. Geri almak için taşınan her şey kaydedilir. */
export async function birlestir(
  c: ClientBase,
  kim: Onaylayan,
  kaynak: string,
  hedef: string,
): Promise<string> {
  if (kaynak === hedef) throw new OnayHatasi("Kişi kendisiyle birleştirilemez");
  const kisiler = await satirlar<{ id: string; status: string }>(
    c,
    "select id, status::text from person where id in ($1, $2) order by id for update",
    [kaynak, hedef],
  );
  const durum = kisiler.find((k) => k.id === kaynak)?.status;
  if (kisiler.length !== 2 || !durum) throw new OnayHatasi("Kişi yok");
  if (kisiler.some((k) => k.status === "birlesti")) throw new OnayHatasi("Kişi zaten birleşmiş");
  // Aile talebiyle gizlenen kişi birleştirme yoluyla yeniden görünür olmasın.
  if (kisiler.some((k) => k.status === "gizli")) throw new OnayHatasi("Gizli kişi birleştirilemez");
  const [a, b] = kaynak < hedef ? [kaynak, hedef] : [hedef, kaynak];
  const aday = (
    await satirlar<{ decision: string; decided_by: string | null }>(
      c,
      "select decision::text, decided_by from match_candidate where person_a = $1 and person_b = $2 for update",
      [a, b],
    )
  )[0];
  if (kim === "claude" && aday?.decided_by === "sahip") throw new OnayHatasi("İnsan kararı değiştirilemez");

  const iddialar = (
    await satirlar<{ id: string }>(c, "select id from claim where person_id = $1 order by id for update", [
      kaynak,
    ])
  ).map((r) => r.id);
  const hedefIddialar = (
    await satirlar<{ id: string }>(c, "select id from claim where person_id = $1", [hedef])
  ).map((r) => r.id);
  await llmYasagi(c, kim, [...iddialar, ...hedefIddialar]);
  const yayin = await satirlar<{ field: string; claim_id: string }>(
    c,
    "delete from published_field where person_id = $1 returning field::text, claim_id",
    [kaynak],
  );
  await c.query("update claim set person_id = $2 where person_id = $1", [kaynak, hedef]);
  const medya = (
    await satirlar<{ id: string }>(
      c,
      `select id from media m where person_id = $1
       and not exists (select 1 from media h where h.person_id = $2 and h.sha256 = m.sha256)`,
      [kaynak, hedef],
    )
  ).map((r) => r.id);
  await c.query("update media set person_id = $2 where id = any($1)", [medya, hedef]);
  const olaylar = (
    await satirlar<{ event_id: string }>(
      c,
      "delete from event_person where person_id = $1 returning event_id",
      [kaynak],
    )
  ).map((r) => r.event_id);
  const eklenenOlaylar = (
    await satirlar<{ event_id: string }>(
      c,
      "insert into event_person select unnest($1::uuid[]), $2 on conflict do nothing returning event_id",
      [olaylar, hedef],
    )
  ).map((r) => r.event_id);
  await c.query("update person set status = 'birlesti', merged_into = $2 where id = $1", [kaynak, hedef]);
  await c.query(
    "delete from match_candidate where decision = 'bekliyor' and $1 in (person_a, person_b) and $2 not in (person_a, person_b)",
    [kaynak, hedef],
  );
  await c.query(
    `insert into match_candidate (person_a, person_b, score, reasons, decision, decided_by, decided_at)
     values ($1, $2, 1, '{"elle": 1}', 'kabul', $3, now())
     on conflict (person_a, person_b) do update set decision = 'kabul', decided_by = excluded.decided_by, decided_at = now()`,
    [a, b, kim],
  );
  const kayit: BirlesmeKaydi = { durum, iddialar, medya, olaylar, eklenenOlaylar, yayin };
  const m = await tek<{ id: string }>(
    c,
    "insert into person_merge (from_person, into_person, snapshot, decided_by) values ($1, $2, $3, $4) returning id",
    [kaynak, hedef, JSON.stringify(kayit), kim],
    "Birleştirme kaydedilemedi",
  );
  return m.id;
}

/** Birleştirmeyi kayıpsız geri alır. */
export async function ayir(c: ClientBase, kim: Onaylayan, birlesme: string): Promise<void> {
  const m = await tek<{
    from_person: string;
    into_person: string;
    snapshot: BirlesmeKaydi;
    decided_by: string;
  }>(
    c,
    "select * from person_merge where id = $1 and undone_at is null for update",
    [birlesme],
    "Birleştirme yok ya da zaten geri alınmış",
  );
  if (kim === "claude" && m.decided_by === "sahip") throw new OnayHatasi("İnsan kararı değiştirilemez");
  const sonra = await satirlar(
    c,
    `select 1 from person_merge x where x.undone_at is null and x.id <> $1
     and (x.from_person = $2 or (x.into_person = $2 and x.id > $1))`,
    [birlesme, m.into_person],
  );
  if (sonra.length) throw new OnayHatasi("Önce bu kişiye sonradan yapılan birleştirme geri alınmalı");
  const { durum, iddialar, medya, olaylar, eklenenOlaylar, yayin } = m.snapshot;
  await c.query("delete from published_field where person_id = $1 and claim_id = any($2)", [
    m.into_person,
    iddialar,
  ]);
  await c.query("update person set status = 'taslak', merged_into = null where id = $1", [m.from_person]);
  await c.query("update claim set person_id = $2 where id = any($1) and person_id = $3", [
    iddialar,
    m.from_person,
    m.into_person,
  ]);
  await c.query("update media set person_id = $2 where id = any($1)", [medya, m.from_person]);
  await c.query("delete from event_person where person_id = $1 and event_id = any($2)", [
    m.into_person,
    eklenenOlaylar,
  ]);
  await c.query("insert into event_person select unnest($1::uuid[]), $2 on conflict do nothing", [
    olaylar,
    m.from_person,
  ]);
  for (const y of yayin)
    await c.query(
      `insert into published_field (person_id, field, claim_id)
       select $1, $2::field, id from claim where id = $3 and status = 'kabul'`,
      [m.from_person, y.field, y.claim_id],
    );
  if (durum !== "taslak")
    await c.query("update person set status = $2::person_status where id = $1", [m.from_person, durum]);
  await yayinDenetle(c, m.into_person);
  await c.query("update person_merge set undone_at = now() where id = $1", [birlesme]);
  const [a, b] =
    m.from_person < m.into_person ? [m.from_person, m.into_person] : [m.into_person, m.from_person];
  await c.query(
    "update match_candidate set decision = 'bekliyor', decided_by = null, decided_at = null where person_a = $1 and person_b = $2",
    [a, b],
  );
}

/** "Bunlar ayrı kişiler." */
export async function adayReddet(c: ClientBase, kim: Onaylayan, aday: string): Promise<void> {
  const r = await c.query(
    `update match_candidate set decision = 'ret', decided_by = $2, decided_at = now()
     where id = $1 and (decision = 'bekliyor' or ($2 = 'sahip' and decision = 'ret'))`,
    [aday, kim],
  );
  if (!r.rowCount) throw new OnayHatasi("Aday yok ya da karar verilmiş");
}

/** Fotoğrafı hak kaydıyla kabul eder; 10 yıl süresi onaylı şehadet tarihinden hesaplanır. */
export async function fotoKabul(c: ClientBase, kim: Onaylayan, medya: string): Promise<void> {
  const m = await tek<{
    person_id: string;
    rights_basis: string;
    llm_allowed: boolean;
    decided_by: string | null;
  }>(
    c,
    `select m.person_id, m.rights_basis::text, s.llm_allowed, m.decided_by from media m
     join raw_document d on d.id = m.raw_document_id join source s on s.id = d.source_id where m.id = $1 for update of m`,
    [medya],
    "Fotoğraf yok",
  );
  if (kim === "claude" && !m.llm_allowed)
    throw new OnayHatasi("Bu kaynağın fotoğrafını yalnız proje sahibi onaylayabilir");
  if (kim === "claude" && m.decided_by === "sahip") throw new OnayHatasi("İnsan kararı değiştirilemez");
  let tarih: string | null = null;
  if (m.rights_basis === "resmi_kaynakli") {
    const t = (
      await satirlar<{ value: Tarih }>(
        c,
        `select c.value from published_field p join claim c on c.id = p.claim_id
         where p.person_id = $1 and p.field = 'sehadet_tarihi'`,
        [m.person_id],
      )
    )[0];
    tarih = t ? portreYayinTarihi(t.value) : null;
    if (!tarih) throw new OnayHatasi("Onaylı şehadet tarihi olmadan resmî fotoğrafın süresi hesaplanamaz");
  }
  await c.query(
    "update media set status = 'kabul', publish_after = $2, decided_by = $3, decided_at = now() where id = $1",
    [medya, tarih, kim],
  );
}

export async function fotoReddet(
  c: ClientBase,
  kim: Onaylayan,
  medya: string,
  durum: "ret" | "gizli",
): Promise<void> {
  const r = await c.query(
    `update media set status = $2::media_status, decided_by = $3, decided_at = now()
     where id = $1 and ($3 = 'sahip' or decided_by is distinct from 'sahip')`,
    [medya, durum, kim],
  );
  if (!r.rowCount) throw new OnayHatasi("Fotoğraf yok ya da insan kararı var");
}
