import Link from "next/link";
import { redirect } from "next/navigation";
import { girisSart } from "../../lib/kapi.ts";
import { AD_SQL, UUID, sorgu } from "../../lib/veri.ts";

/** Taslaklar, devredilen onay taşıyanlar ve kararından sonra yeni bilgi gelenler; yakın yıllardan geriye. Eşleşme
 * kararı bekleyen kişi önce eşleşme ekranında çözülür. `sonra`: listede bu kişiden sonrakine geç. */
export default async function Onay({
  searchParams,
}: {
  searchParams: Promise<{ sonra?: string; liste?: string }>;
}) {
  await girisSart();
  const { sonra, liste } = await searchParams;
  const kisiler = await sorgu<{ id: string; ad: string | null; tarih: string | null; bekleyen: number }>(
    `select k.id, ${AD_SQL} as ad, t.tarih, t.bekleyen from person k join (
       select person_id, max(value->>'deger') filter (where field = 'sehadet_tarihi') as tarih,
              count(*) filter (where status = 'bekliyor' or (status = 'kabul' and decided_by <> 'sahip'))::int as bekleyen,
              max(created_at) filter (where status = 'bekliyor') > max(decided_at) as yeni
       from claim group by 1) t on t.person_id = k.id
     where k.status in ('taslak', 'yayinda') and t.bekleyen > 0
       and (k.status = 'taslak' or t.yeni or exists (
         select 1 from published_field p join claim c on c.id = p.claim_id
         where p.person_id = k.id and c.decided_by <> 'sahip'))
       and not exists (select 1 from match_candidate m where m.decision = 'bekliyor' and k.id in (m.person_a, m.person_b))
     order by t.tarih desc nulls last, k.id`,
  );
  if (!liste) {
    const i = sonra && UUID.test(sonra) ? kisiler.findIndex((k) => k.id === sonra) : -1;
    const hedef = kisiler[i + 1];
    if (hedef) redirect(`/kisi/${hedef.id}`);
  }
  return (
    <>
      <h1>Onay kuyruğu</h1>
      <p>{kisiler.length ? `${String(kisiler.length)} kişi bekliyor.` : "Kuyruk boş."}</p>
      <table>
        <tbody>
          {kisiler.slice(0, 500).map((k) => (
            <tr key={k.id}>
              <td>
                <Link href={`/kisi/${k.id}`}>{k.ad ?? "(ad yok)"}</Link>
              </td>
              <td>{k.tarih}</td>
              <td>{k.bekleyen} alan</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
