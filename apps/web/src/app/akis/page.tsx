import type { Metadata } from "next";
import { Nehir } from "../../lib/istemci.tsx";

export const metadata: Metadata = { title: "Zaman Nehri" };

export default function Sayfa() {
  return (
    <>
      <h1>Zaman Nehri</h1>
      <p className="soluk">En yeniden 1996&apos;ya, kesintisiz.</p>
      <Nehir />
    </>
  );
}
