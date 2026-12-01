# Mimari

## Ana fikir: canlı mutfak, donmuş yayın

Toplama, eşleştirme ve onay **senin bilgisayarında** olur (mutfak). Halka açılan şey, onaylı veriden üretilen **salt okunur yayın paketidir**. Web bundan statik üretilir, mobil bunu indirir.

```text
 Resmî kaynaklar        Albüm / PDF / aile belgesi
        │ botlar                │ panelden elle
        ▼                       ▼
 ┌────────────── LOCAL (Docker + Node + Python) ──────────────┐
 │ raw  →  ayrıştır  →  iddia (claim)  →  eşleştirme adayı    │
 │                         ▼                                  │
 │               PANEL: onayla / birleştir / reddet           │
 │                         ▼                                  │
 │               yayın görünümü  →  paketle + imzala          │
 └─────────────────────────┬──────────────────────────────────┘
                           ▼
        vefa-YYYY.MM.DD  (manifest + JSON + SQLite + görseller)
                 ┌─────────┴─────────┐
            apps/web             apps/mobile
         statik Next.js       Expo, çevrimdışı SQLite
```

Kazanç: sunucusuz 0 TL, saldırı yüzeyi küçük, hızlı, sürümlenebilir. Sonradan sunucu gerekirse yalnız "katkı al" uç noktası eklenir; çekirdek değişmez.

## Teknoloji

| Katman | Seçim | Neden |
|---|---|---|
| Depo | pnpm workspaces (corepack) | Web, panel, mobil ortak tip/mantık |
| Veritabanı | PostgreSQL (Docker, `127.0.0.1:5433`), `pg_trgm`, `unaccent` | PostGIS/Elasticsearch/Redis/MinIO bu ölçekte gereksiz |
| Şema | Drizzle + SQL migrasyon, tek sahibi `packages/db` | Python yalnız `raw_*` ve `claim` tablolarına yazar |
| Toplayıcı | Python 3.12 + uv, httpx, selectolax, pydantic, typer | Deterministik, test edilebilir |
| Panel | Next.js, yalnız `127.0.0.1` | Klavye odaklı hızlı onay |
| Web | Next.js `output: export` | Statik; arama tarayıcıda (MiniSearch) |
| Mobil | Expo (React Native), expo-sqlite FTS5, expo-notifications | Önce Android. Expo Go ile cihazda test; mağaza derlemesi en sonda |
| Medya | `data/media/<sha256>` | Dışarı bağımlılık yok |
| Test | Vitest, pytest, Playwright | |
| Zamanlama | Windows Görev Zamanlayıcı | PC açıkken günde 2 kez |

Sürümler Görev 0.1'de o günün kararlı sürümüne sabitlenir. Expo Go'nun kısıtladığı bir özellik çıkarsa (ör. bildirim, widget) 6.x'te geliştirme derlemesine geçilir.

## Klasörler

```text
apps/panel  apps/web  apps/mobile
packages/core      # tarih, Türkçe normalize, rütbe sözlüğü, tipler
packages/db        # şema, migrasyon, sorgu
packages/bundle    # yayın paketi üretici + şema + doğrulayıcı
packages/tokens    # tasarım değişkenleri (web + mobil)
services/collector # Python botlar
data/              # git dışı: raw, media, bundles, backups
```

## Veri modeli

Temel karar: **kişi satırına bilgi yazılmaz, iddia yazılır.** Her bilgi "şu kaynak, şu kişi için, şu alanda, şunu diyor" kaydıdır; yayınlanan değer bunlardan insan onayıyla **seçilir**. Çelişki kaybolmaz, künye kendiliğinden oluşur.

