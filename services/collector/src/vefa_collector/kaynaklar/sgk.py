"""Sahil Güvenlik Komutanlığı. Tek sayfa; fotoğraf ve PDF yolu (/kurumlar) robots.txt ile kapalı, alınmaz."""

from pathlib import PurePosixPath
from urllib.parse import unquote

from selectolax.lexbor import LexborHTMLParser

from vefa_collector.ag import Istemci, Yanit
from vefa_collector.metin import ad_soyad_ayir, tarih_oku, temizle
from vefa_collector.sozlesme import Kayit


def kart_listesi(yanit: Yanit, kurum: str) -> list[Kayit]:
    """İçişleri sitelerinin ad + tarih kartları."""
    kayitlar: list[Kayit] = []
    for kart in LexborHTMLParser(yanit.govde.decode("utf-8")).css(".manager-vertical-card"):
        ad_dugum, tarih_dugum = kart.css_first(".manager-name"), kart.css_first("p")
        bag = kart.css_first("a")
        if ad_dugum is None or tarih_dugum is None:
            continue
        ham_ad, ham_tarih = temizle(ad_dugum.text()), temizle(tarih_dugum.text())
        ad, soyad = ad_soyad_ayir(ham_ad)
        alanlar: dict[str, object] = {"ad": ad, "kurum": kurum}
        alintilar = {"ad": ham_ad}
        if soyad:
            alanlar["soyad"], alintilar["soyad"] = soyad, ham_ad
        # Kaynakta tarihin ne tarihi olduğu yazmıyor; şehadet tarihi saymak panelde insan kararıdır.
        if tarih := tarih_oku(ham_tarih, "duyuru"):
            alanlar["sehadet_tarihi"], alintilar["sehadet_tarihi"] = tarih, ham_tarih
        href = unquote((bag.attributes.get("href") if bag else None) or "")
        kayitlar.append(Kayit(PurePosixPath(href).stem or ham_ad, alanlar, alintilar))
    return kayitlar


class Sgk:
    kod = "sgk"
    kok = "https://www.sg.gov.tr/"
    izinli_yollar = ("/sehitlerimiz",)
    surum = "sgk-1"
    zorunlu = frozenset({"ad", "kurum", "sehadet_tarihi"})

    def topla(self, istemci: Istemci) -> list[Yanit]:
        return [istemci.iste("/sehitlerimiz")]

    def ayristir(self, yanit: Yanit) -> list[Kayit]:
        return kart_listesi(yanit, self.kod)
