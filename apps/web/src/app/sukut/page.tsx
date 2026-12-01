import type { Metadata } from "next";
import { Suspense } from "react";
import { Sukut } from "../../lib/istemci.tsx";

export const metadata: Metadata = { title: "Sükût", robots: { index: false } };

export default function Sayfa() {
  return (
    <Suspense>
      <Sukut />
    </Suspense>
  );
}
