from collections.abc import Callable

import httpx
import pytest

from vefa_collector import USER_AGENT
from vefa_collector.ag import EN_BUYUK_GOVDE, Istemci, IzinYokError, KaynakHatasi
from vefa_collector.robots import Robots

KOK = "https://ornek.test/"
ROBOTS = "User-agent: *\nDisallow: /kurumlar\nDisallow: /Belge/*\n\nUser-agent: ClaudeBot\nDisallow: /\n"


class Sahte:
    """Her isteği kaydeden sahte sunucu ve sahte saat."""

    def __init__(self, yanitla: Callable[[httpx.Request], httpx.Response] | None = None) -> None:
        self.istekler: list[httpx.Request] = []
        self.zamanlar: list[float] = []
        self.an = 1000.0
        self._yanitla = yanitla or (lambda _: httpx.Response(200, text="tamam"))
        self.robots = httpx.Response(200, text=ROBOTS)

    def _isle(self, r: httpx.Request) -> httpx.Response:
        self.istekler.append(r)
        self.zamanlar.append(self.an)
        return self.robots if r.url.path == "/robots.txt" else self._yanitla(r)

    def _uyu(self, s: float) -> None:
        self.an += s

    def istemci(self, yollar: tuple[str, ...] = ("/.*",), claude: bool = False) -> Istemci:
        return Istemci(
            KOK,
            yollar,
            tasiyici=httpx.MockTransport(self._isle),
            saat=lambda: self.an,
            uyu=self._uyu,
            claude_icinde=claude,
        )

    @property
    def yollar(self) -> list[str]:
        return [r.url.raw_path.decode() for r in self.istekler if r.url.path != "/robots.txt"]


@pytest.mark.parametrize("yol", ["/kurumlar/a.jpg", "/kurumlar", "/Belge/x.pdf", "/%6Burumlar/a.jpg"])
def test_yasak_yol_sunucudan_hic_istenmez(yol: str) -> None:
    s = Sahte()
    with s.istemci() as i, pytest.raises(IzinYokError):
        i.iste(yol)
    assert s.yollar == []


def test_izinli_yol_istenir_ve_kimlik_aciktir() -> None:
    s = Sahte()
    with s.istemci() as i:
        assert i.iste("/liste").govde == b"tamam"
    assert s.yollar == ["/liste"]
    assert all(r.headers["user-agent"] == USER_AGENT for r in s.istekler)


@pytest.mark.parametrize(
    "yol",
    [
        "/baska",
        "https://kotu.test/liste",
        "http://ornek.test/liste",
        "/liste/../baska",
        "/liste%2f..%2fbaska",
    ],
)
def test_beyaz_liste_disi_istenmez(yol: str) -> None:
    s = Sahte()
    with s.istemci(("/liste.*",)) as i, pytest.raises(IzinYokError):
        i.iste(yol)
    assert s.yollar == []


@pytest.mark.parametrize("hedef", ["/kurumlar/gizli", "https://kotu.test/", "http://ornek.test/liste"])
def test_yonlendirme_kurallari_atlatamaz(hedef: str) -> None:
    s = Sahte(lambda _: httpx.Response(302, headers={"location": hedef}))
    with s.istemci() as i, pytest.raises(IzinYokError):
        i.iste("/liste")
    assert s.yollar == ["/liste"]


def test_claude_yasaksa_claude_icinden_istenmez_kullanici_calistirabilir() -> None:
    s = Sahte()
    with s.istemci(claude=True) as i, pytest.raises(IzinYokError, match="Claude"):
        i.iste("/liste")
    assert s.yollar == []
    with s.istemci(claude=False) as i:
        i.iste("/liste")
    assert s.yollar == ["/liste"]


def test_claude_ortami_kendiliginden_algilanir(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CLAUDECODE", "1")
    s = Sahte()
    i = Istemci(KOK, ["/.*"], tasiyici=httpx.MockTransport(s._isle), saat=lambda: s.an, uyu=s._uyu)
    with i, pytest.raises(IzinYokError, match="Claude"):
        i.iste("/liste")


def test_istekler_arasi_en_az_uc_saniye() -> None:
    s = Sahte()
    with s.istemci() as i:
        for _ in range(3):
            i.iste("/liste")
    farklar = [b - a for a, b in zip(s.zamanlar, s.zamanlar[1:], strict=False)]
    assert len(farklar) == 3
    assert min(farklar) >= 3


def test_crawl_delay_daha_uzunsa_ona_uyulur() -> None:
    s = Sahte()
    s.robots = httpx.Response(200, text="User-agent: *\nCrawl-delay: 10\n")
    with s.istemci() as i:
        i.iste("/liste")
        i.iste("/liste")
    assert s.zamanlar[2] - s.zamanlar[1] >= 10


@pytest.mark.parametrize("durum", [429, 500, 503])
def test_robots_okunamiyorsa_erisim_yok(durum: int) -> None:
    s = Sahte()
    s.robots = httpx.Response(durum)
    with s.istemci() as i, pytest.raises(IzinYokError):
        i.iste("/liste")
    assert s.yollar == []


def test_robots_yoksa_erisim_var() -> None:
    s = Sahte()
    s.robots = httpx.Response(404)
    with s.istemci() as i:
        i.iste("/liste")


def test_hata_iletisi_sayfa_icerigi_tasimaz() -> None:
    s = Sahte(lambda _: httpx.Response(403, text="gizli içerik"))
    with s.istemci() as i, pytest.raises(KaynakHatasi) as e:
        i.iste("/liste")
    assert str(e.value) == "HTTP 403"


def test_cok_buyuk_yanit_reddedilir() -> None:
    s = Sahte(lambda _: httpx.Response(200, content=b"a" * (EN_BUYUK_GOVDE + 1)))
    with s.istemci() as i, pytest.raises(KaynakHatasi, match="büyük"):
        i.iste("/liste")


@pytest.mark.parametrize(
    ("metin", "yol", "izin"),
    [
        ("User-agent: *\nDisallow: /a\nAllow: /a/b", "/a/b/c", True),
        ("User-agent: *\nAllow: /\nDisallow: /Belge/*", "/Belge/x", False),
        ("User-agent: *\nDisallow: /*.pdf$", "/x/y.pdf", False),
        ("User-agent: *\nDisallow: /*.pdf$", "/x/y.pdf2", True),
        ("User-agent: *\nDisallow: /ara?", "/ara?q=1", False),
        ("User-agent: *\nDisallow: /ara?", "/arsiv", True),
        ("User-agent: *\nDisallow:", "/a", True),
        ("User-agent: vefaarsivibot\nDisallow: /\n\nUser-agent: *\nAllow: /", "/a", False),
        ("User-agent: *\nDisallow: /a/b\nAllow: /a", "/a/b", False),
        ("User-agent: VefaArsiviBot\nUser-agent: B\nDisallow: /", "/a", False),
        ("User-agent: A\nUser-agent: VefaArsiviBot\nDisallow: /", "/a", False),
        ("User-agent: *\nDisallow: /a # açıklama", "/a", False),
        ("<!DOCTYPE html><html><body>404</body></html>", "/a", True),
        ("\ufeffUser-agent: *\nDisallow: /", "/a", False),
        ("User-agent: *\nDisallow: /şehit", "/%C5%9Fehit", False),
    ],
)
def test_robots_kurallari(metin: str, yol: str, izin: bool) -> None:
    assert Robots(metin).izinli("VefaArsiviBot", "https://ornek.test" + yol) is izin
