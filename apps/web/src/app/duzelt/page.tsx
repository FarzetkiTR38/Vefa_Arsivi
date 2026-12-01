import type { Metadata } from "next";
import { Suspense } from "react";
import { DuzeltFormu } from "../../lib/istemci.tsx";

export const metadata: Metadata = { title: "Düzeltme ve kaldırma" };

export default function Sayfa() {
  return (
    <>
      <h1>Düzeltme ve kaldırma</h1>
      <p>
        Bir bilgi yanlışsa, eksikse ya da yayında olmamalıysa bize yaz. Aileden gelen kaldırma talebinde
        içerik en geç 24 saatte gizlenir, sonra incelenir.
      </p>
      <Suspense>
        <DuzeltFormu uc={process.env.VEFA_KATKI ? `${process.env.VEFA_KATKI}/katki` : null} />
      </Suspense>
    </>
  );
}
