"""Adaptörler. Tüm kişiler uydurmadır; kaynak sayfaların yalnız yapısı taklit edilir."""

import base64
import json

import httpx
import pytest

from vefa_collector.ag import Istemci, IzinYokError, KaynakHatasi, Yanit
from vefa_collector.kaynaklar.jgk import Jgk
from vefa_collector.kaynaklar.sgk import Sgk

JPEG = b"\xff\xd8\xff\xe0uydurma"


def sgk_kart(ad: str, tarih: str, pdf: str) -> str:
    return (
        f'<div class="manager-vertical-card"><div><a href="/kurumlar/x/pdf/{pdf}.pdf">'
        f'<img src="/kurumlar/x/{pdf}.jpg"></a></div><div><span class="manager-name">{ad}</span>'
        f"<p>{tarih}</p></div></div>"
    )


def sgk(*kartlar: str) -> Yanit:
    return Yanit("https://www.sg.gov.tr/sehitlerimiz", 200, "text/html", "".join(kartlar).encode())


def test_sgk_ayristirir() -> None:
    k1, k2 = Sgk().ayristir(
        sgk(
            sgk_kart("Örnek İkinci KİŞİ", "4 Aralık 2013", "OrnekKisi"),
            sgk_kart("Deneme KİŞİ", "bilinmiyor", "Deneme%20Kisi"),
        )
    )
    assert k1.anahtar == "OrnekKisi"
    assert k1.alanlar == {
        "ad": "Örnek İkinci",
        "soyad": "KİŞİ",
        "kurum": "sgk",
        "sehadet_tarihi": {"deger": "2013-12-04", "hassasiyet": "gun", "tur": "duyuru"},
    }
    assert k1.alintilar["sehadet_tarihi"] == "4 Aralık 2013"
    assert k1.foto is None
    assert k2.anahtar == "Deneme Kisi"
    assert "sehadet_tarihi" not in k2.alanlar, "okunamayan tarih uydurulmaz"


def jgk_sunucu(istekler: list[str], detay: dict[str, object], kimlik: str = "101") -> httpx.MockTransport:
    # Kaynak, base64'teki + işaretini HTML varlığı olarak yazıyor.
    b64 = base64.b64encode(JPEG).decode().replace("+", "&#x2B;")
    liste = (
        '<table id="tblSehitListesi"><thead><tr><th>FOTO</th></tr></thead><tbody><tr>'
        f'<td><img src="data:image/jpg;base64,{b64}"></td><td><span>6391</span> 23.06.2026 </td>'
        f'<td><a data-target="{kimlik}" id="DetayGoster"></a></td></tr></tbody></table>'
    )

    def isle(r: httpx.Request) -> httpx.Response:
        istekler.append(f"{r.method} {r.url.raw_path.decode()}")
        if r.url.path == "/robots.txt":
            return httpx.Response(404)
        return httpx.Response(200, text=liste) if r.method == "GET" else httpx.Response(200, json=detay)

    return httpx.MockTransport(isle)


DETAY: dict[str, object] = {
    "sgkod": 101,
    "adi": "Örnek KİŞİ ",
    "soyadi": "KİŞİ",
    "rutbe": "J. Uzm.Çvş.",
    "olybrladi": "Uydurma Birlik",
    "olmtrhstr": "23.06.2026",
    "olyyeradi": "Uydurma Yer",
    "ackozt": "Uydurma açıklama",
    "sinif": "",
    "tckimlik": "GIZLI-TC",
    "babaadi": "GIZLI-BABA",
    "resimStr": "data:image/jpg;base64,GIZLI",
}


def jgk_topla(
    detay: dict[str, object], istekler: list[str] | None = None, kimlik: str = "101"
) -> list[Yanit]:
    a = Jgk()
    tasiyici = jgk_sunucu(istekler if istekler is not None else [], detay, kimlik)
    with Istemci(a.kok, a.izinli_yollar, tasiyici=tasiyici, uyu=lambda _: None, saat=lambda: 0.0) as i:
        return a.topla(i)


