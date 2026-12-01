"""EGM listeleri. Tüm kişiler uydurmadır."""

import json
from collections.abc import Callable
from pathlib import Path

import httpx
import pytest

from vefa_collector.ag import Istemci, KaynakHatasi, Yanit
from vefa_collector.kaynaklar.egm import EgmHavacilik, EgmListe, metin_tarihi

DEGISKEN = "<script>var ContentTypeId = 'abc=='; var OrderByAsc = 'true'; var ContentCount = '2';</script>"
METIN = "Uydurma kadrosunda görevli Polis Memuru Örnek KİŞİ, 01.02.2016 tarihinde şehit olmuştur."


def kart(slug: str, baslik: str = "Şehit Polis Memuru Örnek KİŞİ", tarih: str = "08.10.2026") -> str:
    return (
        f'<a class="card news-card-horizontal" href="//www.egm.gov.tr/{slug}">'
        f'<span class="cardDate">{tarih}</span><h5 class="card-title">{baslik}</h5></a>'
    )


def topla(
    sayfa: Callable[[int], str], ilk: str | None = None, detay: Path | None = None
) -> tuple[list[Yanit], list[str]]:
    a = EgmListe("egm", "/sehitlerimiz", detay)
    istekler: list[str] = []

    def isle(r: httpx.Request) -> httpx.Response:
        if r.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nDisallow: /kurumlar")
        istekler.append(f"{r.method} {r.url.path}")
        if r.url.path == "/sehitlerimiz":
            return httpx.Response(200, text=ilk if ilk is not None else kart("aaa") + kart("bbb") + DEGISKEN)
        if r.method == "GET":
            if r.url.path == "/bbb":
                return httpx.Response(404)
            return httpx.Response(200, text=f'<div class="condolence-message-detail"><p>{METIN}</p></div>')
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
    (yanit,), istekler = topla(lambda n: {2: kart("ccc") + kart("ddd"), 3: kart("eee")}.get(n, "  "))
    assert len(istekler) == 4
    a = EgmListe("egm", "/sehitlerimiz")
    assert [k.anahtar for k in a.ayristir(yanit)] == ["aaa", "bbb", "ccc", "ddd", "eee"]


def test_kisi_olmayan_ogeler_alinmaz() -> None:
    (yanit,), _ = topla(lambda _: "", ilk=kart("default", "Giriş") + kart("aaa") + DEGISKEN)
    assert [k.anahtar for k in EgmListe("egm", "/sehitlerimiz").ayristir(yanit)] == ["aaa"]


def test_detay_bir_kez_istenir_sonra_saklanandan_okunur(tmp_path: Path) -> None:
    (y1,), ilk = topla(lambda _: "", detay=tmp_path)
    assert ilk.count("GET /aaa") == ilk.count("GET /bbb") == 1
    (y2,), ikinci = topla(lambda _: "", detay=tmp_path)
    assert "GET /aaa" not in ikinci
    assert "GET /bbb" in ikinci, "alınamayan sayfa sonraki koşuda yeniden denenir"
    assert y1.govde == y2.govde
    a, b = EgmListe("egm", "/sehitlerimiz", tmp_path).ayristir(y1)
    assert a.alanlar["sehadet_tarihi"] == {"deger": "2016-02-01", "hassasiyet": "gun", "tur": "sehadet"}
    assert a.alanlar["olay"] == METIN
    assert b.alanlar["sehadet_tarihi"] == {"deger": "2026-10-08", "hassasiyet": "gun", "tur": "duyuru"}


def test_detaysiz_listede_yukleme_gunu_tarih_sayilmaz() -> None:
    (yanit,), istekler = topla(lambda _: "")
    assert not any(i in istekler for i in ("GET /aaa", "GET /bbb"))
    for k in EgmListe("egm_poh", "/ozelharekat/sehitlerimiz").ayristir(yanit):
        assert "sehadet_tarihi" not in k.alanlar


@pytest.mark.parametrize("slug", ["../gizli", "A", "x?y=1", "kurumlar/a", ""])
def test_beklenmeyen_slug_icin_istek_atilmaz(tmp_path: Path, slug: str) -> None:
    a = EgmListe("egm", "/sehitlerimiz", tmp_path)
    tasiyici = httpx.MockTransport(lambda _: pytest.fail("istek atıldı"))
    with Istemci(a.kok, a.izinli_yollar, tasiyici=tasiyici) as i:
        assert a._detay_metni(i, slug) == ""


