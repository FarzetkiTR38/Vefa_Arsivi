import type { Metadata } from "next";
import { manifest } from "../../lib/arsiv.ts";

export const metadata: Metadata = { title: "Yöntem ve kaynaklar" };

export default function Yontem() {
  const acik = manifest().tur === "acik";
  return (
    <>
      <h1>Yöntem ve kaynaklar</h1>
      <h2>Her bilginin bir kaynağı var</h2>
      <p>
        Profildeki her alanın altında, onu hangi kurumun ya da belgenin söylediği ve ne zaman alındığı yazar.
        Kaynağı olmayan bilgi yayınlanmaz; bilinmeyen alan boş kalır.
      </p>
      <h2>Onay</h2>
      <p>
        {acik
          ? "Bu sürümdeki her kayıt bir insan tarafından incelenip onaylandı."
          : "Bu, yerel deneme sürümüdür. Kayıtların bir kısmı kurallara göre otomatik onaylandı ve henüz insan incelemesinden geçmedi; bu sürüm herkese açık yayınlanamaz."}
      </p>
      <h2>Tarihler</h2>
      <p>
        Kaynak yalnız yılı söylüyorsa yalnız yıl yazılır. Kaynaktaki tarih şehadet değil de duyuru ya da olay
        tarihiyse bunu açıkça belirtiriz ve o günün yaprağına eklemeyiz.
      </p>
      <h2>Yer</h2>
      <p>Şehadet yeri il ve ilçe düzeyinde gösterilir; daha ayrıntılı konum yayınlanmaz.</p>
      <h2>Kaynaklar farklı söylüyorsa</h2>
      <p>İki bilgi birden gösterilir ve profilde “Çelişki var” yazar.</p>
      <h2>Fotoğraflar</h2>
      <p>
        Fotoğraf ancak aile ya da kurum izni, açık lisans veya resmî kaynak dayanağıyla, atfıyla birlikte yer
        alır. Fotoğrafı olmayan her isim için adından ve tarihinden üretilen, yüz içermeyen bir künye levhası
        gösterilir.
      </p>
      <h2>Kaynaklar</h2>
      <ul>
        <li>Jandarma Genel Komutanlığı, Şehit Bilgi Sorgulama</li>
        <li>Emniyet Genel Müdürlüğü, Şehitlerimiz</li>
        <li>EGM Özel Harekât Başkanlığı ve Havacılık Daire Başkanlığı, Şehitlerimiz</li>
        <li>Sahil Güvenlik Komutanlığı, Şehitlerimiz</li>
      </ul>
    </>
  );
}
