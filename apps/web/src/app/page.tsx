import { dizinOku, gunler, manifest } from "../lib/arsiv.ts";
import { Bugun } from "../lib/istemci.tsx";

export default function Ana() {
  const m = manifest();
  return (
    <>
      <Bugun />
      <p className="soluk">
        Arşivde şu an {m.kisi} şehidimiz var ve tamamlanmış değil. {dolu()} günün yaprağında en az bir isim
        bulunuyor.
      </p>
    </>
  );
}

function dolu(): number {
  const g = new Set(
    dizinOku()
      .kisiler.filter((k) => k.tarih.tur === "sehadet" && k.tarih.hassasiyet === "gun")
      .map((k) => k.tarih.deger.slice(5)),
  );
  return gunler().filter((x) => g.has(x)).length;
}
