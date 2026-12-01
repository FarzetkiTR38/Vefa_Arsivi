# Yol Haritası

Her görev yaklaşık tek oturumluktur. `[ ]` yapılacak · `[x]` bitti · `[~]` yarım · `👤` sende. Sıra önemlidir; ilke: **önce veri, sonra vitrin** — ama her faz sonunda gözle görülür bir şey olur.

## Faz 0 — Temel
- [x] **0.1 İskelet.** pnpm workspace, TS/ESLint/Vitest, uv projesi, `.env.example`. *Bitti:* `pnpm check` ve `uv run pytest` yeşil.
- [x] 👤 **0.2** Docker Desktop'ı aç (oturum başında yeter).
- [x] **0.3 Veritabanı.** docker-compose Postgres (yalnız 127.0.0.1:5433), Drizzle şeması, ilk migrasyon, uydurma tohum veri. *Bitti:* `pnpm db:reset` sıfırdan kurar.
- [x] **0.4 Çekirdek.** Türkçe normalize, hassasiyetli tarih, il/ilçe, kurum ve rütbe sözlüğü. *Bitti:* İ/ı, kısaltma ve tarih uç durumları testli.
- [x] **0.5 Emniyet kemerleri.** Gizli/kişisel veri sızıntısını engelleyen pre-commit (data/, görsel, dump, .env), `pnpm backup` + `restore`. *Bitti:* yasak dosya commit edilemiyor; geri yükleme denendi.

