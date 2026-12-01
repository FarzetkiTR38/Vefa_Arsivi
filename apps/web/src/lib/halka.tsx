import Link from "next/link";
import { gunAdi } from "./ortak.ts";

/**
 * 366 Gün halkası. Her çentik bir gündür; ismi olan gün belirgin, seçili gün al renktedir. Çentik boyu kişi sayısını
 * göstermez: günler yarıştırılmaz.
 */
export function Halka({ gunler, dolu, secili }: { gunler: string[]; dolu: Set<string>; secili: string }) {
  const n = gunler.length;
  const nokta = (i: number, r: number): [string, string] => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [(200 + Math.cos(a) * r).toFixed(1), (200 + Math.sin(a) * r).toFixed(1)];
  };
  const sira = gunler.indexOf(secili);
  return (
    <svg className="halka" viewBox="0 0 400 400" aria-hidden="true">
      {gunler.map((g, i) => {
        const ayBasi = g.endsWith("-01");
        const [x1, y1] = nokta(i, g === secili ? 172 : ayBasi ? 178 : 184);
        const [x2, y2] = nokta(i, 194);
        return (
          <line
            key={g}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            className={g === secili ? "centik secili" : dolu.has(g) ? "centik dolu" : "centik"}
          />
        );
      })}
      {sira >= 0 && (
        <circle cx={nokta(sira, 164)[0]} cy={nokta(sira, 164)[1]} r="3" className="halka-nokta" />
      )}
    </svg>
  );
}

export function GunGecis({ gunler, secili }: { gunler: string[]; secili: string }) {
  const i = gunler.indexOf(secili);
  const once = gunler[(i + gunler.length - 1) % gunler.length] ?? secili;
  const sonra = gunler[(i + 1) % gunler.length] ?? secili;
  return (
    <nav className="gecis" aria-label="Gün geçişi">
      <Link href={`/gun/${once}/`} rel="prev">
        ← {gunAdi(once)}
      </Link>
      <Link href={`/gun/${sonra}/`} rel="next">
        {gunAdi(sonra)} →
      </Link>
    </nav>
  );
}