| Tablo | Önemli alanlar |
|---|---|
| `source` | kod, ad, sınıf (R1…D), robots özeti, `llm_allowed`, `photo_allowed` |
| `raw_document` | source, url, fetched_at, sha256, dosya yolu, http durumu |
| `raw_record` | document, kaynak içi anahtar, ayrıştırılmış JSON, sha256, parser sürümü |
| `person` | id (UUIDv7), `slug` (kalıcı), durum: `taslak/yayında/gizli/birleşti`, `merged_into` |
| `claim` | person, alan, değer (JSON), raw_record, alıntı, durum: `bekliyor/kabul/ret`, karar veren/zaman |
| `published_field` | person, alan, seçilen claim — **yayına giden tek yer** |
| `event`, `event_person` | tür, tarih (hassasiyetli), yer, özet; olay ↔ kişi |
| `place` | il, ilçe, ad, enlem/boylam (yalnız il/ilçe merkezi), eski adlar |
| `rank`, `institution` | standart ad + kısaltmalar ("J. Uzm.Çvş.") |
| `media` | person, sha256, kaynak, dayanak, `publish_after`, durum |
| `match_candidate` | iki kayıt, skor, gerekçe kırılımı, karar |
| `named_place` | OSM id, tür, ad, il/ilçe, aday kişi, karar |
| `contribution` | kişi, tür, mesaj, ekler, durum, silinme tarihi |
| `audit_log` | kim, ne, eski, yeni, ne zaman (silinemez) |
| `release` | sürüm, kayıt sayısı, manifest hash |

Alanlar: `ad, soyad, baba_adi*, rutbe, kurum, birlik, gorev_yeri, dogum_tarihi, dogum_yeri, memleket, sehadet_tarihi, sehadet_yeri, olay, olay_turu, defin_yeri, biyografi, gorev_gecmisi`
`*` baba adı yalnız eşleştirmede kullanılır, **yayınlanmaz**.

**Tarih** = `{deger, hassasiyet: gun|ay|yil, tur: sehadet|olay|duyuru|defin}`. Duyuru tarihi hiçbir zaman sessizce şehadet tarihine dönüşmez.

**Türkçe normalize:** `İ→i, I→ı` yerel küçük harf; eşleştirme anahtarında ayrıca aksansız biçim; unvan/rütbe/"Şehit" öneki soyulur.

## Eşleştirme

- Aday: ad anahtarı benzer (trgm ≥ 0,6) ve tarih farkı ≤ 30 gün, ya da ad eşit ve kurum eşit.
- Skor: ad .35, tarih .30, baba adı .15, kurum .08, rütbe .05, yer .07. Eksik alan cezalandırılmaz, ağırlık yeniden dağıtılır.
- ≥ .95 "çok güçlü", .75–.95 "incele", altı gösterilmez. **Hiçbiri otomatik birleşmez**; çok güçlüler tek tuşla onaylanır.
- Baba adı veya doğum tarihi çelişirse skor ne olursa olsun "incele".
- Her birleştirme geri alınabilir (iddialar korunur).

## Toplayıcı sözleşmesi

Her adaptör: `discover() → fetch() → parse()`; parse ağsız ve saftır (ham dosyadan tekrar çalışır). Ağ katmanı robots.txt kontrolünü, 3 sn aralığı, ETag'i, `VefaArsiviBot` kimliğini zorunlu kılar. Sayfa yapısı değişirse (kayıt sayısı %20 düşer, zorunlu alan boşalırsa) **çalışma reddedilir**, veri silinmez. Kaynaktan kaybolan kayıt otomatik silinmez, panelde uyarı olur.

## Yayın paketi

`manifest.json` (sürüm, sayılar, sha256, Ed25519 imza) · `people/*.json` · `days/MM-DD.json` · `years/*.json` · `events/*.json` · `archive.sqlite` (FTS5) · `media/`.

Paketleyici şu durumlarda **üretmez**: kaynaksız alan, onaysız iddia, hak kaydı olmayan medya, gizli kişi, baba adı, bozuk slug. Kaldırılan kişi yeni paketin `tombstones` listesine (yalnız id) girer; mobil bir sonraki açılışta siler.

## Emanet (gizlilik)

Seçim yalnız cihazda. Yıl dönümü bildirimi cihazda planlanır (yaklaşan 12 ay, açılışta yenilenir). Sunucu fazında yalnız kişi başına anonim sayaç; kimlik, IP, cihaz no saklanmaz. Sayı kamuya gösterilmez, yalnız "emaneti olmayanlar" listesine hizmet eder.

## Yedek

`pnpm backup`: pg_dump + media + raw → `data/backups` (son 7 gün + 4 hafta). 👤 haftalık bir kopya harici diske. Geri yükleme testi her faz sonunda.
