import { tarihYaz } from "@vefa/core";
import type { Metadata } from "next";
import { dizinOku } from "../../../lib/arsiv.ts";
import { KisiSatiri } from "../../../lib/parca.tsx";

type P = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
// Statik dışa aktarma en az bir yol ister; olay yoksa 404 gösteren boş yol üretilir.
export const generateStaticParams = () => {
  const o = dizinOku().olaylar.map(({ slug }) => ({ slug }));
  return o.length ? o : [{ slug: "yok" }];
};
const bul = async (params: P["params"]) => {
  const { slug } = await params;
  return dizinOku().olaylar.find((o) => o.slug === slug);
};
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const o = await bul(params);
  return { title: o ? `${o.baslik}${o.tarih ? `, ${tarih(o.tarih)}` : ""}` : "Olay bulunamadı" };
}

const tarih = (deger: string) =>
  tarihYaz({
    deger,
    hassasiyet: deger.length === 10 ? "gun" : deger.length === 7 ? "ay" : "yil",
    tur: "olay",
  });

export default async function Olay({ params }: P) {
  const o = await bul(params);
  if (!o) return <p className="bos">Olay bulunamadı.</p>;
  const kisiler = dizinOku().kisiler.filter((k) => o.kisiler.includes(k.slug));
  return (
    <>
      <p className="ust-yazi">Aynı gün, aynı yerde</p>
      <h1>{o.baslik}</h1>
      {o.tarih && <p>{tarih(o.tarih)}</p>}
      {o.ozet && <p>{o.ozet}</p>}
      <ul className="satirlar">
        {kisiler.map((k) => (
          <KisiSatiri key={k.slug} k={k} />
        ))}
      </ul>
    </>
  );
}
