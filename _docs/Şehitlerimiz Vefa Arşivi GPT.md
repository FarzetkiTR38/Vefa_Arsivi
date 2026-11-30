# Şehitlerimiz / Ebedî Nöbet Uygulama Fikri — Chat Dışa Aktarımı

**Tarih:** 2026-07-04  
**Format:** README.md  
**Konu:** Türkiye’deki tüm şehitleri kaynaklı, saygılı ve sürdürülebilir biçimde dijital ortamda yaşatmayı amaçlayan uygulama fikri.

---

## Kullanıcı Mesajı

Araştırma Context'i:

Şimdi ben bir uygulama yapacağım her platformda geçerli olmasını istiyorum da konumuz bu değil sormak istediğim kısım ve tartışmak istediğim muhabbet: Daha önce kimse böyle bir şey yapmamış, zaten pazar değeri de yok fakat milli bir gereksinim olarak düşündüğüm proje fikri -> Türkiyedeki tüm şehitlerimizi ölümsüzleştirmek için yapacağım bir uygulama. Amaç: Tüm şehitlerimizin bilgilerini, fotoğrafını, biyografisini, nerelerde görev yaptığını, nerede ve nasıl şehit olduğunu anlatacak (bunlar profile tıkladığında gösterecek tabii ki) ama amaç onbinlerce şehitimizi listeleyeceğimiz en sondan en başa doğru gidecek şekilde bu yazdığım bütün bilgileri barınndıracak şekilde bir uygulama yapmak istiyorum. 

1. fikrini almak istediğim şey: uygulama fikri, böyle bir uygulamaya nasıl bir isim verebilirim? aklımdaki isim: Şehitlerimiz   idi daha güzel bir isimleri listeleyebilirsin.
2. bu uygulamayı nasıl yapacağıma dair çok detaylı araştırma lazım çünkü databaseyi elimle oluşturmam imkansız tek tek onbinlerce şehidimizin bu istediğim bilgileriin araştırıp databaseyi oluşturamam. Bunu nasıl oluşturacağım? Ve güncel olması gibi olaylar da var mesela yeni şehit olacak askerlerimizin polislerimizin de bu databaseye entegre etmem gerek. 

Önce bi genel yorumunu merak ediyorum ondan sonra sorduklarımı cevaplayabilirsinn.

---

## Asistan Yanıtı

Bence fikir **çok güçlü ama “uygulama”dan çok “ulusal dijital hafıza arşivi” ciddiyetinde ele alınmalı.** Burada başarı ölçütü para/pazar değeri değil; **doğruluk, saygı, kaynak güvenilirliği, aile hassasiyeti ve sürdürülebilir veri güncellemesi** olur.

En kritik nokta şu: Bu projede tasarım ya da mobil uygulama yapmak zor kısım değil. Asıl zor kısım **veriyi doğru, eksiksiz, kaynaklı ve güncel tutmak.** Bu yüzden “ben tek tek database oluşturayım” yaklaşımıyla değil, **resmi kaynaklardan veri toplayan + insan onayından geçiren + ailelerden düzeltme/ekleme alabilen bir arşiv sistemi** olarak kurgulamak lazım.

---

# 1. Uygulama fikrine genel yorumum

Fikir kıymetli. Çünkü bugün bilgiler var ama **parça parça dağılmış** durumda. MSB’nin tarihî şehit listeleri ayrı, güncel MSB şehit duyuruları ayrı, EGM polis şehitleri ayrı, Jandarma/Sahil Güvenlik ayrı, Çanakkale gibi tarihî cephe verileri ayrı yerde duruyor.

Örneğin MSB Şehit Bilgi Kapısı 1853–1928 arası savaş ve muharebelerde şehit olan askerler için yönlendiriliyor; MSB’nin güncel “Şehitlerimiz” sayfasında ise isim, rütbe/sınıf ve şehadet tarihi gibi güncel kayıtlar bulunuyor.

