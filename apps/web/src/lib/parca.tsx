import { tarihYaz } from "@vefa/core";
import { LEVHA, adSigdir, damarlar } from "@vefa/tokens";
import Link from "next/link";
import { tarihNotu, type Ozet } from "./ortak.ts";

/** Fotoğrafı olmayan profilin görseli. Süs değil, adın kendisi. */
export function Levha({ kisi }: { kisi: Pick<Ozet, "slug" | "ad" | "tarih"> }) {
  const { satirlar, boy } = adSigdir(kisi.ad);
  const ust = LEVHA.boy / 2 - ((satirlar.length - 1) * boy * 1.2) / 2;
  return (
    <svg
      className="levha"
      viewBox={`0 0 ${String(LEVHA.en)} ${String(LEVHA.boy)}`}
      role="img"
      aria-label={`${kisi.ad} künye levhası`}
    >
      <rect width={LEVHA.en} height={LEVHA.boy} className="levha-zemin" />
      {damarlar(kisi.slug).map((d) => (
        <path key={d} d={d} className="levha-damar" />
      ))}
      {satirlar.map((s, i) => (
        <text
          key={s + String(i)}
          x={LEVHA.en / 2}
          y={ust + i * boy * 1.2}
          fontSize={boy}
          className="levha-ad"
        >
          {s}
        </text>
      ))}
      <line
        x1={LEVHA.en / 2 - 20}
        x2={LEVHA.en / 2 + 20}
        y1={LEVHA.boy - 62}
        y2={LEVHA.boy - 62}
        className="levha-cizgi"
      />
      <text x={LEVHA.en / 2} y={LEVHA.boy - 34} className="levha-tarih">
        {tarihYaz(kisi.tarih)}
      </text>
    </svg>
  );
}

export function KisiSatiri({ k, yilGoster = false }: { k: Ozet; yilGoster?: boolean }) {
  const not = tarihNotu(k.tarih);
  return (
    <li className="satir">
      {/* Uzun listelerde yüzlerce sayfa önden indirilmesin. */}
      <Link href={`/sehit/${k.slug}/`} prefetch={false}>
        <span className="satir-ad">{k.ad}</span>
        <span className="satir-alt">{[k.rutbe, k.kurum, k.yer].filter(Boolean).join(" · ")}</span>
      </Link>
      <span className="satir-tarih">
        {yilGoster ? k.tarih.deger.slice(0, 4) : tarihYaz(k.tarih)}
        {not && <small>{not}</small>}
      </span>
    </li>
  );
}
