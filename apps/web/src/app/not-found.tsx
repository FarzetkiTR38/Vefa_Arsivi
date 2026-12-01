import Link from "next/link";

export default function Yok() {
  return (
    <>
      <h1>Sayfa bulunamadı</h1>
      <p>
        Aradığın kayıt kaldırılmış ya da adresi yanlış olabilir. <Link href="/ara/">İsimle ara</Link>
      </p>
    </>
  );
}