def test_jgk_toplar_ve_ayristirir() -> None:
    istekler: list[str] = []
    (yanit,) = jgk_topla(DETAY, istekler)
    assert istekler == [
        "GET /robots.txt",
        "GET /sehit/sehitsorgu",
        "POST /sehit/sehitsorgu/Home/Sorgu?SGKOD=101",
    ]
    (k,) = Jgk().ayristir(yanit)
    assert k.anahtar == "101"
    assert k.alanlar == {
        "ad": "Örnek",
        "soyad": "KİŞİ",
        "rutbe": "J. Uzm.Çvş.",
        "kurum": "jgk",
        "birlik": "Uydurma Birlik",
        "sehadet_yeri": "Uydurma Yer",
        "olay": "Uydurma açıklama",
        "sehadet_tarihi": {"deger": "2026-06-23", "hassasiyet": "gun", "tur": "sehadet"},
    }
    assert k.foto is not None
    assert (k.foto.govde, k.foto.tur) == (JPEG, "image/jpeg")


@pytest.mark.parametrize(
    ("adi", "soyadi", "ad"),
    [
        ("Örnek KİŞİ", "KİŞİ", "Örnek"),
        ("Örnek", "KİŞİ", "Örnek"),
        ("Ali Örnek İKİ SOYAD", "İKİ SOYAD", "Ali Örnek"),
        ("KİŞİ KİŞİ", "KİŞİ", "KİŞİ"),
        ("ÖnKİŞİ", "KİŞİ", "ÖnKİŞİ"),
    ],
)
def test_jgk_ad_alanindaki_soyad_iki_kez_yazilmaz(adi: str, soyadi: str, ad: str) -> None:
    govde = json.dumps([DETAY | {"adi": adi, "soyadi": soyadi, "resim": None}]).encode()
    (k,) = Jgk().ayristir(Yanit("x", 200, "application/json", govde))
    assert (k.alanlar["ad"], k.alanlar["soyad"]) == (ad, soyadi)
    assert k.alintilar["ad"] == adi


def test_jgk_ekranda_gosterilmeyen_alanlari_hic_saklamaz() -> None:
    (yanit,) = jgk_topla(DETAY)
    assert b"GIZLI" not in yanit.govde
    assert set(json.loads(yanit.govde)[0]) <= {
        *(
            "sgkod",
            "adi",
            "soyadi",
            "rutbe",
            "olybrladi",
            "olmtrhstr",
            "olyyeradi",
            "ackozt",
            "sinif",
            "resim",
        )
    }


def test_jgk_yanlis_kisinin_detayini_reddeder() -> None:
    with pytest.raises(KaynakHatasi, match="başka kişiye"):
        jgk_topla(DETAY | {"sgkod": 999})


@pytest.mark.parametrize("kimlik", ["", "1&x=2", "../1", "12345678901"])
def test_jgk_beklenmeyen_kimlikle_istek_atmaz(kimlik: str) -> None:
    istekler: list[str] = []
    with pytest.raises(KaynakHatasi, match="kimliksiz"):
        jgk_topla(DETAY, istekler, kimlik)
    assert not any(i.startswith("POST") for i in istekler)


@pytest.mark.parametrize(
    "resim",
    [
        None,
        "",
        "data:image/jpg;base64,***",
        "data:image/svg+xml;base64,PHN2Zz4=",
        "data:image/jpg;base64,PHN2Zz4=",
    ],
)
def test_jgk_resim_olmayani_foto_saymaz(resim: str | None) -> None:
    govde = json.dumps([DETAY | {"resim": resim}]).encode()
    (k,) = Jgk().ayristir(Yanit("x", 200, "application/json", govde))
    assert k.foto is None


@pytest.mark.parametrize("yol", ["/kurumlar/sg.gov.tr/a.jpg", "/kurumlar/sg.gov.tr/pdf/a.pdf", "/"])
def test_sgk_fotograf_ve_pdf_yoluna_gidemez(yol: str) -> None:
    a = Sgk()
    tasiyici = httpx.MockTransport(lambda _: httpx.Response(200, text="User-agent: *\nAllow: /"))
    with Istemci(a.kok, a.izinli_yollar, tasiyici=tasiyici) as i, pytest.raises(IzinYokError):
        i.iste(yol)