EGM’nin “Şehitlerimiz” sayfası polis şehitleri için tarih filtreli bir liste sunuyor; Jandarma tarafında da ad, soyad, baba adı, şehadet tarihi gibi alanlarla çalışan bir şehit sorgulama yapısı görünüyor. Sahil Güvenlik tarafında da fotoğraf, isim ve tarih içeren ayrı bir “Şehitlerimiz” listesi mevcut.

Yani proje gerçekten anlamlı çünkü mevcut sorun şu:

| Sorun | Senin uygulamanın çözebileceği şey |
|---|---|
| Veriler kurumlara bölünmüş | Tek arama ve tek profil sistemi |
| Bazı bilgiler çok kısa | Biyografi + görev + olay + kaynak yapısı |
| Güncellik zor | Otomatik takip + admin onayı |
| Fotoğraf ve belge dağınık | Kaynaklı medya arşivi |
| Aile düzeltmeleri zor | “Bilgi düzelt / belge gönder” sistemi |
| Sadece listeleme var | Saygılı, modern, kalıcı dijital anıt |

Ama bunu yaparken bence üç şeye çok dikkat etmek lazım:

1. **Asla magazinsel/sansasyonel anlatım olmamalı.**  
   “Nasıl şehit oldu?” kısmı kaynaklı, sade ve saygılı yazılmalı. Kanlı detay, dramatik başlık, siyasi yorum olmamalı.

2. **Her bilgi kaynaklı olmalı.**  
   Profilde “Kaynaklar” bölümü olmalı. Kullanıcı o bilginin nereden geldiğini görebilmeli.

3. **Aile düzeltme hakkı olmalı.**  
   Yanlış bilgi girildiğinde veya aile fotoğraf kaldırmak istediğinde hızlı müdahale edilebilmeli.

---

# 2. İsim önerileri

Aklındaki **“Şehitlerimiz”** ismi çok direkt, anlaşılır ve SEO açısından güçlü. Ama dezavantajı şu: Resmi kurum sayfalarında da aynı ifade çok kullanılıyor; uygulama devletin resmi uygulaması gibi algılanabilir. Bu yüzden daha ayırt edici bir alt başlıkla kullanmak daha doğru olur.

## En güçlü isim önerilerim

| İsim | Hissiyat | Yorum |
|---|---|---|
| **Ebedî Nöbet** | Çok güçlü, saygılı, akılda kalıcı | Bence en iyi marka ismi adayı |
| **Aziz Hatıra** | Duygusal, sade, zarif | Daha yumuşak ve anma odaklı |
| **Vatan Emaneti** | Milli, duygusal, ciddi | Şehit aileleri hassasiyetine uygun |
| **Vefa Defteri** | Arşiv hissi verir | Listeleme/database mantığına uygun |
| **Şehitlerimiz: Vefa Arşivi** | Direkt + açıklayıcı | App Store/Google Play için net |
| **Sonsuz Nöbet** | Modern, güçlü | “Ebedî Nöbet”e alternatif |
| **Adları Yaşasın** | İnsani ve sıcak | Sosyal proje hissi yüksek |
| **Milletin Emaneti** | Ciddi, geleneksel | Kurumsal duruşa uygun |
| **Ay Yıldız Hatırası** | Milli sembol vurgusu | Görsel marka için güçlü |
| **Şehitlik Defteri** | Arşiv ve kayıt hissi | Daha klasik ama net |

## Benim net önerim

Bence ana isim:

> **Ebedî Nöbet**

Alt başlık:

> **Türkiye Şehitleri Dijital Vefa Arşivi**

App Store’da şöyle durabilir:

> **Ebedî Nöbet: Şehitlerimiz**

Bu isim hem saygılı hem modern hem de “sıradan liste uygulaması” gibi durmuyor. “Şehitlerimiz” kelimesini tamamen bırakmadan, marka ismini daha özel hale getiriyor.

