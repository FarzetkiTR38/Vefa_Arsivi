// Devredilen onay (proje sahibi, 1 Aralık 2026). Her karar 'claude' adıyla kaydedilir, insan kararına dokunmaz,
// MSB kaydına uygulanmaz ve herkese açık pakete girmez. Kurala uymayan her şey insana bekler.
import { anahtar, kapsamda, yerKisa, type Tarih } from "@vefa/core";
import type { ClientBase } from "pg";
import { olayKabul } from "./olay.ts";
import { OnayHatasi, birlestir, fotoKabul, islem, kabulEt, reddet, yayinla } from "./onay.ts";

const UNVAN =
  /(^| )(sehit|sehidimiz|polis|memur|memuru|komiser|bascomiser|baskomiser|mudur|muduru|amir|amiri|bekci|bekcisi|cavus|onbasi|yardimcisi|sinif|pilot|isci|asci|teknisyen|hizmetli|er|uzman|astsubay)( |$)/;

/** İnsan adı gibi duran, içine unvan ya da başka bir kişi karışmamış tam ad. */
export function adGuvenli(tamAd: string): boolean {
  return (
    /^[\p{L}][\p{L}\p{M}'’. -]*$/u.test(tamAd) &&
    tamAd.trim().split(/\s+/).length >= 2 &&
    tamAd.trim().split(/\s+/).length <= 6 &&
    tamAd.split(/[\s-]+/).every((s) => s.length >= 2) &&
    !UNVAN.test(anahtar(tamAd))
  );
}

interface Satir {
  id: string;
  alan: string;
  deger: unknown;
  durum: string;
  karar: string | null;
  llm: boolean;
}

async function iddialar(c: ClientBase, kisi: string): Promise<Satir[]> {
  return (
    await c.query<Satir>(
      `select c.id, c.field::text as alan, c.value as deger, c.status::text as durum, c.decided_by as karar,
              s.llm_allowed as llm
       from claim c join raw_record r on r.id = c.raw_record_id join raw_document d on d.id = r.document_id
       join source s on s.id = d.source_id where c.person_id = $1 and c.status <> 'ret' order by c.id`,
      [kisi],
    )
  ).rows;
}

/** Onaylanacak iddialar; kurala uymuyorsa nedeni. */
export function karar(satirlar: Satir[]): { kabul: string[] } | { bekle: string } {
  if (!satirlar.length) return { bekle: "iddia yok" };
  if (satirlar.some((s) => !s.llm)) return { bekle: "kaynak yapay zekâya kapalı" };
  const al = (alan: string) => satirlar.filter((s) => s.alan === alan);
  const tekMi = (l: Satir[]) => new Set(l.map((s) => anahtar(String(s.deger)))).size === 1;

  const [ad] = al("ad");
  const soyadlar = al("soyad");
  if (!ad) return { bekle: "ad yok" };
  if (!tekMi(al("ad")) || (soyadlar.length && !tekMi(soyadlar))) return { bekle: "ad çelişiyor" };
  const tamAd = [ad.deger, soyadlar[0]?.deger].filter(Boolean).join(" ");
  if (!adGuvenli(tamAd)) return { bekle: "ad elle bakılmalı" };

  if (!al("kurum").length || !tekMi(al("kurum"))) return { bekle: "kurum yok ya da çelişiyor" };

  const tarihler = al("sehadet_tarihi").map((s) => ({ id: s.id, t: s.deger as Tarih }));
  const sehadet = tarihler.filter((x) => x.t.tur === "sehadet");
  if (!sehadet.length) return { bekle: "kaynakta açık şehadet tarihi yok" };
  if (new Set(sehadet.map((x) => x.t.deger)).size > 1) return { bekle: "şehadet tarihi çelişiyor" };
  const t = sehadet[0];
  if (!t || !kapsamda(t.t) || t.t.deger > new Date().toISOString().slice(0, 10))
    return { bekle: "tarih kapsam dışı" };
  // Liste tarihi şehadetten önce ya da bir yıldan çok sonra ise iki bilgi birbirini tutmuyor demektir.
  const gun = (x: Tarih) => Date.parse(x.deger);
  for (const { t: d } of tarihler.filter((x) => x.t.tur === "duyuru" && x.t.hassasiyet === "gun")) {
    const fark = (gun(d) - gun(t.t)) / 86_400_000;
    if (fark < -1 || fark > 366) return { bekle: "liste tarihi şehadet tarihiyle tutarsız" };
  }

  const kabul = [ad.id, t.id, al("kurum")[0]?.id, soyadlar[0]?.id];
  if (al("rutbe").length && tekMi(al("rutbe"))) kabul.push(al("rutbe")[0]?.id);
  // Yer ham hâliyle kabul edilir; yayında yalnız il/ilçe düzeyi gösterilir (yerKisa).
  const yerler = al("sehadet_yeri");
  if (yerler.length && tekMi(yerler) && yerKisa(String(yerler[0]?.deger))) kabul.push(yerler[0]?.id);
  return { kabul: kabul.filter((x): x is string => x !== undefined) };
}

/** Ayrıştırıcı düzeltilince geride kalan eski yorumlar: aynı kaynak kaydının son sürümünde artık yazmayanlar. */
export async function eskiYorumlar(c: ClientBase): Promise<number> {
  const { rows } = await c.query<{ id: string }>(
    `with son as (
       select distinct on (d.source_id, r.source_key) d.source_id, r.source_key, r.id, r.parsed
       from raw_record r join raw_document d on d.id = r.document_id
       order by d.source_id, r.source_key, r.created_at desc, r.id desc)
     select c.id from claim c join raw_record r on r.id = c.raw_record_id join raw_document d on d.id = r.document_id
     join source s on s.id = d.source_id and s.llm_allowed
     join son on son.source_id = d.source_id and son.source_key = r.source_key
     where (c.status = 'bekliyor' or (c.status = 'kabul' and c.decided_by = 'claude')) and son.parsed->'alanlar' is not null
       and (son.parsed->'alanlar'->(c.field::text)) is distinct from c.value`,
  );
  await islem(c, "claude", async () => {
    for (const r of rows) await reddet(c, "claude", r.id);
    // Adı insanca onaylanmamış kişinin adresi henüz kalıcı değildir; düzelen ada göre yeniden verilir.
    await c.query(
      `update person p set slug = null where p.status = 'taslak' and p.slug is not null
       and exists (select 1 from claim c where c.person_id = p.id and c.field in ('ad', 'soyad') and c.id = any($1))
       and not exists (select 1 from claim c where c.person_id = p.id and c.decided_by = 'sahip' and c.field in ('ad', 'soyad'))`,
      [rows.map((r) => r.id)],
    );
  });
  return rows.length;
}

interface Aday {
  id: string;
  a: string;
  b: string;
}

/** Kaynakları ayrı ya da aynı; adı, kurumu ve günü birebir, rütbesi çelişmeyen çift. */
export function ayniKisi(p: Satir[], q: Satir[]): boolean {
  const deger = (l: Satir[], alan: string) => l.filter((s) => s.alan === alan).map((s) => s.deger);
  const ad = (l: Satir[]) => anahtar([deger(l, "ad")[0], deger(l, "soyad")[0]].filter(Boolean).join(" "));
  const kume = (l: Satir[], alan: string) => new Set(deger(l, alan).map((v) => anahtar(String(v))));
  const kesisir = (x: Set<string>, y: Set<string>) => [...x].some((v) => y.has(v));
  if ([...p, ...q].some((s) => !s.llm)) return false;
  if (!ad(p) || ad(p) !== ad(q)) return false;
  for (const alan of ["kurum", "baba_adi", "dogum_tarihi", "rutbe"]) {
    const [x, y] = [kume(p, alan), kume(q, alan)];
    if (x.size && y.size && !kesisir(x, y)) return false;
  }
  const gunler = (l: Satir[]) =>
    (deger(l, "sehadet_tarihi") as Tarih[]).filter((t) => t.hassasiyet === "gun").map((t) => t.deger);
  return gunler(p).some((g) => gunler(q).includes(g));
}

export interface DevirRaporu {
  eskiYorum: number;
  birlesen: number;
  yayinlanan: number;
  foto: number;
  olay: number;
  bekleyen: Record<string, number>;
}

export async function devredilenOnay(c: ClientBase): Promise<DevirRaporu> {
  const rapor: DevirRaporu = {
    eskiYorum: await eskiYorumlar(c),
    birlesen: 0,
    yayinlanan: 0,
    foto: 0,
    olay: 0,
    bekleyen: {},
  };
  const beklet = (neden: string) => (rapor.bekleyen[neden] = (rapor.bekleyen[neden] ?? 0) + 1);

  const adaylar = await c.query<Aday>(
    "select id, person_a as a, person_b as b from match_candidate where decision = 'bekliyor' order by id",
  );
  for (const x of adaylar.rows) {
    const durumlar = await c.query("select 1 from person where id in ($1, $2) and status = 'birlesti'", [
      x.a,
      x.b,
    ]);
    if (durumlar.rowCount) continue;
    if (!ayniKisi(await iddialar(c, x.a), await iddialar(c, x.b))) continue;
    await islem(c, "claude", () => birlestir(c, "claude", x.b, x.a));
    rapor.birlesen++;
  }

  const kisiler = await c.query<{ id: string; aday: boolean }>(
    `select p.id, exists (select 1 from match_candidate m where m.decision = 'bekliyor' and p.id in (m.person_a, m.person_b)) as aday
     from person p where p.status = 'taslak' order by p.id`,
  );
  for (const k of kisiler.rows) {
    if (k.aday) {
      beklet("eşleşme kararı bekliyor");
      continue;
    }
    const s = karar(await iddialar(c, k.id));
    if ("bekle" in s) {
      beklet(s.bekle);
      continue;
    }
    try {
      await islem(c, "claude", async () => {
        for (const i of s.kabul) await kabulEt(c, "claude", i);
        await yayinla(c, k.id);
      });
      rapor.yayinlanan++;
    } catch (e) {
      if (!(e instanceof OnayHatasi)) throw e;
      beklet(e.message);
    }
  }

  const fotolar = await c.query<{ id: string }>(
    `select m.id from media m join person p on p.id = m.person_id and p.status = 'yayinda'
     where m.status = 'bekliyor' and m.rights_basis = 'resmi_kaynakli' order by m.id`,
  );
  for (const f of fotolar.rows) {
    await islem(c, "claude", () => fotoKabul(c, "claude", f.id));
    rapor.foto++;
  }

  const olaylar = await c.query<{ id: string; title: string }>(
    `select e.id, e.title from event e where e.status = 'bekliyor' and not exists (
       select 1 from event_person x join person p on p.id = x.person_id where x.event_id = e.id and p.status <> 'yayinda')
     order by e.id`,
  );
  for (const o of olaylar.rows) {
    const yer = yerKisa(o.title);
    if (!yer) continue;
    // Özet yazılmaz: yalnız yer ve gün ortaklığı söylenir.
    await islem(c, "claude", () => olayKabul(c, "claude", o.id, yer, ""));
    rapor.olay++;
  }
  return rapor;
}
