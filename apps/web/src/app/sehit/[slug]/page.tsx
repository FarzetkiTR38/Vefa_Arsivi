import { tarihYaz, yaprak } from "@vefa/core";
import type { Kisi, Kunye } from "@vefa/bundle/model";
import type { Metadata } from "next";
import Link from "next/link";
import { dizinOku, kisiOku } from "../../../lib/arsiv.ts";
import { EmanetDugmesi } from "../../../lib/istemci.tsx";
import { gunAdi, tarihMetni } from "../../../lib/ortak.ts";
import { Levha } from "../../../lib/parca.tsx";

type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => dizinOku().kisiler.map((k) => ({ slug: k.slug }));

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const k = kisiOku((await params).slug);
  return {
    title: k.ad,
    description: [k.ad, k.rutbe, k.kurum, tarihMetni(k.tarih)].filter(Boolean).join(", "),
  };
}

function Alan({
  ad,
  deger,
  alan,
  kunye,
}: {
  ad: string;
  deger: string | null;
  alan: string[];
  kunye: Kunye[];
}) {
  if (!deger) return null;
  const satirlar = kunye.filter((k) => alan.includes(k.alan));
  const farkli = satirlar.some(
    (k) => !k.secilen && !satirlar.some((s) => s.secilen && s.deger === k.deger && s.alan === k.alan),
  );
  return (
    <div>
      <dt>{ad}</dt>
      <dd>
        {deger}
        <details open={farkli}>
          <summary>{farkli ? "Kaynaklar farklı söylüyor" : "Kaynağı"}</summary>
          <ul>
            {satirlar.map((s, i) => (
              <li key={String(i)}>
                {(farkli || alan.length > 1) && `“${s.deger}”: `}
                {s.url ? (
                  <a href={s.url} rel="noopener noreferrer">
                    {s.kaynak}
                  </a>
                ) : (
                  s.kaynak
                )}
                , {tarihYaz({ deger: s.alindi, hassasiyet: "gun", tur: "olay" })} tarihinde alındı
              </li>
            ))}
          </ul>
        </details>
      </dd>
    </div>
  );
}

function rozetler(k: Kisi): string[] {
  return [
    k.kaynakSayisi > 1 ? `${String(k.kaynakSayisi)} kaynak` : "Tek kaynak",
    ...(k.aileKatkisi ? ["Aile katkılı"] : []),
    ...(k.celiski ? ["Çelişki var"] : []),
  ];
}

export default async function Profil({ params }: P) {
  const { slug } = await params;
  const k = kisiOku(slug);
  const olay = k.olay ? dizinOku().olaylar.find((o) => o.slug === k.olay) : undefined;
  const gun = k.tarih.tur === "sehadet" ? yaprak(k.tarih) : null;
  return (
    <article className="profil">
      <figure>
        {k.foto ? (
          <>
            <img src={`/veri/${k.foto.yol}`} alt={k.ad} />
            <figcaption>{k.foto.atif}</figcaption>
          </>
        ) : (
          <Levha kisi={k} />
        )}
      </figure>
      <div>
        <h1>{k.ad}</h1>
        <p className="soluk">{[k.rutbe, k.kurum].filter(Boolean).join(" · ")}</p>
        <ul className="rozetler">
          {rozetler(k).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className="eylemler">
          <EmanetDugmesi slug={k.slug} />
          <Link className="dugme" href={`/sukut/?k=${k.slug}`}>
            Sükût
          </Link>
        </p>
        {k.biyografi && <p>{k.biyografi}</p>}
        <dl className="kunye">
          <Alan ad="Ad soyad" deger={k.ad} alan={["ad", "soyad"]} kunye={k.kunye} />
          <Alan ad="Rütbe / unvan" deger={k.rutbe} alan={["rutbe"]} kunye={k.kunye} />
          <Alan ad="Kurum" deger={k.kurum} alan={["kurum"]} kunye={k.kunye} />
          <Alan ad="Şehadet tarihi" deger={tarihMetni(k.tarih)} alan={["sehadet_tarihi"]} kunye={k.kunye} />
          <Alan ad="Şehadet yeri" deger={k.yer} alan={["sehadet_yeri"]} kunye={k.kunye} />
          <Alan
            ad="Doğum tarihi"
            deger={k.dogum && tarihYaz(k.dogum)}
            alan={["dogum_tarihi"]}
            kunye={k.kunye}
          />
          <Alan ad="Doğum yeri" deger={k.dogumYeri} alan={["dogum_yeri"]} kunye={k.kunye} />
          <Alan ad="Memleket" deger={k.memleket} alan={["memleket"]} kunye={k.kunye} />
          <Alan ad="Defin yeri" deger={k.defin} alan={["defin_yeri"]} kunye={k.kunye} />
          <Alan ad="Görev geçmişi" deger={k.gorev} alan={["gorev_gecmisi"]} kunye={k.kunye} />
        </dl>
        {olay && (
          <p>
            Aynı gün, aynı yerde:{" "}
            <Link href={`/olay/${olay.slug}/`}>{olay.kisiler.length} şehidimiz birlikte</Link>
          </p>
        )}
        {gun && (
          <p>
            <Link href={`/gun/${gun}/`}>{gunAdi(gun)} yaprağı</Link>
          </p>
        )}
        <p className="eylemler">
          <Link href={`/duzelt/?k=${k.slug}`}>Düzelt / Belge gönder / Kaldırılsın</Link>
        </p>
      </div>
    </article>
  );
}