---

# 3. Database’i nasıl oluşturursun?

Burada tek gerçekçi yol şu:

> **Manuel database değil, kaynak tabanlı veri toplama + otomatik çıkarım + insan onayı + aile katkısı.**

Yani sistem üç katmandan oluşmalı:

1. **Resmi kaynaklardan otomatik veri çekme**
2. **AI/algoritma ile alanlara ayırma**
3. **Admin/hakem onayıyla yayına alma**

---

# 4. Kullanılabilecek veri kaynakları

## Ana resmi kaynaklar

| Kaynak | Ne sağlar? | Kullanım şekli |
|---|---|---|
| **MSB Şehit Bilgi Kapısı** | 1853–1928 arası tarihî askerî şehit listeleri | Tarihî arşiv için ana kaynak |
| **MSB Şehitlerimiz** | Güncel TSK şehit duyuruları; isim, rütbe, sınıf, tarih | Güncel askerî kayıt takibi |
| **EGM Şehitlerimiz** | Polis şehitleri; tarih filtreli liste | Polis kayıtları için ana kaynak |
| **Jandarma Şehit Sorgulama** | Ad, soyad, baba adı, şehadet tarihiyle sorgulama; fotoğraf/tarih/rütbe alanları görünüyor | Jandarma kayıtları için kaynak |
| **Sahil Güvenlik Şehitlerimiz** | Fotoğraf, isim, tarih | Sahil Güvenlik kayıtları |
| **Çanakkale Şehidimi Bul** | Çanakkale şehitleri için detaylı arama ve belge paylaşımı yaklaşımı | Tarihî cephe verisi için iyi örnek |

MSB, 1853–1928 arası savaş ve muharebe şehitleri için Şehit Bilgi Kapısı’na yönlendiriyor; ayrıca “Türkiye Şehitlerini Anıyor” sayfasına da bağlantı veriyor. EGM sayfası güncel polis şehitlerini tarih sırasıyla listeliyor ve filtreleme sunuyor. Sahil Güvenlik sayfasında ise fotoğraf, isim ve tarih birlikte listeleniyor.

## İkincil ama dikkatli kullanılacak kaynaklar

Bunlar tek başına “kesin kaynak” olmamalı, ama biyografi zenginleştirmede kullanılabilir:

| Kaynak tipi | Kullanım |
|---|---|
| Valilik/kaymakamlık duyuruları | Resmi tören, kabir ziyareti, aile ziyareti bilgileri |
| Belediyelerin şehitlik sayfaları | Yerel biyografi ve kabir bilgisi |
| AA / TRT / İHA gibi haber kaynakları | Olay tarihi ve biyografi doğrulama |
| Dernek/vakıf siteleri | Aile ve anma bilgileri |
| Mezarlık/şehitlik kayıtları | Defin yeri ve kabir bilgisi |
| Aile başvuruları | Fotoğraf, biyografi, belge tamamlama |

Ama bu kaynaklardan gelen her veri **“resmi doğrulanmış”** gibi gösterilmemeli. Profilde kaynak güven seviyesi olmalı.

---

# 5. Teknik mimari nasıl olmalı?

Bence sistem şöyle kurulmalı:

```text
Resmi Kaynaklar
     ↓
Veri Toplama Botları / Scraper / API Adapter
     ↓
Ham Veri Deposu
     ↓
Veri Temizleme ve Normalizasyon
     ↓
AI Destekli Alan Çıkarma
     ↓
Eşleştirme / Tekilleştirme
     ↓
Admin Onay Paneli
     ↓
Yayınlanan Şehit Profili
     ↓
Mobil/Web Uygulama
```

## Önerdiğim teknoloji yapısı