## Faz 1 — Veri toplama
- [x] **1.1 Toplayıcı çekirdeği.** robots, hız sınırı, ham arşiv, yapı bozulma alarmı. *Bitti:* sahte sunucuda yasak yol istenmiyor.
- [x] **1.2 Sahil Güvenlik** (19 kişi; uçtan uca ilk kaynak). *Bitti:* 19 kayıt raw → claim.
- [x] **1.3 Jandarma** (son 100 + gömülü foto). *Bitti:* listedeki kayıtların tamamı, foto hak kayıtlı.
- [x] **1.4 EGM** ana liste + Özel Harekât, İstihbarat, Havacılık, Jandarma Havacılık. Önce robots ve toplam ölç. *Bitti:* liste sonuna kadar alındı, sayı raporlandı, tarih türü `duyuru` işaretli.
- [x] **1.5 MSB adaptörü** (LLM'siz). Site basit istemciyi geri çevirdiği için ağdan değil, kullanıcının tarayıcıdan kaydettiği sayfadan okur. *Bitti:* testler yeşil, rapor yalnız sayı/hata kodu içeriyor.
- [ ] 👤 **1.6** MSB adaptörünü çalıştır; Claude'a yalnız sayı/hata kodu raporunu ilet.
- [x] **1.7 Elle giriş + CSV içe aktarım.** Albüm/PDF/kitap için; kaynak künyesi zorunlu. *Bitti:* örnek CSV → claim.
- [x] **1.8 Günlük çalışma.** Görev Zamanlayıcı betiği + fark raporu. *Bitti:* ikinci çalışmada 0 yeni, 0 kopya.
- [x] **1.9 Başvuru taslakları.** 4982 dilekçeleri (MSB, JGK, EGM, MEB, Aile Bakanlığı), benzer projelere ve derneklere iş birliği mektubu. *Bitti:* `_docs/basvurular/` hazır.
- [ ] 👤 **1.10** Başvuruları gönder (CİMER / e-posta). **1996–2009'un anahtarı budur; erken gönder.**

## Faz 2 — Eşleştirme ve onay paneli
- [x] **2.1 Eşleştirici.** Skor + gerekçe, kaynaklar arası adaylar. *Bitti:* elle etiketli uydurma sette yanlış "çok güçlü" = 0.
- [x] **2.2 Panel iskeleti.** Yalnız 127.0.0.1, parola, denetim kaydı. *Bitti:* ağdaki başka cihazdan açılmıyor.
- [x] **2.3 Onay kuyruğu.** Yan yana kaynaklar, klavyeyle kabul/ret/düzelt, geri al. *Bitti:* bir kayıt ≤ 20 sn'de onaylanabiliyor.
- [x] **2.4 Birleştirme ekranı.** Aday, farklar, birleştir/ayır. *Bitti:* birleştir → geri al kayıpsız.
- [x] **2.5 Olay ve yer editörü.** Aynı gün + yer için olay önerisi. *Bitti:* öneri onaylanınca kişiler olaya bağlanıyor.
- [x] **2.6 Medya ekranı.** Sürükle-bırak, hak kaydı, 10 yıl hesabı, EXIF temizliği. *Bitti:* hak kaydı olmadan kaydedilemiyor.
- [x] **2.7 Sağlık panosu.** Kaynak/yıl/kurum kapsamı, eksikler, çelişkiler, kıyas farkı. *Bitti:* sayılar SQL ile aynı.
- [~] 👤 **2.8** İlk 100 profili onayla; panelde takıldığın yerleri not et. *(Devredilen onay: 152 kayıt, yalnız yerel paket. Herkese açık paket için senin onayın gerekir.)*
- [ ] **2.9** Notlara göre hızlandırma.

## Faz 3 — Yayın paketi
- [x] **3.1 Paketleyici + doğrulayıcı.** *Bitti:* MIMARI'deki her ret koşulu için test.
- [x] **3.2 SQLite + FTS5**, Türkçe arama. *Bitti:* 10.000 uydurma kayıtta < 200 ms.
- [x] **3.3 İmza, fark paketi, tombstone.** *Bitti:* kaldırılan kişi istemciden silinir.

## Faz 4 — Tasarım dili
- [x] **4.1 Tasarım değişkenleri.** Renk, tipografi, boşluk, açık/koyu; `packages/tokens`.
- [x] **4.2 Künye levhası.** Fotoğrafsız profil görseli (deterministik SVG). *Bitti:* uzun ad ve Türkçe harfler taşmıyor.
- [x] **4.3 Ana ekran taslakları.** Bugün, Zaman Nehri, Profil, Künye, Sükût — tıklanabilir.
- [x] 👤 **4.4** Tasarımı onayla. *(1 Aralık 2026: devredildi, Claude ekran görüntüleriyle onayladı; itirazın olursa yeniden açılır.)*

## Faz 5 — Web
- [x] **5.1** Bugün (366 Gün) + Zaman Nehri. *Bitti:* 7.000 uydurma kayıtta akıcı; 29 Şubat doğru.
- [x] **5.2** Profil + Künye + olay sayfası + bağımsızlık ibaresi. *Bitti:* her alandan kaynağına ulaşılıyor.
- [x] **5.3** Arama ve filtre (il, kurum, rütbe, yıl, dönem). *Bitti:* İ/ı ve aksansız arama testli.
- [x] **5.4** Emanet (cihazda) + Sükût. *Bitti:* ağ isteği üretmiyor.
- [x] **5.5** Düzelt / Belge gönder / Kaldırılsın (localde panele düşer). *Bitti:* talep panelde görünüyor, ek güvenli saklanıyor.
- [x] **5.6** Hakkında, yöntem, kaynaklar, gizlilik, KVKK aydınlatma metni taslağı.
- [~] **5.7** Erişilebilirlik, SEO, paylaşım görseli, PWA. *Bitti:* Lighthouse ≥ 95, klavye ve ekran okuyucu turu. *(axe WCAG 2.2 AA temiz. Kalan: Lighthouse, ekran okuyucu turu, paylaşım görseli, çevrimdışı PWA, herkese açık SEO.)*

## Faz 6 — Mobil (Android önce)
- [ ] **6.1** Expo iskeleti, paket indirme + imza doğrulama, çevrimdışı. *Bitti:* uçak modunda açılır.
- [ ] **6.2** Bugün, Zaman Nehri, Profil, Künye, Arama.
- [ ] **6.3** Emanet + yıl dönümü bildirimi (cihazda), Sükût. *Bitti:* test bildirimi doğru günde planlanıyor.
- [ ] **6.4** Katkı formu, ayarlar, büyük yazı, TalkBack.
- [ ] 👤 **6.5** Telefonda bir hafta kullan.

## Faz 7 — Herkese açılmadan önce
- [ ] 👤 **7.1 Hukuk kapısı.** Avukat: fotoğraf (telif + ≤ 10 yıl), KVKK, 5651, veritabanı hakkı. Karar `ILKELER.md`'ye işlenir. **Bu bitmeden 7.4 ve 7.5 yapılmaz.**
- [ ] **7.2** Güvenlik incelemesi, geri yükleme tatbikatı, sızıntı taraması.
- [ ] **7.3** Rastgele 200 profilin kaynakla yeniden denetimi (MSB kaynaklıları 👤). *Bitti:* hata < %1, bulunanlar düzeltildi.
- [ ] 👤 **7.4** Barındırma/alan adı kararı → statik web yayını.
- [ ] 👤 **7.5** Play Store kapalı test → yayın (veri güvenliği formu, resmî görünüm kontrolü).

## Faz 8 — Derinleşme
- [ ] **8.1** İsmi Yaşayan Yerler (OSM aday → panel onayı → harita).
- [ ] **8.2** Eksik Sayfa.
- [ ] **8.3** Kare kod künyesi.
- [ ] **8.4** Okul modu.
- [ ] **8.5** Ana ekran bileşeni.
- [ ] **8.6** Valilik dalgaları (81 il, onarlı).
- [ ] **8.7** Biyografi zenginleştirme akışı.
- [ ] **8.8** Katkı sunucusu + anonim emanet sayacı.
- [ ] **8.9** Hatırat.
- [ ] **8.10** iOS.
- [ ] **8.11** İngilizce.

## Kilometre taşları

| Taş | Ne görürsün |
|---|---|
| Faz 1 sonu | Gerçek kayıtlar localde, tek veritabanında |
| Faz 2 sonu | Onaylı ilk 100 profil |
| Faz 5 sonu | Çalışan web sitesi (localhost) |
| Faz 6 sonu | Telefonunda çevrimdışı uygulama |
| Faz 7 sonu | Herkese açık arşiv |

## Riskler

| Risk | Önlem |
|---|---|
| 1996–2009 çevrimiçi kaynağı zayıf (kıyasın %46'sı) | Başvurular erken, CSV/albüm girişi, kapsamı dürüstçe gösteren sağlık panosu |
| ~7.000 onay tek kişiye çok | 20 sn/kayıt ≈ 39 saat; çok güçlü eşleşmede tek tuş, öncelik yakın yıllarda |
| Yanlış kişi/yanlış bilgi | İddia modeli, çift kaynak, 7.3 denetimi, hızlı gizleme |
| Fotoğraf itirazı | Hak kaydı, 10 yıl kapısı, tombstone |
| MSB adaptörü Claude görmeden yazılıyor | Küçük turlar, bozulma alarmı, gerekirse kurumdan veri talebi |
| Bilgisayar arızası | Yedek + harici disk + geri yükleme testi |
| Herkese açık depo | .gitignore + pre-commit + sızıntı taraması |
