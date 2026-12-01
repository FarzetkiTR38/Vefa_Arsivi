"""Millî Savunma Bakanlığı: kullanıcının tarayıcıdan kaydettiği sayfalar (data/gelen/msb/*.html).

Site, AI ajanlarını adıyla yasaklıyor ve basit istemcileri geri çeviriyor. Bu yüzden ağdan alınmaz:
kullanıcı sayfayı kendi tarayıcısında açıp kaydeder, burada LLM'siz ayrıştırılır. Sayfanın yapısı
bilinmediği için kartlar "aynı biçimde tekrar eden ve tarih içeren öge" olarak bulunur. Emin olunmayan
kart atlanmaz, hata sayılır.
"""

import os
import re
from collections import Counter
from pathlib import Path

from selectolax.lexbor import LexborHTMLParser, LexborNode

from vefa_collector.ag import Istemci, Yanit
from vefa_collector.metin import ad_soyad_ayir, tarih_oku, temizle
from vefa_collector.sozlesme import Kayit, ozet

_AY = "Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık"
_TARIH = re.compile(rf"[0-9]{{1,2}}[./][0-9]{{1,2}}[./][0-9]{{4}}|[0-9]{{1,2}} (?:{_AY}) [0-9]{{4}}", re.I)
_BLOK = {"div", "li", "tr", "article", "section", "a", "td"}
_RUTBE = re.compile(
    r"er|onb|çvş|astsb|asb|tğm|yzb|bnb|yb|alb|general"
    r"|onbaşı|çavuş|teğmen|yüzbaşı|binbaşı|yarbay|albay",
    re.I,
)
_AYRAC = b"\n<!-- vefa-dosya -->\n"


class MsbHatasi(Exception):
    """İleti yalnız sayı içerir, sayfa içeriği içermez."""


def _satirlar(d: LexborNode) -> list[str]:
    return [s for s in (temizle(x) for x in d.text(separator="\n").split("\n")) if s]


def _imza(d: LexborNode) -> tuple[str, str]:
    return (d.tag or "", " ".join(sorted((d.attributes.get("class") or "").split())))


def _tarih_sayisi(d: LexborNode) -> int:
    return len(_TARIH.findall(" ".join(_satirlar(d))))


def kartlar(kok: LexborNode) -> list[LexborNode]:
    """İçinde tam bir tarih bulunan, aynı etiket+sınıfla en az iki kez geçen en dış bloklar."""
    adaylar = [d for d in kok.traverse() if d.tag in _BLOK and _tarih_sayisi(d) == 1]
    sayi = Counter(_imza(d) for d in adaylar)
    tekrar = [d for d in adaylar if sayi[_imza(d)] >= 2]
    kimlikler = {d.mem_id for d in tekrar}

    def ustte_var(d: LexborNode) -> bool:
        ust = d.parent
        while ust is not None:
            if ust.mem_id in kimlikler:
                return True
            ust = ust.parent
        return False

    return [d for d in tekrar if not ustte_var(d)]


def _kart_oku(d: LexborNode) -> Kayit | None:
    satirlar = _satirlar(d)
    m = _TARIH.search(" ".join(satirlar))
    tarih = tarih_oku(m[0], "duyuru") if m else None
    # Ad satırı: sonu büyük harfli soyadla biten, rakam içermeyen tek satır.
    adlar = [(s, *ad_soyad_ayir(s)) for s in satirlar if not re.search(r"[0-9]", s)]
    adlar = [(s, ad, soyad) for s, ad, soyad in adlar if soyad and len(s.split()) <= 8]
    if not m or not tarih or len(adlar) != 1:
        return None
    ham, on, soyad = adlar[0]
    sozcukler = on.split(" ")
    # "P. Uzm. Çvş. Örnek" → rütbe + ad: noktalı ya da rütbe olan baştaki sözcükler.
    i = 0
    while i < len(sozcukler) - 1 and ("." in sozcukler[i] or _RUTBE.fullmatch(sozcukler[i])):
        i += 1
    alanlar: dict[str, object] = {
        "ad": " ".join(sozcukler[i:]),
        "soyad": soyad,
        "kurum": "tsk",
        "sehadet_tarihi": tarih,
    }
    alintilar = {"ad": ham, "soyad": ham, "sehadet_tarihi": m[0]}
    if i:
        alanlar["rutbe"], alintilar["rutbe"] = " ".join(sozcukler[:i]), ham
    # Sayfada kalıcı kimlik olduğu bilinmiyor; ad + tarih anahtarı kullanılır.
    return Kayit(ozet([ham, tarih["deger"]])[:24], alanlar, alintilar)


class Msb:
    kod = "msb"
    kok = "https://www.msb.gov.tr/"
    izinli_yollar = ()
    surum = "msb-1"
    zorunlu = frozenset({"ad", "soyad", "kurum", "sehadet_tarihi"})

    def __init__(self, dizin: Path) -> None:
        self._dizin = dizin

    def topla(self, istemci: Istemci) -> list[Yanit]:
        if "CLAUDECODE" in os.environ:
            raise MsbHatasi("MSB içeriği Claude içinden işlenmez; komutu kendi terminalinde çalıştır")
        dosyalar = sorted([*self._dizin.glob("*.html"), *self._dizin.glob("*.htm")])
        if not dosyalar:
            raise MsbHatasi("data/gelen/msb içinde .html dosyası yok")
        govde = _AYRAC.join(d.read_bytes() for d in dosyalar)
        return [Yanit(f"{self.kok}SehitVefat/Sehitlerimiz", 200, "text/html", govde)]

    def ayristir(self, yanit: Yanit) -> list[Kayit]:
        kayitlar: list[Kayit | None] = []
        for parca in yanit.govde.split(_AYRAC):
            govde = LexborHTMLParser(parca.decode("utf-8", "replace")).body
            bulunan = kartlar(govde) if govde else []
            if not bulunan:
                raise MsbHatasi("kart=0 olan dosya var")
            kayitlar += [_kart_oku(k) for k in bulunan]
        if None in kayitlar:
            raise MsbHatasi(f"kart={len(kayitlar)} okunamayan={kayitlar.count(None)}")
        # Aynı kişi birden çok kayıtlı sayfada geçebilir.
        return list({k.anahtar: k for k in kayitlar if k}.values())