| Katman | Öneri |
|---|---|
| Mobil uygulama | **Flutter** veya **React Native** |
| Web/PWA | Next.js |
| Backend | NestJS, Django veya Laravel |
| Database | PostgreSQL |
| Arama | Meilisearch veya Elasticsearch |
| Harita/veri konumu | PostGIS |
| Medya depolama | S3 uyumlu object storage |
| Admin panel | Filament/Laravel, Django Admin veya özel Next.js panel |
| Veri toplama | Python + Playwright + BeautifulSoup |
| Kuyruk sistemi | Redis Queue / Celery / BullMQ |
| Güncelleme | Günlük cron job + değişiklik algılama |
| AI çıkarım | LLM ile alan çıkarma, ama insan onaylı |

---

# 6. Database modeli nasıl olmalı?

Bunu iyi kurarsan ileride büyür. Basit “isim, fotoğraf, tarih” tablosu yetmez.

## Ana tablo: `martyrs`

| Alan | Açıklama |
|---|---|
| `id` | Benzersiz ID |
| `full_name` | Ad soyad |
| `normalized_name` | Arama/eşleştirme için normalize isim |
| `rank` | Rütbe |
| `institution` | TSK, EGM, Jandarma, Sahil Güvenlik vb. |
| `branch` | Kara, Deniz, Hava, Polis, Jandarma, Özel Harekât vb. |
| `birth_place` | Doğum yeri |
| `birth_date` | Doğum tarihi, varsa |
| `martyrdom_date` | Şehadet tarihi |
| `martyrdom_place` | Şehadet yeri |
| `martyrdom_summary` | Kaynaklı, sade olay özeti |
| `biography` | Onaylı biyografi |
| `burial_place` | Defin/kabir bilgisi |
| `photo_id` | Ana fotoğraf |
| `verification_status` | Taslak / kaynaklı / resmi doğrulanmış / aile doğrulanmış |
| `last_verified_at` | Son doğrulama tarihi |

## Kaynak tablosu: `sources`

| Alan | Açıklama |
|---|---|
| `id` | Kaynak ID |
| `martyr_id` | İlgili profil |
| `source_type` | Resmi kurum, haber, aile, belge |
| `source_name` | MSB, EGM, Jandarma, AA vb. |
| `source_url` | Link |
| `captured_at` | Ne zaman çekildi |
| `field_supported` | Hangi bilgiyi destekliyor |
| `confidence` | Güven seviyesi |
| `raw_text_hash` | Değişiklik takibi için hash |

## Medya tablosu: `media`

| Alan | Açıklama |
|---|---|
| `id` | Medya ID |
| `martyr_id` | Profil ID |
| `media_type` | Fotoğraf, belge, video |
| `file_url` | Dosya adresi |
| `source_url` | Nereden geldi |
| `permission_status` | Resmi kaynak / aile izni / bilinmiyor |
| `copyright_note` | Telif notu |
| `is_public` | Yayında mı? |

## Düzeltme/katkı tablosu: `correction_requests`

| Alan | Açıklama |
|---|---|
| `id` | Talep ID |
| `martyr_id` | Profil |
| `requester_name` | Talep eden |
| `relationship` | Aile, araştırmacı, vatandaş |
| `message` | Düzeltme/ekleme |
| `uploaded_documents` | Belge/fotoğraf |
| `status` | Bekliyor / inceleniyor / onaylandı / reddedildi |
| `admin_note` | İnceleme notu |

---

# 7. Veriyi otomatik nasıl toplarsın?

## Aşama 1: Her kaynak için ayrı adapter yazılır

Her resmi kurumun HTML yapısı farklı olur. Bu yüzden tek scraper değil, kaynak bazlı adapter gerekir.

Örnek:

```text
msb_historical_adapter
msb_current_adapter
egm_adapter
jandarma_adapter
sahil_guvenlik_adapter
canakkale_adapter
valilik_news_adapter
```

Her adapter şunu yapar:

