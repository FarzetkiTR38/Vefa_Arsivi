# Durum

**Güncelleme:** 1 Aralık 2026 · **Aşama:** Faz 2 · **Sıradaki:** 2.2 Panel iskeleti

## Bitenler
- **Faz 0** (0.1–0.5): iskelet, PostgreSQL şeması + kuralları, Türkçe çekirdek, sızıntı kancası, denetimli gönderme (`scripts/gonder.sh`), yedek + geri yükleme provası.
- **Faz 1** (👤 1.6 ve 1.10 hariç): ağ katmanı, boru hattı, SGK/JGK/EGM/Özel Harekât/Havacılık gerçek veride; elle CSV girişi; MSB kayıtlı sayfa okuyucusu (gerçek sayfada denenmedi); günlük koşu; başvuru taslakları.
- **2.1:** eşleştirici (`corepack pnpm db:eslestir`).

## Veritabanının gerçek hâli (vefa)
| | |
|---|---|
| Kişi (taslak) | 914 — SGK 19, JGK 100, EGM 413, Özel Harekât 359, Havacılık 23 |
| İddia | 4.654, hepsi `bekliyor` |
| Fotoğraf | 100 (JGK), hepsi `bekliyor`; tamamı ≤ 10 yıl → yayın kapısı 7.1 |
| Eşleşme adayı | 31 (3 çok güçlü, 28 incele) |
| Yayınlanan | 0 (onay kullanıcıda: 2.8) |
| Yıllara göre | 1996–2009: **13** · 2010–2016: 196 · 2017–2026: 705 |

914, kıyas sayısının (6.782) yaklaşık %13'ü; mükerrerler birleşince biraz azalır. **Bilinen otomatik kaynaklar bitti**; kalan büyük bölüm TSK (1.6) ve 1996–2009 (1.10 başvuruları) ile gelir.

## Alınan kararlar
- Ad: **Vefa Arşivi**. Kapsam: 1996+, güvenlik + kamu görevlileri + 15 Temmuz. Onay: yalnız proje sahibi.
- Fotoğraf: resmî fotoğraf kaynağıyla; ≤ 10 yıl olanlar herkese açık yayında 7.1'e kadar kapalı; robots.txt'in yasakladığı klasör bot ile çekilmez.
- 0 TL, her şey localde. Çalışma dalı `gelistirme`; `main` kullanıcıda.
- EGM/SGK liste tarihi `duyuru` türündedir; şehadet tarihi saymak panelde insan kararıdır. JGK'da alan başlığı açıkça "Şehadet Tarihi".
- JGK detay yanıtından yalnız ekranda gösterilen alanlar saklanır. EGM İstihbarat listesi otomatik alınmaz.
- Eşleştiricide herhangi bir uyarı varsa skor ne olursa olsun "incele".

## Panelde (2.2–2.7) unutulmayacaklar
- Panel `vefa.actor` ayarını her işlemde yazmalı (denetim kaydı).
- `kurum` iddiası koddur (`egm`, `jgk`…), `KURUMLAR` sözlüğünden gösterilir. EGM ana listesinde 137 kayıtta soyad ayrılmamış.
- `olay` iddiası kaynak metnidir: aynen yayınlanmaz, kendi cümlemizle yazılır.
- Medyada `publish_after` boş gelir; onaylı şehadet tarihinden `portreYayinTarihi` ile hesaplanır.

## Bilinen engeller
- `pnpm` PATH'te yok → `corepack pnpm`. Docker Desktop açık olmalı. WebSearch/WebFetch çalışmıyor.
- Yedekteki fotoğraf ve ham dosyalar sabit bağlantıdır; disk arızasına karşı harici kopya şart (👤).
- App Store'a bakılmadı.
