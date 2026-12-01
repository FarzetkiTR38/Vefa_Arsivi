"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { iddiaGeriAl, iddiaReddet, onayla, type Sonuc } from "./eylem.ts";

export interface Satir {
  id: string;
  alan: string;
  alanAdi: string;
  deger: string;
  alinti: string | null;
  kaynak: string;
  url: string | null;
  durum: string;
  karar: string | null;
  yayinda: boolean;
}

/** Alan başına tek seçim. Enter: seçilenleri onayla + yayınla + sıradaki. */
export function Kuyruk({
  kisi,
  satirlar,
  siradaki,
  secim,
}: {
  kisi: string;
  satirlar: Satir[];
  siradaki: string;
  secim: Record<string, string>;
}) {
  const [secilen, setSecilen] = useState(secim);
  const [hata, setHata] = useState("");
  const [bekle, baslat] = useTransition();
  const yol = useRouter();

  const yap = (is: () => Promise<Sonuc>, sonra?: string) => {
    if (bekle) return;
    baslat(async () => {
      const s = await is();
      setHata(s.tamam ? "" : s.hata);
      if (s.tamam && sonra) yol.push(sonra);
    });
  };

  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      const h = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || /^(TEXTAREA|SELECT)$/.test(h.tagName)) return;
      if (e.key === "Enter" && h.tagName !== "BUTTON" && h.tagName !== "A") {
        e.preventDefault();
        yap(() => onayla(kisi, Object.values(secilen), true), siradaki);
      } else if (e.key === "s") yol.push(siradaki);
    };
    window.addEventListener("keydown", tus);
    return () => {
      window.removeEventListener("keydown", tus);
    };
  });

  return (
    <>
      {hata && (
        <p role="alert" className="hata yapiskan">
          {hata}
        </p>
      )}
      <table>
        <thead>
          <tr>
            <th>Seç</th>
            <th>Alan</th>
            <th>Değer</th>
            <th>Kaynakta geçen</th>
            <th>Kaynak</th>
            <th>Durum</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {satirlar.map((s) => (
            <tr key={s.id} className={s.durum}>
              <td>
                <input
                  type="checkbox"
                  aria-label={`${s.alanAdi}: ${s.deger}`}
                  disabled={s.durum === "ret"}
                  checked={secilen[s.alan] === s.id}
                  onChange={(e) => {
                    const yeni = Object.fromEntries(Object.entries(secilen).filter(([a]) => a !== s.alan));
                    setSecilen(e.target.checked ? { ...yeni, [s.alan]: s.id } : yeni);
                  }}
                />
              </td>
              <td>{s.alanAdi}</td>
              <td>
                <b>{s.deger}</b>
              </td>
              <td className="soluk">{s.alinti}</td>
              <td>
                {s.url?.startsWith("https://") ? (
                  <a href={s.url} target="_blank" rel="noreferrer noopener">
                    {s.kaynak}
                  </a>
                ) : (
                  s.kaynak
                )}
              </td>
              <td>
                {s.durum}
                {s.karar && ` (${s.karar})`}
                {s.yayinda && " · seçili"}
              </td>
              <td>
                {s.durum !== "ret" && (
                  <button
                    type="button"
                    onClick={() => {
                      yap(() => iddiaReddet(s.id));
                    }}
                  >
                    Reddet
                  </button>
                )}
                {s.durum !== "bekliyor" && (
                  <button
                    type="button"
                    onClick={() => {
                      yap(() => iddiaGeriAl(s.id));
                    }}
                  >
                    Geri al
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="eylemler">
        <button
          type="button"
          className="ana"
          disabled={bekle}
          onClick={() => {
            yap(() => onayla(kisi, Object.values(secilen), true), siradaki);
          }}
        >
          Onayla ve yayınla <kbd>Enter</kbd>
        </button>
        <button
          type="button"
          disabled={bekle}
          onClick={() => {
            yap(() => onayla(kisi, Object.values(secilen), false));
          }}
        >
          Yalnız onayla
        </button>
        <a className="dugme" href={siradaki}>
          Atla <kbd>S</kbd>
        </a>
      </p>
    </>
  );
}
