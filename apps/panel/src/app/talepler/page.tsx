import Link from "next/link";
import type { Ek } from "@vefa/db/panel";
import { Dugme } from "../../lib/dugme.tsx";
import { kisiGizle, talepKapat } from "../../lib/eylem.ts";
import { girisSart } from "../../lib/kapi.ts";
import { sorgu } from "../../lib/veri.ts";

const TUR: Record<string, string> = { duzeltme: "Düzeltme", belge: "Belge", kaldirma: "KALDIRMA" };

export default async function Talepler() {
  await girisSart();
  const liste = await sorgu<{
    id: string;
    kisi: string | null;
    tur: string;
    mesaj: string;
    iletisim: string | null;
    ekler: Ek[];
    saat: number;
  }>(
    `select id, person_id as kisi, kind as tur, message as mesaj, contact as iletisim, attachments as ekler,
            floor(extract(epoch from now() - created_at) / 3600)::int as saat
     from contribution where status = 'bekliyor' order by (kind <> 'kaldirma'), created_at limit 100`,
  );
  return (
    <>
      <h1>Talepler</h1>
      <p className="soluk">
        Kaldırma talebinde önce gizle (en geç 24 saat), sonra incele. Kapatılan talep 6 ay sonra silinir.
      </p>
      {!liste.length && <p>Bekleyen talep yok.</p>}
      {liste.map((t) => (
        <section key={t.id} className="kart">
          <p>
            <b>{TUR[t.tur] ?? t.tur}</b> · {t.saat} saat önce{" "}
            {t.tur === "kaldirma" && t.saat >= 20 && <b className="hata">süre doluyor</b>}
          </p>
          <p style={{ whiteSpace: "pre-wrap" }}>{t.mesaj}</p>
          {t.iletisim && <p>İletişim: {t.iletisim}</p>}
          {t.ekler.map((e) => (
            <img key={e.yol} src={`/katki/ek/${e.yol.slice(6)}`} alt="Gönderilen fotoğraf" />
          ))}
          <p className="eylemler">
            {t.kisi && <Link href={`/kisi/${t.kisi}`}>Kişi</Link>}
            {t.kisi && (
              <Dugme tur="tehlike" eylem={kisiGizle.bind(null, t.kisi)}>
                Kişiyi hemen gizle
              </Dugme>
            )}
            <Dugme eylem={talepKapat.bind(null, t.id, true)}>Yapıldı, kapat</Dugme>
            <Dugme eylem={talepKapat.bind(null, t.id, false)}>Uygun değil, kapat</Dugme>
          </p>
        </section>
      ))}
    </>
  );
}