@pytest.mark.parametrize(
    ("metin", "deger", "tur"),
    [
        (METIN, "2016-02-01", "sehadet"),
        (
            "Örnek KİŞİ, 20.10.2023 tarihinde kamyonun çarpması sonucu yaralanmış, kaldırıldığı hastanede "
            "kurtarılamayarak 12.11.2023 tarihinde şehit olmuştur.",
            "2023-11-12",
            "sehadet",
        ),
        ("15.07.2020 günü görevli iken uçağın düşmesi sonucu şehit olmuştur.", "2020-07-15", "sehadet"),
        ("16.06.2021 tarihinde çıkan çatışma sonucu ŞEHİT olmuştur.", "2021-06-16", "sehadet"),
        ("01.02.2016 tarihinde yaralanmış, kaldırıldığı hastanede şehit olmuştur.", "2016-02-01", "olay"),
        ("01.02.2016 tarihinde yaralanan memurumuz 5.2.2016 günü hastanede şehit olmuştur.", None, None),
        ("31.02.2016 tarihinde şehit olmuştur.", None, None),
        ("01.02.2016 tarihinde törenle uğurlandı.", None, None),
        ("Örnek KİŞİ şehit olmuştur.", None, None),
        ("", None, None),
    ],
)
def test_metin_tarihi(metin: str, deger: str | None, tur: str | None) -> None:
    s = metin_tarihi(metin)
    assert (s[0]["deger"], s[0]["tur"]) == (deger, tur) if s else deger is None


@pytest.mark.parametrize(
    ("sayfa", "hata"),
    [
        (lambda n: kart("aaa"), "çakışıyor"),
        (lambda n: kart("sabit"), "çakışıyor"),
        (lambda n: "<html>bakım</html>", "beklenen biçimde"),
    ],
)
def test_bozuk_sayfalama_reddedilir(sayfa: Callable[[int], str], hata: str) -> None:
    with pytest.raises(KaynakHatasi, match=hata):
        topla(sayfa)


def test_yapi_degisirse_reddedilir() -> None:
    with pytest.raises(KaynakHatasi, match="ContentTypeId"):
        topla(lambda _: "", ilk=kart("aaa"))


@pytest.mark.parametrize(
    ("baslik", "beklenen"),
    [
        (
            "Şehit Polis Memuru Örnek İkinci KİŞİ",
            {"ad": "Örnek İkinci", "soyad": "KİŞİ", "rutbe": "Polis Memuru"},
        ),
        ("Şehit Örnek KİŞİ", {"ad": "Örnek", "soyad": "KİŞİ"}),
        ("ŞEHİT KOMİSER ÖRNEK KİŞİ", {"ad": "ÖRNEK KİŞİ", "rutbe": "KOMİSER"}),
        (
            "Şehidimiz 4.Sınıf Emniyet Müdürü Örnek Kişi",
            {"ad": "Örnek Kişi", "rutbe": "4.Sınıf Emniyet Müdürü"},
        ),
        (
            "Şehit Pilot Emniyet Amiri Örnek KİŞİ",
            {"ad": "Örnek", "soyad": "KİŞİ", "rutbe": "Pilot Emniyet Amiri"},
        ),
    ],
)
def test_baslik_cozumu(baslik: str, beklenen: dict[str, str]) -> None:
    govde = json.dumps([{"slug": "x", "baslik": baslik, "tarih": "bilinmiyor"}]).encode()
    (k,) = EgmListe("egm", "/sehitlerimiz").ayristir(Yanit("u", 200, "application/json", govde))
    assert k.alanlar == {"kurum": "egm", **beklenen}
    assert k.alintilar["ad"] == baslik


def test_havacilik_baglantisiz_kart() -> None:
    govde = '<span class="manager-name">Örnek KİŞİ</span><p>03.02.2024</p>'
    html = f'<div class="manager-vertical-card">{govde}</div>'
    (k,) = EgmHavacilik().ayristir(Yanit("u", 200, "text/html", html.encode()))
    assert (k.anahtar, k.alanlar["kurum"]) == ("Örnek KİŞİ", "egm")
