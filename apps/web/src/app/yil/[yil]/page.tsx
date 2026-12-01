import type { Metadata } from "next";
import { dizinOku, yillar } from "../../../lib/arsiv.ts";
import { nehir } from "../../../lib/ortak.ts";
import { KisiSatiri } from "../../../lib/parca.tsx";

type P = { params: Promise<{ yil: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => yillar().map(({ yil }) => ({ yil }));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: `${(await params).yil} yılı` };
}

export default async function Yil({ params }: P) {
  const { yil } = await params;
  return (
    <>
      <h1>{yil}</h1>
      {nehir(dizinOku().kisiler.filter((k) => k.tarih.deger.startsWith(yil))).map((b) => (
        <section key={b.kimlik}>
          <h2>{b.baslik}</h2>
          <ul className="satirlar">
            {b.kisiler.map((k) => (
              <KisiSatiri key={k.slug} k={k} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
