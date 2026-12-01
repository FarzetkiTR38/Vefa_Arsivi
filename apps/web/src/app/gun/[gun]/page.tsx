import type { Metadata } from "next";
import { gunKisileri, gunler } from "../../../lib/arsiv.ts";
import { GunGecis, Halka } from "../../../lib/halka.tsx";
import { gunAdi } from "../../../lib/ortak.ts";
import { KisiSatiri } from "../../../lib/parca.tsx";

type P = { params: Promise<{ gun: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => gunler().map((gun) => ({ gun }));
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const ad = gunAdi((await params).gun);
  return { title: ad, description: `${ad} günü şehit olanlar.` };
}

let dolu: Set<string> | undefined;

export default async function Gun({ params }: P) {
  const { gun } = await params;
  const hepsi = gunler();
  dolu ??= new Set(hepsi.filter((g) => gunKisileri(g).length > 0));
  const kisiler = gunKisileri(gun);
  return (
    <>
      <Halka gunler={hepsi} dolu={dolu} secili={gun} />
      <p className="ust-yazi">366 Gün</p>
      <h1 className="gun-basligi">{gunAdi(gun)}</h1>
      {kisiler.length ? (
        <ul className="satirlar">
          {kisiler.map((k) => (
            <KisiSatiri key={k.slug} k={k} yilGoster />
          ))}
        </ul>
      ) : (
        <p className="bos">Arşivimizde bu gün için kayıtlı bir isim henüz yok.</p>
      )}
      <GunGecis gunler={hepsi} secili={gun} />
    </>
  );
}
