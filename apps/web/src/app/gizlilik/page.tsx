import type { Metadata } from "next";

export const metadata: Metadata = { title: "Gizlilik" };

export default function Gizlilik() {
  return (
    <>
      <h1>Gizlilik</h1>
      <p className="soluk">Taslak metin. Herkese açık yayından önce hukukî incelemeden geçecektir.</p>
      <h2>Ziyaretçiler</h2>
      <p>Hesap, çerez, reklam ve izleme yoktur. Arama cihazında yapılır; aradığın isim bize gönderilmez.</p>
      <h2>Emanet</h2>
      <p>Emanet seçimin yalnız cihazında durur. Tarayıcı verilerini silersen silinir.</p>
      <h2>Düzeltme ve kaldırma talepleri</h2>
      <p>
        Formda yazdıkların ve isteğe bağlı iletişim bilgin yalnız talebini sonuçlandırmak için işlenir, üçüncü
        kişilerle paylaşılmaz ve karardan 6 ay sonra silinir. Kimlik belgesi istemeyiz. Gönderdiğin
        fotoğraftaki konum ve cihaz bilgisi kaydedilmeden silinir.
      </p>
      <h2>Şehitlerimiz ve yakınları</h2>
      <p>
        Yakınların adı, adresi ve çocuklara ilişkin bilgi yayınlanmaz. 6698 sayılı Kanun kapsamındaki
        haklarını kullanmak ya da bir içeriğin kaldırılmasını istemek için düzeltme ve kaldırma formunu
        kullanabilirsin.
      </p>
      <h2>Veri sorumlusu ve iletişim</h2>
      <p>Herkese açık yayından önce eklenecek.</p>
    </>
  );
}
