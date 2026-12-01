import type { Tarih } from "@vefa/core";
import { notFound } from "next/navigation";
import { Dugme } from "../../../lib/dugme.tsx";
import { birlesmeGeriAl, kisiGizle } from "../../../lib/eylem.ts";
import { girisSart } from "../../../lib/kapi.ts";
import { Kuyruk } from "../../../lib/kuyruk.tsx";
import { ALAN_ADI, UUID, degerYaz, iddialar, sorgu } from "../../../lib/veri.ts";

// Kaynak metni aynen yayınlanmaz, birlik bilgisi görev güvenliği için elle seçilir (ILKELER.md).
const ON_SECILMEZ = new Set(["olay", "birlik", "gorev_yeri", "baba_adi", "biyografi"]);

export default async function Kisi({ params }: { params: Promise<{ id: string }> }) {
  await girisSart();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [kisi] = await sorgu<{ status: string; slug: string | null }>(
    "select status::text, slug from person where id = $1",
    [id],
  );
  if (!kisi) notFound();
  const [liste, medya, birlesmeler] = await Promise.all([
    iddialar(id),
    sorgu<{ id: string; status: string }>("select id, status::text from media where person_id = $1", [id]),
    sorgu<{ id: string; decided_by: string }>(
      "select id, decided_by from person_merge where into_person = $1 and undone_at is null order by id desc",
      [id],
    ),
  ]);
  const secim: Record<string, string> = {};
  for (const alan of new Set(liste.map((i) => i.field))) {
    const gecerli = liste.filter((i) => i.field === alan && i.status !== "ret");
    const secili = gecerli.find((i) => i.yayinda);
    // Çelişen alan kendiliğinden seçilmez; insan bakar.
    // Aynı günü söyleyen "şehadet" ve "liste" tarihi çelişki değildir; açıkça şehadet yazan yeğlenir.
    const oz = (v: unknown) => (alan === "sehadet_tarihi" ? (v as Tarih).deger : JSON.stringify(v));
    const tekDeger = new Set(gecerli.map((i) => oz(i.value))).size === 1;
    const ilk = gecerli.find((i) => (i.value as Partial<Tarih>).tur === "sehadet") ?? gecerli[0];
    const aday = secili ?? (tekDeger && !ON_SECILMEZ.has(alan) ? ilk : undefined);
    if (aday) secim[alan] = aday.id;
  }
  const deger = (a: string) => {
    const i = liste.find((x) => x.field === a && x.status !== "ret");
    return i ? degerYaz(a, i.value) : "";
  };
  return (
    <>
      <h1>
        {deger("ad")} {deger("soyad")}
      </h1>
      <p className="soluk">
        Durum: {kisi.status}
        {kisi.slug && ` · ${kisi.slug}`}
      </p>
      <Kuyruk
        key={id}
        kisi={id}
        siradaki={`/onay?sonra=${id}`}
        secim={secim}
        satirlar={liste.map((i) => ({
          id: i.id,
          alan: i.field,
          alanAdi: ALAN_ADI[i.field] ?? i.field,
          deger: degerYaz(i.field, i.value),
          alinti: i.quote,
          kaynak: i.kunye ?? i.kaynak,
          url: i.url,
          durum: i.status,
          karar: i.decided_by,
          yayinda: i.yayinda,
        }))}
      />
      <div className="eylemler">
        {medya.map((m) => (
          <img key={m.id} src={`/medya/${m.id}`} alt={`Fotoğraf (${m.status})`} height={160} />
        ))}
      </div>
      <p className="eylemler">
        {kisi.status !== "gizli" && kisi.status !== "birlesti" && (
          <Dugme eylem={kisiGizle.bind(null, id)} sor="Kişi hemen gizlensin mi?" tur="tehlike">
            Gizle
          </Dugme>
        )}
        {birlesmeler.map((b, n) => (
          <Dugme key={b.id} eylem={birlesmeGeriAl.bind(null, b.id)} sor="Birleştirme geri alınsın mı?">
            Birleştirmeyi geri al {birlesmeler.length > 1 ? n + 1 : ""} ({b.decided_by})
          </Dugme>
        ))}
      </p>
    </>
  );
}
