# Durum

**Güncelleme:** 1 Aralık 2026 · **Aşama:** Faz 0 · **Sıradaki:** 1.2–1.4 gerçek toplama, sonra 0.5 yedek

## Yapılanlar
- GPT belgesi okundu, kaynaklar ve benzer projeler ölçüldü, plan yazıldı.
- **0.3, 1.1, 1.9 bitti:** şema + DB kuralları (mutasyon 11/11), ağ katmanı, boru hattı, SGK/JGK/EGM adaptörleri (provaları geçti), başvuru taslakları.
- **0.4 bitti:** `packages/core` — Türkçe metin, hassasiyetli tarih, 81 il, kurum, rütbe; mutasyonla sınandı.
- **1.7 bitti:** `python -m vefa_collector ekle` (CSV) + `corepack pnpm db:kaynak`.
- **0.5 bitti:** sızıntı kancası; `corepack pnpm backup` (alır, doğrular, geri yüklemeyi dener). **1.2 bitti:** 19 kişi veritabanında.
- **0.1 bitti:** pnpm workspace + `packages/core`, uv projesi `services/collector`. `corepack pnpm check` ve `uv run pytest` yeşil; biçim, lint, tip ve test denetimlerinin bozuk kodda kırıldığı denendi..

## Alınan kararlar
- Ad: **Vefa Arşivi**. Kapsam: 1996+, güvenlik + kamu görevlileri + 15 Temmuz.
- Fotoğraf: resmî fotoğraf kaynağıyla; ≤ 10 yıl olanlar herkese açık yayında 7.1'e kadar kapalı; robots.txt'in yasakladığı klasör bot ile çekilmez.
- 0 TL, her şey localde (Docker). Sunucu sonra. Play hesabı mevcut.
- Onay: başta yalnız proje sahibi.

## Bekleyen 👤 işler
- 1.10 Başvurular (1.9 sonrası) — uzun sürer, erken gönderilmeli.

## Bilinen engeller
- `pnpm` PATH'te yok → `corepack pnpm`. TypeScript 7 yerine 6.0.3 (typescript-eslint uyumu).
- Planlama oturumunda WebSearch/WebFetch çalışmadı; araştırma tarayıcı ve curl ile yapıldı.
- App Store bakılmadı. EGM çevrimiçi listesi yalnız 413 kayıt: polis için ek kaynak (başvuru, valilik) gerekiyor.
