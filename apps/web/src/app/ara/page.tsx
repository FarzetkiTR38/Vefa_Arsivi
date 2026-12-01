import type { Metadata } from "next";
import { Arama } from "../../lib/istemci.tsx";

export const metadata: Metadata = { title: "Ara" };

export default function Sayfa() {
  return (
    <>
      <h1>Ara</h1>

      <Arama />
    </>
  );
}
