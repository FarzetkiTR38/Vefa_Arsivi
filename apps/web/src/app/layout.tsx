import "@fontsource-variable/source-sans-3/wght.css";
import "@fontsource-variable/source-serif-4/wght.css";
import { BAGIMSIZLIK_IBARESI, PROJE_ADI } from "@vefa/core";
import { ACIK, KOYU } from "@vefa/tokens";
import "@vefa/tokens/tokens.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./vefa.css";

export const metadata: Metadata = {
  title: { default: PROJE_ADI, template: `%s · ${PROJE_ADI}` },
  description: "1996'dan bugüne şehitlerimizin kaynaklı, saygılı dijital arşivi.",
  manifest: "/manifest.webmanifest",
  // Herkese açık yayın kararına kadar arama motorlarına kapalı (Görev 7.1).
  robots: process.env.VEFA_TUR === "acik" ? undefined : { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: ACIK.zemin },
    { media: "(prefers-color-scheme: dark)", color: KOYU.zemin },
  ],
};

const CSP = [
  "default-src 'self'",
  "img-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline'",
  `connect-src 'self'${process.env.VEFA_KATKI ? ` ${process.env.VEFA_KATKI}` : ""}`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join("; ");

export default function Yerlesim({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CSP} />
        <meta name="referrer" content="no-referrer" />
      </head>
      <body>
        <a className="atla" href="#icerik">
          İçeriğe geç
        </a>
        <header className="ust">
          <Link href="/" className="marka">
            {PROJE_ADI}
          </Link>
          <nav aria-label="Ana menü">
            <Link href="/">Bugün</Link>
            <Link href="/akis/">Zaman Nehri</Link>
            <Link href="/ara/">Ara</Link>
            <Link href="/emanet/">Emanet</Link>
          </nav>
        </header>
        <main id="icerik" tabIndex={-1}>
          {children}
        </main>
        <footer className="alt">
          <p>{BAGIMSIZLIK_IBARESI}</p>
          <nav aria-label="Alt menü">
            <Link href="/hakkinda/">Hakkında</Link>
            <Link href="/yontem/">Yöntem ve kaynaklar</Link>
            <Link href="/gizlilik/">Gizlilik</Link>
            <Link href="/duzelt/">Düzeltme ve kaldırma</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
