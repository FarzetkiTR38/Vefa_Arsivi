"""Emniyet Genel Müdürlüğü listeleri. Fotoğraf yolu (/kurumlar) robots.txt ile kapalı, alınmaz.

Ana liste ve Özel Harekât aynı altyapıyı kullanır: ilk sayfa + "daha fazla yükle".
"""

import re

from selectolax.lexbor import LexborHTMLParser

from vefa_collector.ag import Istemci, KaynakHatasi, Yanit
from vefa_collector.kaynaklar.sgk import kart_listesi
from vefa_collector.metin import ad_soyad_ayir, tarih_oku, temizle, unvan_ayir
from vefa_collector.sozlesme import Kayit

_DAHA = "/ISAYWebPart/ContentList/DahaFazlaYukle"
EN_COK_SAYFA = 1000


def _degisken(html: str, ad: str) -> str:
    m = re.search(rf"var {ad} = '([^']+)'", html)
    if not m:
        raise KaynakHatasi(f"sayfada {ad} yok")
    return m[1]


def _sluglar(govde: bytes) -> list[str]:
    baglar = LexborHTMLParser(govde.decode("utf-8")).css("a.news-card-horizontal")
    return [(b.attributes.get("href") or "").rstrip("/").rsplit("/", 1)[-1] for b in baglar]


class EgmListe:
    kok = "https://www.egm.gov.tr/"
    surum = "egm-1"
    zorunlu = frozenset({"ad", "kurum", "sehadet_tarihi"})

    def __init__(self, kod: str, yol: str) -> None:
        self.kod = kod
        self._yol = yol
        self.izinli_yollar = (re.escape(yol), _DAHA)

    def topla(self, istemci: Istemci) -> list[Yanit]:
        ilk = istemci.iste(self._yol)
        html = ilk.govde.decode("utf-8")
        govde = {a: _degisken(html, a) for a in ("ContentTypeId", "OrderByAsc", "ContentCount")}
        sayfalar, gorulen = [ilk], set(_sluglar(ilk.govde))
        for sayfa in range(2, EN_COK_SAYFA):
            y = istemci.iste(_DAHA, yontem="POST", govde={"page": sayfa, **govde})
            yeni = set(_sluglar(y.govde))
            if not yeni:
                if y.govde.strip():
                    raise KaynakHatasi("liste sonu beklenen biçimde değil")
                return sayfalar
            if yeni & gorulen:
                # Aynı kayıtlar yeniden geldi: sayfalama bozuk ya da tarama sırasında kayıt eklendi.
                raise KaynakHatasi("sayfalar çakışıyor")
            gorulen |= yeni
            sayfalar.append(Yanit(f"{ilk.url}#sayfa={sayfa}", y.durum, y.icerik_turu, y.govde))
        raise KaynakHatasi("liste sonu bulunamadı")

    def ayristir(self, yanit: Yanit) -> list[Kayit]:
        kayitlar: list[Kayit] = []
        for kart in LexborHTMLParser(yanit.govde.decode("utf-8")).css("a.news-card-horizontal"):
            baslik, tarih_dugum = kart.css_first(".card-title"), kart.css_first(".cardDate")
            ham = temizle(baslik.text()) if baslik else ""
            unvan, ad_soyad = unvan_ayir(ham)
            ad, soyad = ad_soyad_ayir(ad_soyad)
            alanlar: dict[str, object] = {"ad": ad, "kurum": "egm"}
            alintilar = {"ad": ham}
            if soyad:
                alanlar["soyad"], alintilar["soyad"] = soyad, ham
            if unvan:
                alanlar["rutbe"], alintilar["rutbe"] = unvan, ham
            # Listedeki tarih duyuru tarihi olabilir; şehadet tarihi saymak insan kararıdır.
            ham_tarih = temizle(tarih_dugum.text()) if tarih_dugum else ""
            if tarih := tarih_oku(ham_tarih, "duyuru"):
                alanlar["sehadet_tarihi"], alintilar["sehadet_tarihi"] = tarih, ham_tarih
            slug = (kart.attributes.get("href") or "").rstrip("/").rsplit("/", 1)[-1]
            kayitlar.append(Kayit(slug, alanlar, alintilar))
        return kayitlar


class EgmHavacilik:
    kod = "egm_hvc"
    kok = "https://www.egm.gov.tr/"
    izinli_yollar = ("/havacilik/sehitlerimiz",)
    surum = "egm-hvc-1"
    zorunlu = frozenset({"ad", "kurum"})

    def topla(self, istemci: Istemci) -> list[Yanit]:
        return [istemci.iste("/havacilik/sehitlerimiz")]

    def ayristir(self, yanit: Yanit) -> list[Kayit]:
        return kart_listesi(yanit, "egm")
