import { Dugme } from "../../lib/dugme.tsx";
import { ayriKisiler, kisileriBirlestir } from "../../lib/eylem.ts";
import { girisSart } from "../../lib/kapi.ts";
import { ALAN_ADI, degerYaz, iddialar, sorgu, type Iddia } from "../../lib/veri.ts";

interface AdaySatiri {
  id: string;
  person_a: string;
  person_b: string;
  score: number;
  must_review: boolean;
  reasons: { uyari?: string[] };
}

export default async function Eslesme() {
  await girisSart();
  const adaylar = await sorgu<AdaySatiri>(
    `select id, person_a, person_b, score, must_review, reasons from match_candidate
     where decision = 'bekliyor' order by must_review, score desc, id limit 50`,
  );
  const ciftler = await Promise.all(
    adaylar.map(async (a) => ({ a, sol: await iddialar(a.person_a), sag: await iddialar(a.person_b) })),
  );
  const yaz = (l: Iddia[], alan: string) =>
    [...new Set(l.filter((i) => i.field === alan).map((i) => degerYaz(alan, i.value)))].join(" / ");
  return (
    <>
      <h1>Eşleşme adayları</h1>
      {!ciftler.length && <p>Bekleyen aday yok.</p>}
      {ciftler.map(({ a, sol, sag }) => {
        const alanlar = [...new Set([...sol, ...sag].map((i) => i.field))];
        return (
          <section key={a.id} className="kart">
            <p>
              <b>%{Math.round(a.score * 100)}</b> {a.must_review ? "· incele" : "· çok güçlü"}
              {a.reasons.uyari && <span className="hata"> {a.reasons.uyari.join(", ")}</span>}
            </p>
            <table>
              <thead>
                <tr>
                  <th>Alan</th>
                  <th>{[...new Set(sol.map((i) => i.kaynak))].join(", ")}</th>
                  <th>{[...new Set(sag.map((i) => i.kaynak))].join(", ")}</th>
                </tr>
              </thead>
              <tbody>
                {alanlar.map((f) => (
                  <tr key={f}>
                    <td>{ALAN_ADI[f] ?? f}</td>
                    <td>{yaz(sol, f)}</td>
                    <td>
                      {yaz(sol, f) === yaz(sag, f) ? (
                        <span className="soluk">{yaz(sag, f)}</span>
                      ) : (
                        <b>{yaz(sag, f)}</b>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="eylemler">
              <Dugme tur="ana" eylem={kisileriBirlestir.bind(null, a.person_b, a.person_a)}>
                Aynı kişi, birleştir
              </Dugme>
              <Dugme eylem={ayriKisiler.bind(null, a.id)}>Ayrı kişiler</Dugme>
            </p>
          </section>
        );
      })}
    </>
  );
}
