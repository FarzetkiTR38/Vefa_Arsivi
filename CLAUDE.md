# Vefa Arşivi — Çalışma Kuralları

1996'dan bugüne şehitlerimizin kaynaklı, saygılı dijital arşivi. Web + mobil. Kullanıcıyla **Türkçe** konuşulur.

## Çalışma döngüsü

Kullanıcı "devam et" dediğinde ya da görev istediğinde **`devam` skill'ini** uygula: yap → kontrol et → commit → push (`gelistirme`) → yeniden kontrol et → sıradaki görev. 👤 işler `_docs/SENIN_YAPACAKLARIN.md` dosyasında birikir, beklenmez.

`DURUM.md` en fazla 60 satır: eskiyi sil, günlük tutma. Belgelerin hepsini her seferinde okuma; yalnız görevle ilgili olanı oku.

## Aşılmaz kurallar

1. **Kaynaksız bilgi yazılmaz.** Boşsa boş kalır; tahmin, LLM bilgisi, "muhtemelen" yok.
2. **İnsan onayı olmadan hiçbir şey herkese açık yayınlanmaz**; birleştirme kararı da dahil. Devredilen `claude` onayı yalnız yerel pakette geçerlidir.
3. **Depo herkese açık.** `data/`, fotoğraf, dump, ham HTML, gerçek kişi içeren fixture, `.env` git'e girmez. Testlerde uydurma isim kullanılır (`Örnek KİŞİ`).
4. **msb.gov.tr'ye Claude erişmez** (robots.txt Claude'u adıyla yasaklıyor). Adaptörü Claude yazar, kullanıcı çalıştırır. MSB içeriği hiçbir LLM'e verilmez, ham çıktısı sohbete yapıştırılmaz.
5. Botlar robots.txt'e uyar, kimliğini açıkça söyler, kaynak başına en fazla 1 istek / 3 sn. CAPTCHA/WAF aşılmaz.
6. Başka arşivlerin veritabanı **kopyalanmaz**; yalnız toplam sayı kıyası yapılır.
7. Yapay zekâ ile şehit fotoğrafı üretme, canlandırma, renklendirme, seslendirme **yok**.
8. Reklam, beğeni, puan, sıralama, siyasi yorum, sansasyonel anlatım **yok**.
9. Aileye dair ad, adres, çocuk bilgisi ve görev güvenliğini etkileyecek ayrıntı yayınlanmaz.
10. Arayüz dili sade ve vakur: "şehit oldu" / "şehadet tarihi". Ünlem ve emoji yok.

## Ortam

Windows 10, Node 24, Python 3.12, uv, Docker (elle açılır). Her şey **localde, 0 TL**. Android SDK yok: mobil Expo Go ile telefonda denenir. Disk dar (~39 GB boş): ağır imaj/SDK kurmadan önce sor.

## Komutlar

`pnpm` PATH'te yok; `corepack pnpm` kullan, betiklerin içinde iç içe `pnpm` çağırma.

- `corepack pnpm install` · `corepack pnpm check` (TS + Python, hepsi) · `corepack pnpm check:ts` · `corepack pnpm format`
- `cd services/collector && uv sync` · `uv run pytest`
- TypeScript 6.0'da sabit: typescript-eslint 8.74 TS 7'yi desteklemiyor.
- İnternet yavaş (ilk kurulum dakikalar sürer): kurulumları arka planda çalıştır, kopyasını başlatma.
- Bash aracı `set -e`yi dikkate almaz ve çift ters eğik çizgiyi teke indirir: adımların çıkış kodunu yazdır, kod dosyalarını Write/Edit ile değiştir.
- `corepack pnpm check:db` (Docker açık olmalı) · `db:goc` · `db:eslestir` · `backup`. `db:reset` yalnız `vefa_test`.
- Panel: `corepack pnpm panel:derle` → `corepack pnpm panel` (127.0.0.1:3100). Uydurma veriyle: `node scripts/panel.mjs dene` (3199). Claude gerçek panelden onay vermez; orada her karar `sahip` yazılır.
- Bash'e çok uzun komut/heredoc verme (kesiliyor); dosyaları Write ile yaz.
