import { girisSart } from "../../lib/kapi.ts";
import { OlayFormu } from "../../lib/olay-formu.tsx";
import { AD_SQL, sorgu } from "../../lib/veri.ts";

export default async function Olaylar() {
  await girisSart();
  const liste = await sorgu<{
    id: string;
    baslik: string;
    ozet: string | null;
    tarih: string | null;
    durum: string;
    karar: string | null;
    kisiler: string[];
    metinler: string[] | null;
  }>(
    `select e.id, e.title as baslik, e.summary as ozet, e.date_value as tarih, e.status::text as durum,
            e.decided_by as karar, array_agg(distinct ${AD_SQL}) as kisiler,
            (select array_agg(distinct c.value #>> '{}') from claim c join event_person y on y.person_id = c.person_id
             where y.event_id = e.id and c.field = 'olay' and c.status <> 'ret') as metinler
     from event e join event_person x on x.event_id = e.id join person k on k.id = x.person_id
     where e.status <> 'ret' group by e.id order by e.status, e.date_value desc limit 100`,
  );
  return (
    <>
      <h1>Olaylar</h1>
      <p className="soluk">
        Aynı gün ve aynı yerde şehit olanlar. Özet, kaynak metninin kopyası olamaz: 1–3 sade cümle, ayrıntı
        yok.
      </p>
      {!liste.length && <p>Öneri yok.</p>}
      {liste.map((o) => (
        <section key={o.id} className="kart">
          <p>
            <b>{o.tarih}</b> · {o.kisiler.join(", ")} · {o.durum} {o.karar && `(${o.karar})`}
          </p>
          {o.metinler?.map((m) => (
            <blockquote key={m} className="soluk">
              {m}
            </blockquote>
          ))}
          <OlayFormu id={o.id} baslik={o.baslik} ozet={o.ozet ?? ""} />
        </section>
      ))}
    </>
  );
}
