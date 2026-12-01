# Araştırma — 1 Aralık 2026

Sayılar o gün sayfalardan doğrudan ölçüldü. `?` = doğrulanamadı. İlk sohbet dökümündeki ([GPT belgesi](<Şehitlerimiz Vefa Arşivi GPT.md>)) varsayımların önüne geçer.

## Benzer projeler: alan boş değil

| Proje | Güçlü yanı | Görülen boşluk |
|---|---|---|
| [sehitlerimiz.org.tr](https://sehitlerimiz.org.tr/hakkinda) | 116.435 kayıt (1856–2026), kaynak bağlantısı, WebGL anıt, SEO, güncel | İncelenen tek profilde biyografi ve görev geçmişi yok; alan düzeyinde kaynak yok; katkı formu isim + kaynaktan ibaret; Play aramasında uygulaması çıkmadı |
| [kahramanlar.org.tr](https://kahramanlar.org.tr/) | Arama/filtre, yıl dönümü, "Söz Bırak"; tek kişi geliştiriyor | Yalnız ana sayfa incelendi; mobil uygulaması çıkmadı |
| birilerivar.com.tr | Yıldız temalı anıt | Yalnız arama sonucunda görüldü, incelenmedi |
| [15temmuz.gov.tr](https://www.15temmuz.gov.tr) | Resmî, tek olay | Kapsamı dar |
| Google Play "şehitlerimiz" araması | — | İlk sonuçlarda bağımsız şehit arşivi uygulaması yok (App Store'a bakılmadı) |

**Sonuç:** "Kimse yapmadı" doğru değil. Liste yarışına girmiyoruz; derinlik + mobil + anma + aile. Bu projeler rakip değil, iş birliği adayıdır (Görev 1.9).

## Kapsamın büyüklüğü

Kıyas noktası sehitlerimiz.org.tr yıl sayfaları (bizim kaynağımız **değil**, yalnız hedef kontrolü):

| Dönem | Kayıt | Anlamı |
|---|---|---|
| 1996–2026 | **6.782** | Toplam ölçek (tanımı bizimkinden farklı olabilir) |
| 1996–2009 | 3.101 (%46) | **En zor bölüm**: EGM filtresi 2010'dan başlıyor, Jandarma varsayılan listesi 2020'den |
| 2010–2026 | 3.681 | Çevrimiçi kaynağı daha güçlü |
| 2017–2026 | 1.571 | FSEK m.86'nın 10 yıllık süresi içinde (2016 kayıt bazında hesaplanır; büyük bölümünde süre doldu) |

## Resmî kaynaklar

| Kaynak | Erişim | Ne veriyor | Sorun / karar |
|---|---|---|---|
| **EGM** `egm.gov.tr/sehitlerimiz` | Açık HTML, 6'şar "daha fazla" | **413 kayıt** (137'sinde soyad büyük harfle ayrılmamış); detayda kısa taziye metni | Yıl filtresi 2010+. Liste tarihi **duyuru tarihi olabilir**, şehadet tarihi sayılmaz. `robots.txt`: `/kurumlar` (foto) yasak |
| EGM Özel Harekât | Aynı altyapı, **361 kayıt** | Ad, unvan, tarih | Ana listeyle çakışır; eşleştirme birleştirir |
| EGM Havacılık | Tek sayfa, **24 kayıt** (1984+) | Ad, tarih | 1996 öncesi elenir |
| EGM İstihbarat | Tek sayfa, 34 görsel | Ad + anlamı yazmayan yer/yıl | Tarih yok, mensup kimliği hassas: **otomatik alınmaz** |
| **Sahil Güvenlik** `sg.gov.tr/sehitlerimiz` | Tek sayfa, **19 kişi**, 2001–2019 | Ad, tarih, foto, kişi PDF'i | PDF ve foto `/kurumlar` altında (yasak). Tekrarlanan bazı tarihler doğrulanmalı; ikinci kaynak şart |
| **Jandarma** `vatandas.jandarma.gov.tr/sehit/sehitsorgu` | Tek HTML (5,6 MB), **son 100 kişi, 2020–2026** | Ad, rütbe, gömülü foto; satır detayında birlik, yer, olay ve açıkça "Şehadet Tarihi" (100/100 dolu) | Eskisi yalnız sorguyla. Tarihleri tek tek tarayan kaba kuvvet **yapılmaz** → kurumdan istenir. robots.txt bulunamadı |
| Jandarma Havacılık | ? | Ayrı liste | Görev 1.4 |
| **MSB** `msb.gov.tr` Şehitlerimiz / Şehit Bilgi Kapısı | Tarayıcıda açık, basit istemciye 302 | İçerik ölçülmedi | `robots.txt`: `*` izinli, **Claude dahil AI ajanları yasak**. Adaptörü kullanıcı çalıştırır; ayrıştırma LLM'siz |
| OpenStreetMap | Açık, ODbL | Şehit adı taşıyan yerler | Atıf ve lisans koşulu |
| AA | Sayfalar açık, `/api` yasak | Olay doğrulama | Metin/foto kopyalanmaz, yalnız olgu + bağlantı |
| Valilik, il emniyet, MEB, OGM, Sağlık, İBB | ? | Biyografi, kabir, kamu görevlileri | Faz 8 |

MSB incelemesi, robots.txt okunmadan önce açılan ana sayfa ve şehitler giriş sayfasıyla sınırlı kaldı; sonrasında durduruldu.

## 1996–2009 boşluğunu kapatma yolu

1. Bilgi edinme başvurusu (4982): MSB, JGK, EGM, MEB, Aile Bakanlığı — taslaklar Görev 1.9.
2. Kurumların bastığı şehit albümleri ve il yıllıkları (kütüphane/PDF) → elle veya OCR + onay.
3. Valilik ve kaymakamlık şehit sayfaları (81 il).
4. Dernek/vakıf ve benzer projelerle yazılı veri paylaşımı.
5. Aile katkısı.

## Hukuk notları (avukat görüşü değildir)

- **FSEK m.86:** Portre, kişi ölmüşse m.19/1'deki yakınların izni olmadan ölümden **10 yıl geçmedikçe** yayımlanamaz; istisnaları var. Fotoğrafçının telifi bundan **ayrı** konudur.
- **KVKK (6698):** Kanun gerçek kişileri kapsar; vefat edenin verisinin durumu tartışmalıdır, ama **yaşayan yakınların** ve başvuranların verisi kapsamdadır.
- Aşağıdakiler genel bilgidir, bu araştırmada kaynaktan doğrulanmadı; 7.1'de avukata sorulacak: **FSEK Ek m.8** (veritabanı yapımcısı hakkı), **2937 s.K. m.27** (MİT mensubu kimliği), **5651** (iletişim bilgisi, uyar-kaldır).
