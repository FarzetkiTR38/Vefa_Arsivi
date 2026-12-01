import { adaylar, cokGuclu, type Profil, type Tarih } from "@vefa/core";
import type { ClientBase } from "pg";

interface Satir {
  id: string;
  kaynak: string;
  kayit: string;
  alan: string;
  deger: unknown;
}

const LISTELER: Record<string, "kurumlar" | "rutbeler" | "yerler" | "babaAdlari"> = {
  kurum: "kurumlar",
  rutbe: "rutbeler",
  sehadet_yeri: "yerler",
  baba_adi: "babaAdlari",
};

/** Reddedilmemiş iddialardan kişi profilleri. */
export async function profiller(c: ClientBase): Promise<Profil[]> {
  const { rows } = await c.query<Satir>(
    `select p.id, s.code as kaynak, c.raw_record_id as kayit, c.field::text as alan, c.value as deger
     from person p join claim c on c.person_id = p.id
     join raw_record r on r.id = c.raw_record_id join raw_document d on d.id = r.document_id
     join source s on s.id = d.source_id
     where p.status in ('taslak', 'yayinda', 'gizli') and c.status <> 'ret'
     order by p.id, c.id`,
  );
  const sonuc = new Map<string, Profil>();
  const adlar = new Map<string, { ad?: string; soyad?: string }>();
  for (const s of rows) {
    let p = sonuc.get(s.id);
    if (!p) {
      p = {
        id: s.id,
        kaynaklar: [],
        adlar: [],
        tarihler: [],
        kurumlar: [],
        rutbeler: [],
        yerler: [],
        babaAdlari: [],
        dogumTarihleri: [],
      };
      sonuc.set(s.id, p);
    }
    if (!p.kaynaklar.includes(s.kaynak)) p.kaynaklar.push(s.kaynak);
    const liste = LISTELER[s.alan];
    if (liste) p[liste].push(String(s.deger));
    else if (s.alan === "sehadet_tarihi") p.tarihler.push(s.deger as Tarih);
    else if (s.alan === "dogum_tarihi") p.dogumTarihleri.push(s.deger as Tarih);
    else if (s.alan === "ad" || s.alan === "soyad") {
      // Ad ve soyad aynı kaydın parçalarıdır; farklı kaynakların parçaları karıştırılmaz.
      const k = `${s.id} ${s.kayit}`;
      adlar.set(k, { ...adlar.get(k), [s.alan]: String(s.deger) });
    }
  }
  for (const [k, a] of adlar) {
    const p = sonuc.get(k.slice(0, 36));
    // Yalnız soyadı düzelten kayıt tek başına ad sayılmaz.
    if (p && a.ad) p.adlar.push(a.soyad ? `${a.ad} ${a.soyad}` : a.ad);
  }
  return [...sonuc.values()].filter((p) => p.adlar.length);
}

export interface EslestirmeRaporu {
  kisi: number;
  aday: number;
  cokGuclu: number;
}

/** Bekleyen adayları yeniler. Verilmiş kararlara (kabul/ret) dokunmaz; hiçbir kişiyi birleştirmez. */
export async function eslestir(c: ClientBase): Promise<EslestirmeRaporu> {
  const ps = await profiller(c);
  const bulunan = adaylar(ps);
  await c.query("begin");
  try {
    await c.query("set local vefa.actor = 'eslestirici'");
    await c.query(
      `delete from match_candidate m where decision = 'bekliyor'
       and not exists (select 1 from unnest($1::uuid[], $2::uuid[]) as y(a, b) where y.a = m.person_a and y.b = m.person_b)`,
      [bulunan.map((x) => x.a), bulunan.map((x) => x.b)],
    );
    for (const x of bulunan)
      await c.query(
        `insert into match_candidate (person_a, person_b, score, reasons, must_review) values ($1, $2, $3, $4, $5)
         on conflict (person_a, person_b) do update
           set score = excluded.score, reasons = excluded.reasons, must_review = excluded.must_review
           where match_candidate.decision = 'bekliyor'
             and (match_candidate.reasons, match_candidate.must_review) is distinct from (excluded.reasons, excluded.must_review)`,
        [x.a, x.b, x.skor, JSON.stringify(x.gerekce), x.incele],
      );
    await c.query("commit");
  } catch (e) {
    await c.query("rollback");
    throw e;
  }
  return { kisi: ps.length, aday: bulunan.length, cokGuclu: bulunan.filter(cokGuclu).length };
}
