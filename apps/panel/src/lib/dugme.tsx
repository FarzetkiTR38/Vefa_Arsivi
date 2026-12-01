"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Sonuc } from "./eylem.ts";

export function Dugme({
  eylem,
  children,
  sor,
  git,
  tur,
}: {
  eylem: () => Promise<Sonuc>;
  children: React.ReactNode;
  sor?: string;
  git?: string;
  tur?: "ana" | "tehlike";
}) {
  const [bekle, baslat] = useTransition();
  const [hata, setHata] = useState("");
  const yol = useRouter();
  return (
    <>
      <button
        type="button"
        className={tur}
        disabled={bekle}
        onClick={() => {
          if (sor && !window.confirm(sor)) return;
          baslat(async () => {
            const s = await eylem();
            setHata(s.tamam ? "" : s.hata);
            if (s.tamam && git) yol.push(git);
          });
        }}
      >
        {children}
      </button>
      {hata && (
        <span role="alert" className="hata">
          {hata}
        </span>
      )}
    </>
  );
}
