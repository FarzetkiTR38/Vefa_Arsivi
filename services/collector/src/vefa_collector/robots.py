"""robots.txt (RFC 9309). Standart kütüphanedeki ayrıştırıcı * ve $ desteklemediği için kullanılmıyor."""

import re
from dataclasses import dataclass, field
from urllib.parse import quote, unquote_to_bytes, urlsplit


def _bicim(yol: str) -> str:
    """Aynı yolun farklı yüzde-kodlu yazımlarını tek biçime getirir."""
    return quote(unquote_to_bytes(yol), safe="/*$?=&;:@!'(),+~-._")


def _desen(kural: str) -> re.Pattern[str]:
    son = kural.endswith("$")
    govde = _bicim(kural[:-1] if son else kural)
    return re.compile(".*".join(re.escape(p) for p in govde.split("*")) + ("$" if son else ""))


@dataclass
class _Grup:
    ajanlar: list[str] = field(default_factory=list)
    kurallar: list[tuple[bool, str]] = field(default_factory=list)
    bekleme: float | None = None


class Robots:
    def __init__(self, metin: str) -> None:
        self._gruplar: list[_Grup] = []
        grup: _Grup | None = None
        kural_goruldu = False
        for satir in metin.lstrip("\ufeff").splitlines():
            ad, ayrac, deger = satir.split("#", 1)[0].partition(":")
            if not ayrac:
                continue
            ad, deger = ad.strip().lower(), deger.strip()
            if ad == "user-agent":
                if grup is None or kural_goruldu:
                    grup = _Grup()
                    self._gruplar.append(grup)
                    kural_goruldu = False
                grup.ajanlar.append(deger.lower())
            elif grup is not None and ad in ("allow", "disallow"):
                kural_goruldu = True
                if deger:
                    grup.kurallar.append((ad == "allow", deger))
            elif grup is not None and ad == "crawl-delay":
                kural_goruldu = True
                try:
                    grup.bekleme = float(deger)
                except ValueError:
                    continue

    def _gecerli(self, ajan: str) -> list[_Grup]:
        ajan = ajan.lower()
        ozel = [g for g in self._gruplar if ajan in g.ajanlar]
        return ozel or [g for g in self._gruplar if "*" in g.ajanlar]

    def izinli(self, ajan: str, url: str) -> bool:
        p = urlsplit(url)
        yol = _bicim((p.path or "/") + (f"?{p.query}" if p.query else ""))
        # En uzun eşleşen kural kazanır; eşitlikte izin (RFC 9309 2.2.2).
        eslesen = [
            (len(_bicim(kural)), izin)
            for g in self._gecerli(ajan)
            for izin, kural in g.kurallar
            if _desen(kural).match(yol)
        ]
        return max(eslesen)[1] if eslesen else True

    def bekleme(self, ajan: str) -> float:
        return max((g.bekleme or 0.0 for g in self._gecerli(ajan)), default=0.0)
