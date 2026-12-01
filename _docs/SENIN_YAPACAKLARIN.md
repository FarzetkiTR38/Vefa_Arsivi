# Senin Yapacakların

Claude'un yapamayacağı ya da senin kararın olan işler burada birikir. Proje bitince sırayla yaparsın. `⏳` = cevabı uzun sürer, beklemeden yapman projeyi hızlandırır.

## Hemen yapılabilir
- [ ] ⏳ Depoyu private yap (önerilir): GitHub → Settings → General → Danger Zone → Change visibility.

- [ ] **İmza anahtarını sakla:** `data/anahtar/imza.pem` dosyasını USB belleğe kopyala, kimseyle paylaşma. Kaybolursa uygulama güncellemelerini imzalayamazsın; yedeğe bilerek girmez.
- [ ] ⏳ Haftada bir `data/backups/` içindeki en yeni klasörü harici diske **kopyala**. Aynı diskteki yedek, disk arızasına ve fotoğraf dosyalarının bozulmasına karşı korumaz (yer kaplamasın diye asıl dosyalara bağlıdır).

## Veri
- [ ] ⏳ **1.10 Başvuruları gönder.**
  1. [1-bilgi-edinme.md](basvurular/1-bilgi-edinme.md): CİMER'den 6 ayrı başvuru (MSB, JGK, EGM, SGK, MEB, ASHB).
  2. [2-is-birligi.md](basvurular/2-is-birligi.md): benzer arşivlere A, derneklere B, valiliklere C metni.
  3. Gelen listeyi/dosyayı depoya koyma; `data/gelen/` klasörüne koy ve Claude'a "dosya geldi" de. MSB'den gelen dosyayı Claude'a açtırma, önce söyle.
- [ ] **1.6 MSB sayfasını içe al.**
  1. Tarayıcında `https://www.msb.gov.tr/SehitVefat/Sehitlerimiz` sayfasını aç, listenin tamamı görünene kadar ilerle.
  2. Ctrl+S → *Web Sayfası, Yalnızca HTML* → proje içinde `data/gelen/msb/1.html`. Sayfa sayfa ilerliyorsa `2.html`, `3.html`…
  3. **Kendi** terminalinde çalıştır (Claude'un içinde bilerek çalışmaz): `cd services/collector`, sonra `uv run python -m vefa_collector msb --prova`
  4. Kişi sayısı doğru görünüyorsa aynı komutu `--prova` olmadan çalıştır. Eski dosyaları klasörden silme; kayıtlar azalırsa sistem güvenlik için reddeder.
  5. `HATA` çıkarsa Claude'a yalnız o satırı ilet (sayı içerir, isim içermez). Sayfa içeriğini yapıştırma.
- [ ] **1.8 Günlük koşuyu zamanla** (isteğe bağlı). Docker Desktop → Settings → General → *Start Docker Desktop when you sign in*. Sonra Windows *Görev Zamanlayıcı* → *Temel Görev Oluştur* → her gün 12:00 → *Program başlat*: program `node`, bağımsız değişken `scripts/gunluk.mjs`, başlangıç yeri proje klasörü. Sonuç: `data/gunluk/`.

## Onay
- [ ] **2.8 Profilleri kendin onayla.** Claude 152 kaydı kurallara göre onayladı (`claude` adıyla, yalnız yerel). Herkese açık yayına **yalnız senin onayladıkların** girer.
  1. Docker Desktop açık olsun. `corepack pnpm panel:derle`, sonra `corepack pnpm panel`
  2. Tarayıcıda `http://127.0.0.1:3100`. Parola: proje klasöründeki `.env` dosyasında `PANEL_PASSWORD`.
  3. *Eşleşme*: 78 aday (çoğu, Özel Harekât listesindeki tarihsiz kayıtla ana listedeki aynı isim). Emin olmadığını bekletebilirsin.
  4. *Onay*: Enter = onayla ve sıradaki, S = atla. 590 kayıtta şehadet tarihi yok; kaynak bulununca eklenecek.
  5. Takıldığın yerleri Claude'a yaz (2.9).
- [ ] **4.4 Tasarıma bak** (devredilen onayla geçti): `corepack pnpm web:derle`, `corepack pnpm web` → `http://127.0.0.1:3200`. Beğenmediğini yaz, değiştirilir.
- [ ] **6.5 Uygulamayı telefonda bir hafta kullan.**

## Yayın
- [ ] **7.1 Avukata danış** (fotoğraf, KVKK, 5651, veritabanı hakkı). Bu olmadan yayın yok.
- [ ] `gelistirme` dalını incele, `main`'e birleştir.
- [ ] **7.4 Barındırma ve alan adı**, web yayını.
- [ ] **7.5 Play Store** kapalı test ve yayın.
