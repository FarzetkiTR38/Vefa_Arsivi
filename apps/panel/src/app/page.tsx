import { girisSart } from "../lib/kapi.ts";
import { sorgu } from "../lib/veri.ts";

// Kıyas: ARASTIRMA.md (yalnız hedef kontrolü, kaynak değil)
const KIYAS: Record<string, number> = { "1996-2009": 3101, "2010-2016": 2110, "2017-2026": 1571 };

interface Say {
  ad: string;
  n: number;
}

const DONEM = `case when y < 2010 then '1996-2009' when y < 2017 then '2010-2016' else '2017-2026' end`;

export default async function Durum() {
  await girisSart();
  const [durum, kaynak, donem, alan, celiski, bekleyen, onaylayan] = await Promise.all([
    sorgu<Say>("select status::text as ad, count(*)::int as n from person group by 1 order by 1"),
    sorgu<Say>(
      `select s.name as ad, count(distinct c.person_id)::int as n from source s
       left join raw_document d on d.source_id = s.id left join raw_record r on r.document_id = d.id
       left join claim c on c.raw_record_id = r.id group by 1 order by 2 desc`,
    ),
    sorgu<Say>(
      `select ${DONEM} as ad, count(*)::int as n from (
         select c.person_id, min(substr(c.value->>'deger', 1, 4)::int) as y from claim c
         join person p on p.id = c.person_id and p.status <> 'birlesti'
         where c.field = 'sehadet_tarihi' and c.status <> 'ret' group by 1) t group by 1 order by 1`,
    ),
    sorgu<Say>(
      `select f.ad, count(p.id)::int as n from unnest(enum_range(null::field)) as f(ad)
       left join person p on p.status <> 'birlesti' and not exists (
         select 1 from claim c where c.person_id = p.id and c.field = f.ad and c.status <> 'ret')
       where f.ad::text not in ('baba_adi', 'olay_turu') group by f.ad order by 2 desc`,
    ),
    sorgu<Say>(
      `select field::text as ad, count(*)::int as n from (
         select person_id, field from claim where status <> 'ret' group by 1, 2 having count(distinct value) > 1) t
       group by 1 order by 2 desc`,
    ),
    sorgu<Say>(
      `select 'Bekleyen iddia' as ad, count(*)::int as n from claim where status = 'bekliyor'
       union all select 'Bekleyen eşleşme', count(*)::int from match_candidate where decision = 'bekliyor'
       union all select 'Bekleyen fotoğraf', count(*)::int from media where status = 'bekliyor'
       union all select 'Bekleyen olay', count(*)::int from event where status = 'bekliyor'
       union all select 'Bekleyen talep', count(*)::int from contribution where status = 'bekliyor'`,
    ),
    sorgu<Say>(
      `select coalesce(c.decided_by, '?') as ad, count(*)::int as n from published_field p
       join claim c on c.id = p.claim_id group by 1 order by 1`,
    ),
  ]);
  const Tablo = ({ baslik, satir }: { baslik: string; satir: Say[] }) => (
    <section className="kart">
      <h2>{baslik}</h2>
      <table>
        <tbody>
          {satir.map((s) => (
            <tr key={s.ad}>
              <td>{s.ad}</td>
              <td>
                {s.n}
                {baslik === "Dönem" && KIYAS[s.ad] && <span className="soluk"> / kıyas {KIYAS[s.ad]}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
  return (
    <>
      <h1>Durum</h1>
      <div className="sutunlar">
        <Tablo baslik="Bekleyen işler" satir={bekleyen} />
        <Tablo baslik="Kişiler" satir={durum} />
        <Tablo baslik="Dönem" satir={donem} />
        <Tablo baslik="Yayındaki alanları onaylayan" satir={onaylayan} />
        <Tablo baslik="Kaynağa göre kişi" satir={kaynak} />
        <Tablo baslik="Eksik alanlar" satir={alan} />
        <Tablo baslik="Çelişen alanlar" satir={celiski} />
      </div>
    </>
  );
}
