---
name: devam
description: Vefa Arşivi yol haritasını ilerletir. Kullanıcı "devam et", "devam", "yolla gelsin" dediğinde ya da bir yol haritası görevi istediğinde kullan. Görevi yapar, doğrular, commit atar, push eder, yeniden kontrol eder ve sıradaki göreve geçer.
---

# Devam

Kullanıcı 1 Aralık 2026'da bu döngü için yetki verdi: her değişikliği **kontrol ettikten sonra** commit + push, sorun yoksa sıradaki göreve geç, kendisine düşen işleri dosyada biriktir.

## Döngü

1. **Yönünü bul.** `_docs/DURUM.md` → `_docs/YOL_HARITASI.md` içindeki ilk işaretsiz, 👤 olmayan görev. `git status` ile yarım iş var mı bak; kullanıcıya ait beklenmedik değişiklik varsa ona dokunma, commit'e katma.
2. **Yap.** Yalnız o görevin kapsamı.
3. **Kontrol et (commit öncesi).** Hepsi geçmeden commit yok:
   - `corepack pnpm check` yeşil
   - görevin *Bitti* ölçütü gerçekten çalıştırılarak sağlandı
   - önemli denetimler `python scripts/mutasyon.py` ile denendi (taban yeşil değilse sonuç geçersizdir)
   - `git diff` baştan sona okundu
4. **Commit.** Yalnız `bash scripts/gonder.sh <mesaj-dosyası> [--db] <dosyalar>` ile (denetim düşerse göndermez; elle `git commit` yok). Komutları `set -e` ile zincirle. Dosyaları adıyla ver. Mesaj: `<görev no>: <ne yapıldı>`. Yol haritası işareti ve `DURUM.md` aynı commit'te. Sonuna oturumun verdiği Co-Authored-By satırı.
5. **Push.** Yalnız `gelistirme` dalına. `--force`, `--no-verify`, geçmişi yeniden yazma yok. Reddedilirse nedenini bul; körlemesine pull/merge yapma.
6. **Kontrol et (push sonrası).** `git status` temiz, yerel ve uzak HEAD aynı, push edilen dosya listesinde beklenmeyen şey yok. Sorun varsa yeni commit ile düzelt.
7. **Sıradaki göreve geç.** Token/süre bitiyorsa çalışır hâlde commit et, kaldığın yeri `DURUM.md`'ye yaz.

## Kullanıcıya düşen işler

👤 işleri yapma, onun adına karar verme, bunun için durma: [`_docs/SENIN_YAPACAKLARIN.md`](../../../_docs/SENIN_YAPACAKLARIN.md) dosyasına **adım adım, kopyala-yapıştır düzeyinde** ekle ve engelsiz işe geç. Proje bitince bu dosyayı kullanıcıya sun.

## Devredilen onaylar

Kullanıcı 1 Aralık 2026'da onay gerektiren işleri Claude'a devretti: kayıt, birleştirme, fotoğraf (2.8) ve tasarım (4.4). Koşulları:

- Denetim kaydına `claude` yazılır; hiçbir zaman kullanıcının kimliği (`sahip`) kullanılmaz.
- Yalnız kaynakta açıkça yazan, kuralla doğrulanabilen onaylanır. Tereddütlü olan bekler.
- Herkese açık paket yalnız `sahip` onaylı kayıtları içerir; `claude` onayı yerel pakette geçerlidir.
- MSB kaynaklı kayıtlar Claude tarafından okunmaz ve onaylanmaz.

## Yetkinin kapsamadıkları

Bunlar "tam yetki" ile de açılmaz; listeye yazılır:

- `main`'e push/merge, depo görünürlüğü, GitHub ayarları
- herkese açık yayın (barındırma, alan adı, Play Store), hesap açma, ödeme
- kurumlara/kişilere başvuru, e-posta, mesaj gönderme
- msb.gov.tr'ye erişim, robots.txt'in yasakladığı yollar, CAPTCHA/WAF aşma
- gerçek veriyi silme (`data/`, dolu veritabanı); `db:reset` yalnız test veritabanında
- `CLAUDE.md`'deki aşılmaz kurallar
