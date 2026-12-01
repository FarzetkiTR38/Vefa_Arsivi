// Aynı gün + aynı yer → ortak olay önerisi. Öneri yayınlanmaz; onaylanınca kişiler olaya bağlanır.
import { anahtar, ilBul, slug, type Tarih } from "@vefa/core";
import type { ClientBase } from "pg";
import { OnayHatasi, type Onaylayan } from "./onay.ts";

export interface OlayGirdi {
  kisi: string;
  tarih: Tarih;
  yer: string;
}
export interface OlayOnerisi {
  tarih: string;
  yer: string;
  kisiler: string[];
}

/** Yalnız günü bilinen ŞEHADET tarihleri; duyuru tarihi ortak olay kanıtı değildir. */
export function olayOnerileri(girdiler: OlayGirdi[]): OlayOnerisi[] {
  const gruplar = new Map<string, OlayOnerisi>();
  for (const g of girdiler) {
    if (g.tarih.tur !== "sehadet" || g.tarih.hassasiyet !== "gun" || !anahtar(g.yer)) continue;
    const k = `${g.tarih.deger} ${anahtar(g.yer)}`;
    const o = gruplar.get(k) ?? { tarih: g.tarih.deger, yer: g.yer, kisiler: [] };
    if (!o.kisiler.includes(g.kisi)) o.kisiler.push(g.kisi);
    gruplar.set(k, o);
  }
  return [...gruplar.values()].filter((o) => o.kisiler.length >= 2);
}

/** Yeni önerileri ekler. Karar verilmiş ya da zaten önerilmiş olaylara dokunmaz. */
export async function olayOner(c: ClientBase): Promise<number> {
  const { rows } = await c.query<OlayGirdi>(
    `select t.person_id as kisi, t.value as tarih, y.value #>> '{}' as yer
     from claim t join claim y on y.person_id = t.person_id and y.raw_record_id = t.raw_record_id and y.field = 'sehadet_yeri'
     join person p on p.id = t.person_id and p.status in ('taslak', 'yayinda')
     where t.field = 'sehadet_tarihi' and t.status <> 'ret' and y.status <> 'ret' order by t.person_id`,
  );
  let yeni = 0;
  await c.query("begin");
  try {
    await c.query("set local vefa.actor = 'olay-onerici'");
    for (const o of olayOnerileri(rows)) {
      const il = ilBul(o.yer);
      const yer = il
        ? (
            await c.query<{ id: number }>(
              `insert into place (province) values ($1)
               on conflict on constraint place_tek do update set province = excluded.province returning id`,
              [il],
            )
          ).rows[0]?.id
        : null;
      const varMi = await c.query("select 1 from event where date_value = $1 and kind = $2", [
        o.tarih,
        anahtar(o.yer),
      ]);
      if (varMi.rowCount) continue;
      const e = await c.query<{ id: string }>(
        "insert into event (kind, date_value, date_precision, place_id, title) values ($1, $2, 'gun', $3, $4) returning id",
        [anahtar(o.yer), o.tarih, yer ?? null, o.yer],
      );
      await c.query("insert into event_person select $1, unnest($2::uuid[])", [e.rows[0]?.id, o.kisiler]);
      yeni++;
    }
    await c.query("commit");
  } catch (e) {
    await c.query("rollback");
    throw e;
  }
  return yeni;
}

/** Özet boş olabilir. Kaynak metninin kopyası kabul edilmez (ILKELER.md). */
export async function olayKabul(
  c: ClientBase,
  kim: Onaylayan,
  olay: string,
  baslik: string,
  ozet: string,
): Promise<void> {
  const b = baslik.trim();
  const z = ozet.trim();
  if (!b) throw new OnayHatasi("Olay başlığı boş olamaz");
  if (z) {
    const kaynak = await c.query<{ metin: string }>(
      `select c.value #>> '{}' as metin from claim c join event_person e on e.person_id = c.person_id
       where e.event_id = $1 and c.field = 'olay'`,
      [olay],
    );
    if (
      kaynak.rows.some((r) => anahtar(r.metin).includes(anahtar(z)) || anahtar(z).includes(anahtar(r.metin)))
    )
      throw new OnayHatasi("Özet kaynak metninin kopyası olamaz; kendi cümlenle yaz");
  }
  const r = await c.query<{ date_value: string | null; slug: string | null }>(
    "select date_value, slug from event where id = $1 and status <> 'ret' for update",
    [olay],
  );
  const e = r.rows[0];
  if (!e) throw new OnayHatasi("Olay yok ya da reddedilmiş");
  let s = e.slug;
  if (!s) {
    const kok = slug(`${b} ${e.date_value ?? ""}`);
    for (let n = 1; ; n++) {
      s = n === 1 ? kok : `${kok}-${String(n)}`;
      if (!(await c.query("select 1 from event where slug = $1", [s])).rowCount) break;
    }
  }
  await c.query(
    "update event set status = 'kabul', title = $2, summary = $3, slug = $4, decided_by = $5 where id = $1",
    [olay, b, z || null, s, kim],
  );
}

export async function olayReddet(c: ClientBase, kim: Onaylayan, olay: string): Promise<void> {
  const r = await c.query("update event set status = 'ret', decided_by = $2 where id = $1", [olay, kim]);
  if (!r.rowCount) throw new OnayHatasi("Olay yok");
}
