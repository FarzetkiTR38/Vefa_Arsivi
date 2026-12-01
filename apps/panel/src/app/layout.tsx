import type { Metadata } from "next";
import Link from "next/link";
import { cikis } from "../lib/eylem.ts";
import { girisli } from "../lib/kapi.ts";
import "./panel.css";

export const metadata: Metadata = { title: "Vefa Arşivi Paneli", robots: { index: false, follow: false } };

export default async function Yerlesim({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>
        {(await girisli()) && (
          <header>
            <strong>Vefa Arşivi Paneli</strong>
            <nav>
              <Link href="/">Durum</Link>
              <Link href="/onay">Onay</Link>
              <Link href="/eslesme">Eşleşme</Link>
              <Link href="/olaylar">Olaylar</Link>
              <Link href="/medya">Fotoğraf</Link>
              <Link href="/talepler">Talepler</Link>
            </nav>
            <form action={cikis}>
              <button>Çıkış</button>
            </form>
          </header>
        )}
        <main>{children}</main>
      </body>
    </html>
  );
}
