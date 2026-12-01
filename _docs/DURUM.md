# Durum

**Güncelleme:** 1 Aralık 2026 · **Aşama:** Faz 0 · **Sıradaki:** 0.3 (Docker gerekir; kapalıysa 0.4)

## Yapılanlar
- GPT belgesi okundu, kaynaklar ve benzer projeler ölçüldü, plan yazıldı.
- **0.4 bitti:** `packages/core` — Türkçe metin, hassasiyetli tarih, 81 il, kurum, rütbe; mutasyonla sınandı.
- **0.5a:** sızıntı taraması commit/push kancası olarak kurulu (yedek kısmı bekliyor).
- **0.1 bitti:** pnpm workspace + `packages/core`, uv projesi `services/collector`. `corepack pnpm check` ve `uv run pytest` yeşil; biçim, lint, tip ve test denetimlerinin bozuk kodda kırıldığı denendi..

## Alınan kararlar
- Ad: **Vefa Arşivi**. Kapsam: 1996+, güvenlik + kamu görevlileri + 15 Temmuz.
- Fotoğraf: resmî fotoğraf kaynağıyla; ≤ 10 yıl olanlar herkese açık yayında 7.1'e kadar kapalı; robots.txt'in yasakladığı klasör bot ile çekilmez.
- 0 TL, her şey localde (Docker). Sunucu sonra. Play hesabı mevcut.
- Onay: başta yalnız proje sahibi.

## Bekleyen 👤 işler
- 0.2 Docker Desktop'ı aç (1 Aralık'ta kapalı görünüyordu).
- 1.10 Başvurular (1.9 sonrası) — uzun sürer, erken gönderilmeli.

## Bilinen engeller
- `pnpm` PATH'te yok → `corepack pnpm`. TypeScript 7 yerine 6.0.3 (typescript-eslint uyumu).
- Planlama oturumunda WebSearch/WebFetch çalışmadı; araştırma tarayıcı ve curl ile yapıldı.
- App Store, EGM alt birimleri ve EGM toplam kayıt sayısı ölçülmedi.
