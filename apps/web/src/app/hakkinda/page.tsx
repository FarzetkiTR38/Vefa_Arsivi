import { BAGIMSIZLIK_IBARESI } from "@vefa/core";
import type { Metadata } from "next";
import { manifest } from "../../lib/arsiv.ts";

export const metadata: Metadata = { title: "Hakkında" };

export default function Hakkinda() {
  const m = manifest();
  return (
    <>
      <h1>Hakkında</h1>
      <p>
        Vefa Arşivi, 1 Ocak 1996&apos;dan bugüne şehit olanların hatırasını, her bilgiyi kaynağıyla birlikte
        yaşatmak için hazırlanan bağımsız bir arşivdir. Amaç isimleri sıralamak değil, her ismin bir hayat
        olduğunu göstermek ve hiçbir ismi anılmadan bırakmamaktır.
      </p>
      <p>{BAGIMSIZLIK_IBARESI}</p>
      <h2>Kimler yer alır</h2>
      <p>
        Resmî bir kurumca şehit olarak anılan asker, jandarma, polis, sahil güvenlik mensupları, güvenlik
        korucuları, görev şehidi kamu görevlileri ve 15 Temmuz şehitleri. Biz kimseye unvan vermez, unvanı
        tartışmayız.
      </p>
      <h2>Ne kadarı tamam</h2>
      <p>
        Bu sürümde {m.kisi} kayıt var ve arşiv tamamlanmış değil. Burada bulunmayan bir isim, unutulduğu için
        değil, henüz doğrulanabilir bir kaynakla eklenemediği için yoktur.
      </p>
      <h2>Yapmadıklarımız</h2>
      <p>Reklam, üyelik, beğeni, sıralama, yorum, izleme, yapay zekâ ile yüz ya da ses üretme.</p>
      <p className="soluk">Sürüm {m.surum}</p>
    </>
  );
}
