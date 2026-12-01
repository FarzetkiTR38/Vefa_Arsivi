import type { Metadata } from "next";
import { Emanetler } from "../../lib/istemci.tsx";

export const metadata: Metadata = { title: "Emanetlerim" };

export default function Sayfa() {
  return (
    <>
      <h1>Emanetlerim</h1>
      <p className="soluk">
        Emanet, bir şehidimizin yıl dönümünü unutmama sözüdür. Seçimin yalnız bu cihazda durur; hesap yoktur,
        kimse göremez.
      </p>
      <Emanetler />
    </>
  );
}
