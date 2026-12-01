"use client";
import { useState } from "react";
import { Dugme } from "./dugme.tsx";
import { olayOnayla, olaySil } from "./eylem.ts";

export function OlayFormu({ id, baslik, ozet }: { id: string; baslik: string; ozet: string }) {
  const [b, setB] = useState(baslik);
  const [o, setO] = useState(ozet);
  return (
    <>
      <label>
        Başlık
        <input
          type="text"
          value={b}
          onChange={(e) => {
            setB(e.target.value);
          }}
        />
      </label>
      <label>
        Özet (boş kalabilir)
        <textarea
          rows={3}
          value={o}
          onChange={(e) => {
            setO(e.target.value);
          }}
        />
      </label>
      <p className="eylemler">
        <Dugme tur="ana" eylem={() => olayOnayla(id, b, o)}>
          Onayla
        </Dugme>
        <Dugme tur="tehlike" eylem={() => olaySil(id)}>
          Ortak olay değil
        </Dugme>
      </p>
    </>
  );
}