1. Kaynağa gider.
2. Listeyi çeker.
3. Profil linklerini toplar.
4. İsim, tarih, rütbe, açıklama, fotoğraf gibi alanları ayırır.
5. Ham veriyi `raw_sources` tablosuna kaydeder.
6. Sistemde mevcut kayıtla eşleşiyor mu kontrol eder.
7. Yeni kayıt varsa “admin onayı bekliyor” durumuna alır.

## Aşama 2: AI sadece yardımcı olur

AI şunu yapabilir:

| İş | AI kullanılabilir mi? |
|---|---|
| Metinden isim/rütbe/tarih çıkarma | Evet |
| Biyografi özetleme | Evet |
| Kaynakları karşılaştırma | Evet |
| Eksik bilgiyi tahmin etme | Hayır |
| Kaynaksız hikâye yazma | Hayır |
| “Nasıl şehit oldu?” kısmını dramatize etme | Hayır |

Bu projede AI’ya şu kural koyulmalı:

> **Kaynakta olmayan bilgi yazılamaz. Belirsiz bilgi “bilgi yok” olarak kalır.**

## Aşama 3: Tekilleştirme yapılır

Aynı kişi farklı kaynaklarda farklı yazılabilir.

Örnek:

```text
Ahmet Yılmaz
A. Yılmaz
Şehit Polis Memuru Ahmet YILMAZ
Polis Memuru Ahmet Yılmaz
```

Tekilleştirme için şu alanlar birlikte kullanılmalı:

| Alan | Önemi |
|---|---|
| Ad soyad | Yüksek |
| Şehadet tarihi | Çok yüksek |
| Kurum | Yüksek |
| Rütbe | Orta-yüksek |
| Baba adı | Varsa çok güçlü |
| Doğum yeri | Yardımcı |
| Şehadet yeri | Yardımcı |

Ama otomatik eşleşme kesin karar vermemeli. Sistem şöyle çalışmalı:

```text
%95+ eşleşme → otomatik birleştirme adayı
%75–95 → admin kontrolü
%75 altı → ayrı kayıt
```

---

# 8. Güncel şehitleri sisteme nasıl entegre edersin?

Bunun için günlük çalışan bir takip sistemi gerekir.

## Güncelleme akışı

```text
Her gün 00:00 / 06:00 / 12:00 / 18:00
     ↓
MSB, EGM, Jandarma, Sahil Güvenlik sayfaları kontrol edilir
     ↓
Yeni kayıt var mı?
     ↓
Varsa ham kayıt oluşturulur
     ↓
Kaynak linki ve ekran görüntüsü alınır
     ↓
AI alanları çıkarır
     ↓
Admin paneline “Yeni Şehit Kaydı” olarak düşer
     ↓
İnsan onayından sonra yayına alınır
```

Özellikle güncel kayıtlar için **otomatik yayına alma önermem.** Çünkü isim, rütbe, olay yeri veya açıklama ilk saatlerde değişebiliyor. En doğrusu:

| Durum | Yayın şekli |
|---|---|
| İlk kaynak görüldü | Taslak |
| Resmi kurum duyurusu var | Kaynaklı kayıt |
| İkinci resmi/yerel kaynak doğruladı | Doğrulanmış |
| Aile/doküman katkısı geldi | Zenginleştirilmiş profil |

---

# 9. En önemli hukuki/etik taraf

Bu projede özellikle **fotoğraf, biyografi, aile bilgisi ve olay detayı** hassas.

KVKK, kişisel veriyi “kimliği belirli ya da belirlenebilir gerçek kişiye ilişkin her türlü bilgi” olarak tanımlar; canlı kişilere ilişkin aile/yakın bilgileri, başvuru sahipleri ve uygulama kullanıcıları için KVKK süreci doğar. Ayrıca fotoğraflarda telif meselesi var; Kültür ve Turizm Bakanlığı’nın telif açıklamalarında eser sahibinin mali ve manevi hakları bulunduğu belirtiliyor.

Bu yüzden:

