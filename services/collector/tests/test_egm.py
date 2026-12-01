"""EGM listeleri. Tüm kişiler uydurmadır."""

import json
from collections.abc import Callable

import httpx
import pytest

from vefa_collector.ag import Istemci, KaynakHatasi, Yanit
from vefa_collector.kaynaklar.egm import EgmHavacilik, EgmListe

DEGISKEN = "<script>var ContentTypeId = 'abc=='; var OrderByAsc = 'true'; var ContentCount = '2';</script>"


def kart(slug: str, baslik: str = "Şehit Polis Memuru Örnek KİŞİ", tarih: str = "08.10.2026") -> str:
    return (
        f'<a class="card news-card-horizontal" href="//www.egm.gov.tr/{slug}">'
        f'<span class="cardDate">{tarih}</span><h5 class="card-title">{baslik}</h5></a>'
    )


def topla(sayfa: Callable[[int], str], ilk: str | None = None) -> tuple[list[Yanit], list[str]]:
    a = EgmListe("egm", "/sehitlerimiz")
    istekler: list[str] = []

    def isle(r: httpx.Request) -> httpx.Response:
        if r.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nDisallow: /kurumlar")
        istekler.append(f"{r.method} {r.url.path}")
        if r.method == "GET":
            return httpx.Response(200, text=ilk if ilk is not None else kart("a") + kart("b") + DEGISKEN)
        govde = json.loads(r.content)
        assert (govde["ContentTypeId"], govde["ContentCount"]) == ("abc==", "2")
        return httpx.Response(200, text=sayfa(govde["page"]))

    with Istemci(
        a.kok,
        a.izinli_yollar,
        tasiyici=httpx.MockTransport(isle),
        uyu=lambda _: None,
        saat=lambda: 0.0,
        claude_icinde=False,
    ) as i:
        return a.topla(i), istekler


def test_liste_sonuna_kadar_toplanir() -> None:
    yanitlar, istekler = topla(lambda n: {2: kart("c") + kart("d"), 3: kart("e")}.get(n, "  "))
    assert len(yanitlar) == 3
    assert len(istekler) == 4
    a = EgmListe("egm", "/sehitlerimiz")
    assert [k.anahtar for y in yanitlar for k in a.ayristir(y)] == list("abcde")
    assert len({y.url for y in yanitlar}) == 3


@pytest.mark.parametrize(
    ("sayfa", "hata"),
    [
        (lambda n: kart("a"), "çakışıyor"),
        (lambda n: kart("sabit"), "çakışıyor"),
        (lambda n: "<html>bakım</html>", "beklenen biçimde"),
    ],
)
def test_bozuk_sayfalama_reddedilir(sayfa: Callable[[int], str], hata: str) -> None:
    with pytest.raises(KaynakHatasi, match=hata):
        topla(sayfa)


def test_yapi_degisirse_reddedilir() -> None:
    with pytest.raises(KaynakHatasi, match="ContentTypeId"):
        topla(lambda _: "", ilk=kart("a"))


@pytest.mark.parametrize(
    ("baslik", "beklenen"),
    [
        (
            "Şehit Polis Memuru Örnek İkinci KİŞİ",
            {"ad": "Örnek İkinci", "soyad": "KİŞİ", "rutbe": "Polis Memuru"},
        ),
        ("Şehit Örnek KİŞİ", {"ad": "Örnek", "soyad": "KİŞİ"}),
        ("ŞEHİT KOMİSER ÖRNEK KİŞİ", {"ad": "ÖRNEK KİŞİ", "rutbe": "KOMİSER"}),
    ],
)
def test_baslik_cozumu(baslik: str, beklenen: dict[str, str]) -> None:
    html = kart("x", baslik, "bilinmiyor")
    (k,) = EgmListe("egm", "/sehitlerimiz").ayristir(Yanit("u", 200, "text/html", html.encode()))
    assert k.alanlar == {"kurum": "egm", **beklenen}, "okunamayan tarih uydurulmaz"
    assert k.alintilar["ad"] == baslik


def test_tarih_duyuru_olarak_isaretlenir() -> None:
    (k,) = EgmListe("egm", "/sehitlerimiz").ayristir(Yanit("u", 200, "text/html", kart("x").encode()))
    assert k.alanlar["sehadet_tarihi"] == {"deger": "2026-10-08", "hassasiyet": "gun", "tur": "duyuru"}


def test_havacilik_baglantisiz_kart() -> None:
    govde = '<span class="manager-name">Örnek KİŞİ</span><p>03.02.2024</p>'
    html = f'<div class="manager-vertical-card">{govde}</div>'
    (k,) = EgmHavacilik().ayristir(Yanit("u", 200, "text/html", html.encode()))
    assert (k.anahtar, k.alanlar["kurum"]) == ("Örnek KİŞİ", "egm")
