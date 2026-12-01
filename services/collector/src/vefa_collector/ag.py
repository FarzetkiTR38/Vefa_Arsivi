"""Ağ katmanı. Adaptörler internete yalnız buradan çıkar; kurallar atlanamaz (CLAUDE.md 4 ve 5)."""

import os
import re
import time
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from urllib.parse import urljoin, urlsplit

import httpx

from vefa_collector import USER_AGENT
from vefa_collector.robots import Robots

AJAN = "VefaArsiviBot"
EN_AZ_ARALIK = 3.0
EN_BUYUK_GOVDE = 25 * 1024 * 1024
EN_COK_YONLENDIRME = 3
CLAUDE_AJANLARI = ("ClaudeBot", "Claude-User", "Claude-Web", "Claude-SearchBot", "anthropic-ai")


class IzinYokError(Exception):
    """Robots, beyaz liste ya da Claude kuralı isteği engelledi."""


class KaynakHatasi(Exception):
    """Kaynak beklenen yanıtı vermedi. Ayrıntı yalnız durum kodu/tür içerir, sayfa içeriği içermez."""


@dataclass(frozen=True)
class Yanit:
    url: str
    durum: int
    icerik_turu: str
    govde: bytes


class Istemci:
    """Tek kaynağa (tek alan adı, beyaz listedeki yollar) kibar erişim."""

    def __init__(
        self,
        kok: str,
        izinli_yollar: Sequence[str],
        *,
        tasiyici: httpx.BaseTransport | None = None,
        saat: Callable[[], float] = time.monotonic,
        uyu: Callable[[float], None] = time.sleep,
        claude_icinde: bool | None = None,
    ) -> None:
        self._kok = kok
        self._konak = urlsplit(kok).netloc
        self._yollar = [re.compile(y) for y in izinli_yollar]
        self._saat, self._uyu = saat, uyu
        self._son: float | None = None
        self._robots: Robots | None = None
        self._claude = "CLAUDECODE" in os.environ if claude_icinde is None else claude_icinde
        self._http = httpx.Client(
            headers={"User-Agent": USER_AGENT, "Accept-Language": "tr"},
            timeout=30,
            follow_redirects=False,
            transport=tasiyici,
            trust_env=False,
        )

    def __enter__(self) -> "Istemci":
        return self

    def __exit__(self, *_: object) -> None:
        self._http.close()

    def _bekle(self) -> None:
        aralik = EN_AZ_ARALIK
        if self._robots is not None:
            aralik = max(aralik, self._robots.bekleme(AJAN))
        if self._son is not None:
            kalan = self._son + aralik - self._saat()
            if kalan > 0:
                self._uyu(kalan)

    def _gonder(self, yontem: str, url: str, govde: object | None = None) -> tuple[httpx.Response, bytes]:
        self._bekle()
        try:
            with self._http.stream(yontem, url, json=govde) as r:
                parcalar = bytearray()
                for parca in r.iter_bytes():
                    parcalar += parca
                    if len(parcalar) > EN_BUYUK_GOVDE:
                        raise KaynakHatasi("yanıt çok büyük")
                return r, bytes(parcalar)
        except httpx.HTTPError as e:
            raise KaynakHatasi(type(e).__name__) from e
        finally:
            self._son = self._saat()

    def _robots_al(self) -> Robots:
        if self._robots is not None:
            return self._robots
        url = urljoin(self._kok, "/robots.txt")
        for _ in range(EN_COK_YONLENDIRME + 1):
            try:
                r, govde = self._gonder("GET", url)
            except KaynakHatasi as e:
                raise IzinYokError("robots.txt okunamadı, erişim yok sayıldı") from e
            if r.has_redirect_location:
                url = urljoin(url, r.headers["location"])
                if urlsplit(url).netloc != self._konak:
                    raise IzinYokError("robots.txt başka alan adına yönleniyor")
                continue
            if r.status_code == 429 or r.status_code >= 500:
                raise IzinYokError(f"robots.txt {r.status_code}, erişim yok sayıldı")
            # 4xx: robots.txt yok demektir (RFC 9309 2.3.1.3)
            self._robots = Robots(govde.decode("utf-8", "replace") if r.status_code == 200 else "")
            return self._robots
        raise IzinYokError("robots.txt yönlendirme döngüsü")

    def denetle(self, url: str) -> None:
        p = urlsplit(url)
        if p.scheme != "https" or p.netloc != self._konak:
            raise IzinYokError("alan adı dışı adres")
        # ".." ve kodlanmış eğik çizgi ile beyaz listeden kaçılamasın
        if ".." in p.path or re.search(r"%2e|%2f|%5c|\\", p.path, re.I):
            raise IzinYokError("şüpheli yol")
        if not any(y.fullmatch(p.path) for y in self._yollar):
            raise IzinYokError("yol beyaz listede değil")
        robots = self._robots_al()
        if not robots.izinli(AJAN, url):
            raise IzinYokError("robots.txt yasaklıyor")
        if self._claude and not all(robots.izinli(a, url) for a in CLAUDE_AJANLARI):
            raise IzinYokError("robots.txt Claude'u yasaklıyor; bu adaptörü yalnız kullanıcı çalıştırır")

    def iste(self, yol: str, *, yontem: str = "GET", govde: object | None = None) -> Yanit:
        url = urljoin(self._kok, yol)
        for _ in range(EN_COK_YONLENDIRME + 1):
            self.denetle(url)
            r, icerik = self._gonder(yontem, url, govde)
            if r.has_redirect_location and yontem == "GET":
                url = urljoin(url, r.headers["location"])
                continue
            if r.status_code != 200:
                raise KaynakHatasi(f"HTTP {r.status_code}")
            return Yanit(url, r.status_code, r.headers.get("content-type", ""), icerik)
        raise KaynakHatasi("yönlendirme döngüsü")
