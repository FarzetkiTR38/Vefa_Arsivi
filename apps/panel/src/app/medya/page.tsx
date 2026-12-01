import Link from "next/link";
import { Dugme } from "../../lib/dugme.tsx";
import { medyaKabul, medyaReddet } from "../../lib/eylem.ts";
import { FotoEkle } from "../../lib/foto-ekle.tsx";
import { girisSart } from "../../lib/kapi.ts";
import { AD_SQL, sorgu } from "../../lib/veri.ts";

export default async function Medya() {
  await girisSart();
  const liste = await sorgu<{
    id: string;
    kisi: string;
    ad: string | null;
    dayanak: string;
    atif: string | null;
    durum: string;
    karar: string | null;
    acilis: string | null;
  }>(
    `select m.id, m.person_id as kisi, ${AD_SQL} as ad, m.rights_basis::text as dayanak, m.attribution as atif,
            m.status::text as durum, m.decided_by as karar, m.publish_after::text as acilis
     from media m join person k on k.id = m.person_id
     where m.status = 'bekliyor' or (m.status = 'kabul' and m.decided_by <> 'sahip') order by m.status, m.id limit 60`,
  );
  return (
    <>
      <h1>Fotoğraflar</h1>
      <FotoEkle />
      <div className="sutunlar">
        {liste.map((m) => (
          <section key={m.id} className="kart">
            <img src={`/medya/${m.id}`} alt="" />
            <p>
              <Link href={`/kisi/${m.kisi}`}>{m.ad ?? "(ad yok)"}</Link>
              <br />
              <span className="soluk">
                {m.atif} · {m.dayanak} · {m.durum} {m.karar && `(${m.karar})`}
                {m.acilis && ` · herkese açık: ${m.acilis}`}
              </span>
            </p>
            <p className="eylemler">
              <Dugme tur="ana" eylem={medyaKabul.bind(null, m.id)}>
                Kabul
              </Dugme>
              <Dugme eylem={medyaReddet.bind(null, m.id, false)}>Reddet</Dugme>
              <Dugme tur="tehlike" eylem={medyaReddet.bind(null, m.id, true)}>
                Gizle
              </Dugme>
            </p>
          </section>
        ))}
      </div>
    </>
  );
}