| Konu | Yapman gereken |
|---|---|
| Fotoğraf | Resmi kaynak, aile izni veya lisanslı kaynak kullanılmalı |
| Haber fotoğrafı | Direkt kopyalamak riskli |
| Aile bilgileri | Gereksiz özel bilgi gösterilmemeli |
| Olay detayı | Kaynaklı, sade, sansasyon yok |
| Kullanıcı katkısı | Açık onay + belge yükleme + admin kontrolü |
| Düzeltme hakkı | Her profilde “Bilgi düzelt / kaldırma talebi” olmalı |
| Resmi görünüm | Devlet uygulaması gibi gösterilmemeli |
| Reklam | Bence profil sayfalarında reklam olmamalı |

Özellikle uygulamada şu ibare olmalı:

```text
Bu uygulama, şehitlerimizin aziz hatırasını yaşatmak amacıyla hazırlanmış bağımsız bir dijital vefa arşividir. Resmi kurum uygulaması değildir. Bilgiler kaynaklarıyla birlikte sunulur; düzeltme ve katkı talepleri incelenerek değerlendirilir.
```

---

# 10. Uygulama özellikleri nasıl olmalı?

## Ana özellikler

| Özellik | Açıklama |
|---|---|
| Ana liste | En güncelden en eskiye doğru şehitler |
| Arama | İsim, soyad, şehir, tarih, kurum, rütbe |
| Filtreleme | TSK, Polis, Jandarma, Sahil Güvenlik, dönem, şehir |
| Profil sayfası | Fotoğraf, biyografi, görev, şehadet bilgisi, kaynaklar |
| Harita | Doğum yeri, şehadet yeri, kabir/şehitlik bilgisi |
| Zaman çizelgesi | Görev ve hayat akışı |
| Kaynaklar | Her bilginin altında kaynak |
| Düzeltme talebi | Aile/araştırmacı katkısı |
| Belge gönder | Fotoğraf, belge, anı, biyografi katkısı |
| Günün şehidi | Her gün bir profili anma |
| Anma bildirimi | İsteğe bağlı bildirim |
| Favori/ziyaret listesi | Kullanıcı özel listesi |
| Offline arşiv | Temel profil bilgileri offline görülebilir |

## Profil sayfası örnek düzen

```text
[Fotoğraf]

Ad Soyad
Rütbe / Kurum
Şehadet Tarihi

Kısa Bilgi
Doğum Yeri:
Görev Yeri:
Şehadet Yeri:
Defin Yeri:

Biyografi
...

Görev Geçmişi
...

Şehadet Bilgisi
Kaynaklarda yer aldığı şekliyle sade açıklama.

Kaynaklar
1. MSB ...
2. EGM ...
3. Valilik ...

Bilgi düzelt / belge gönder
```

---

# 11. MVP yani ilk sürüm nasıl yapılmalı?

Bence ilk sürümde tüm Türkiye’yi eksiksiz yapmaya çalışma. Yoksa proje başlamadan ezilir. En doğru başlangıç:

## MVP kapsamı

| Aşama | Kapsam |
|---|---|
| 1 | Sadece resmi kaynaklardan gelen liste kayıtları |
| 2 | MSB + EGM + Sahil Güvenlik public listeleri |
| 3 | Arama, filtreleme, profil sayfası |
| 4 | Kaynak gösterme |
| 5 | Admin paneli |
| 6 | Bilgi düzeltme formu |
| 7 | Sonra Jandarma + Çanakkale + yerel kaynaklar |

İlk hedef şu olabilir:

> **“1000–5000 doğrulanmış kaynaklı profil ile çalışan saygılı bir dijital arşiv.”**

Bu iyi çalışırsa sonra on binlerce kayda genişletirsin.

---

# 12. En doğru veri stratejisi

Tek cümleyle:

> **Veriyi “tek seferlik database” olarak değil, yaşayan arşiv olarak kurmalısın.**

