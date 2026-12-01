# Durum

**Güncelleme:** 1 Aralık 2026 · **Aşama:** Faz 5 sonu · **Sıradaki:** 5.7'nin kalanı, sonra 6.1 (Expo)

## Bitenler
- **Faz 0–1** (👤 1.6, 1.10 hariç), **Faz 2** (2.1–2.7), **Faz 3**, **Faz 4**, **Faz 5** (5.1–5.6; 5.7 kısmen).
- Panel: `corepack pnpm panel` (3100) · Site: `corepack pnpm web` (3200) · Paket: `corepack pnpm paket`.

## Veritabanının gerçek hâli (vefa)
| | |
|---|---|
| Kişi | 901 (15 mükerrer birleşti) |
| Yerel pakette yayında | **152**, hepsi 2017–2026, hepsi `claude` onaylı |
| Herkese açık pakette | **0** (yalnız `sahip` onayı girer) |
| Bekleyen | 590 açık şehadet tarihi yok · 151 eşleşme kararı · 7 ad elle · 1 ad çelişiyor |
| Eşleşme adayı | 78 · Olay: 9 onaylı, 4 bekliyor · Fotoğraf: 100 onaylı (hepsi ≤ 10 yıl) |

**1996–2009 için güvenilir tarihli kayıt yok.** Önceki 13/196/705 dağılımı yanlıştı: Özel Harekât listesindeki tarihler siteye yükleme günüydü (tek güne 62 kişi). Bilinen otomatik kaynaklar bitti; kalan TSK (1.6) ve başvurularla (1.10) gelir.

## Gerçek veriden öğrenilenler
- Uydurma testler kaynağın gerçek tuhaflıklarını göstermez. Yeni kaynakta **önce değerleri gözle oku** (dağılım, çift sözcük, aynı güne yığılma), sonra onayla.
- JGK `adi` alanı soyadı içerir. EGM listesinde `default` (Giriş) kişi değildir. EGM tarihi duyurudur; gerçek tarih kişi sayfası metninden okunur.
- Kaynak 5xx verirse üstüne gitme: `python -m vefa_collector yeniden <kaynak>` ham dosyadan ağsız çalışır.

## Alınan kararlar
- Kapsam 1996+, güvenlik + kamu + 15 Temmuz. 0 TL, her şey localde. Dal `gelistirme`; `main` kullanıcıda.
- Devredilen onay kuralları: `packages/db/src/devredilen.ts` ve skill. Ad, kurum, tek ve açık şehadet tarihi; çelişkisiz.
- Yer yayında en çok il/ilçe (`yerKisa`). Birlik, olay metni, baba adı pakete hiç girmez.
- 366 Gün'e yalnız günü bilinen `sehadet` türü tarih girer.
- Fotoğraf ≤ 10 yıl: herkese açık pakette 7.1'e kadar kapalı.

## Bilinen engeller
- `corepack pnpm`; Docker açık olmalı; WebSearch/WebFetch çalışmıyor. Next Windows'ta `__next.*` yollarını bozar (`scripts/web.mjs` düzeltir).
- İkinci kaynak künyede yalnız onaylanan iddiadan görünür; birleşen 15 kişinin ikinci kaynağı henüz "Tek kaynak" sayılıyor.
- JGK sunucusu 1 Aralık'ta 07:44'te 500 verdi; sonraki günlük koşuda kontrol et.
- MSB okuyucusu gerçek sayfada denenmedi. App Store'a bakılmadı.