Yani sistemin kalbi mobil uygulama değil, **veri yönetim paneli** olacak.

## Olmazsa olmazlar

| Sistem | Neden şart? |
|---|---|
| Admin panel | Hatalı kayıtları düzeltmek için |
| Kaynak takip sistemi | Bilginin nereden geldiğini bilmek için |
| Versiyonlama | Eski/yeni bilgi farkını görmek için |
| Düzeltme talepleri | Aile hassasiyeti için |
| Yetki rolleri | Editör, araştırmacı, admin ayrımı için |
| Değişiklik günlüğü | Güvenilirlik için |
| Güven skoru | Resmi/aile/haber ayrımı için |

---

# 13. Ben olsam nasıl başlardım?

Benim önerdiğim net yol:

## 1. Önce isim ve duruşu belirle

Önerim:

```text
Ebedî Nöbet
Türkiye Şehitleri Dijital Vefa Arşivi
```

## 2. Sonra veri kapsamını daralt

İlk sürüm için:

```text
TSK + Polis + Sahil Güvenlik + seçili tarihî MSB kayıtları
```

## 3. Sonra backend/admin panel kur

Mobil uygulamadan önce:

```text
Database + admin panel + kaynak sistemi
```

## 4. Sonra veri çekme botlarını yaz

Önce:

```text
MSB güncel
EGM şehitlerimiz
Sahil Güvenlik şehitlerimiz
MSB tarihî liste
```

## 5. Sonra mobil/web uygulamayı yap

Kullanıcı tarafı:

```text
Liste
Arama
Profil
Kaynaklar
Düzeltme talebi
```

## 6. Sonra resmi kurumlarla iletişime geç

CİMER, MSB, EGM, Jandarma, Sahil Güvenlik, dernekler ve vakıflarla yazışma yapılabilir. Hazır veri paylaşımı veya izin alınırsa proje çok daha sağlam olur.

---

# 14. Bence projenin en doğru konumlandırması

Bu proje şöyle sunulmalı:

> **“Şehitlerimizin isimlerini, hayat hikâyelerini ve aziz hatıralarını kaynaklı, saygılı ve kalıcı biçimde yaşatmayı amaçlayan bağımsız dijital vefa arşivi.”**

Asla şöyle sunulmamalı:

```text
Tüm şehitlerin kesin ve resmi veritabanı
```

Çünkü böyle dersen resmi kurum sorumluluğu gibi görünür. Daha güvenli ifade:

```text
Kaynaklı dijital vefa arşivi
```

---

# 15. Net sonuç

Bu fikir yapılabilir. Ama “uygulama geliştirme” olarak değil, **veri arşivleme + resmi kaynak entegrasyonu + hassas içerik moderasyonu** projesi olarak yapılmalı.

Benim nihai önerim:

| Karar | Önerim |
|---|---|
| İsim | **Ebedî Nöbet** |
| Alt başlık | **Türkiye Şehitleri Dijital Vefa Arşivi** |
| İlk teknoloji | Web admin + PostgreSQL + kaynak sistemi |
| Mobil | Flutter veya React Native |
| Veri | Resmi kaynaklardan otomatik çekim + admin onayı |
| Güncellik | Günlük kaynak takip botu |
| Fotoğraf | Resmi kaynak/aile izni olmadan kullanılmamalı |
| Biyografi | Kaynak dışı AI üretimi yapılmamalı |
| MVP | Önce 1000–5000 doğrulanmış profil |

Sonraki adım: Buna göre **tam ürün dokümanı** çıkarılabilir: uygulama sayfaları, database şeması, admin panel modülleri, veri toplama botları, MVP roadmap ve maliyet/zaman planı.

---

## Kullanıcı Mesajı

bu chatın tamamını dışa aktarmam için readme.md formatında verir misin direkt indireyim

---

## Not

Bu README.md dosyası, mevcut sohbet içeriğini dışa aktarmak amacıyla hazırlanmıştır.
