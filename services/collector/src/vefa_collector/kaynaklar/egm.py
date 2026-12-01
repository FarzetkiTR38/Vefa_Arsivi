"""Emniyet Genel Müdürlüğü listeleri. Fotoğraf yolu (/kurumlar) robots.txt ile kapalı, alınmaz.

Ana liste ve Özel Harekât aynı altyapıyı kullanır: ilk sayfa + "daha fazla yükle".
Ana listede kişi sayfasındaki taziye metni gerçek tarihi yazabilir; Özel Harekât'ta yazmaz ve listedeki tarih
siteye yükleme günüdür (2021'de tek günde 62 kişi), bu yüzden hiç kullanılmaz.
"""

import json
import re
from pathlib import Path

from selectolax.lexbor import LexborHTMLParser

from vefa_collector.ag import Istemci, KaynakHatasi, Yanit
from vefa_collector.kaynaklar.sgk import kart_listesi
from vefa_collector.metin import ad_soyad_ayir, kucuk_harf, tarih_oku, temizle, unvan_ayir
from vefa_collector.sozlesme import Kayit

_DAHA = "/ISAYWebPart/ContentList/DahaFazlaYukle"
EN_COK_SAYFA = 1000
# Listede kişi olmayan gezinme öğeleri.
_KISI_DEGIL = {"default", "giris"}
_GUN = r"([0-9]{1,2}[./][0-9]{1,2}[./][0-9]{4})"
_SEHADET = re.compile(_GUN + r"\s*(?:tarihinde|günü|tarihi itibari ?yle)\s*,?\s*(?:şehit|şehadet)")
_YARALI = re.compile(r"yaralan|yaralı|kaldırıl|tedavi|kurtarılama|müdahale|yoğun bakım")


def metin_tarihi(metin: str) -> tuple[dict[str, str], str] | None:
    """Taziye metnindeki tarih: (tarih, alıntı). Türü metinden kesin anlaşılmıyorsa None."""
    s = kucuk_harf(temizle(metin))
    if "şehit" not in s and "şehadet" not in s:
        return None
    if m := _SEHADET.search(s):
        tarih = tarih_oku(m[1], "sehadet")
        return (tarih, m[0]) if tarih else None
    gunler = set(re.findall(_GUN, s))
    if len(gunler) != 1:
        return None
    gun = gunler.pop()
    # Yaralanıp sonra şehit olduysa tek tarih olayın tarihidir, şehadetin değil.
    tarih = tarih_oku(gun, "olay" if _YARALI.search(s) else "sehadet")
    return (tarih, gun) if tarih else None


def _degisken(html: str, ad: str) -> str:
    m = re.search(rf"var {ad} = '([^']+)'", html)
    if not m:
        raise KaynakHatasi(f"sayfada {ad} yok")
    return m[1]


def _kartlar(govde: bytes) -> list[dict[str, str]]:
    kartlar: list[dict[str, str]] = []
    for kart in LexborHTMLParser(govde.decode("utf-8")).css("a.news-card-horizontal"):
        baslik, tarih = kart.css_first(".card-title"), kart.css_first(".cardDate")
        slug = (kart.attributes.get("href") or "").rstrip("/").rsplit("/", 1)[-1]
        kartlar.append(
            {
                "slug": slug,
                "baslik": temizle(baslik.text()) if baslik else "",
                "tarih": temizle(tarih.text()) if tarih else "",
            }
        )
    return kartlar


class EgmListe:
    kok = "https://www.egm.gov.tr/"
    surum = "egm-2"
    zorunlu = frozenset({"ad", "kurum"})

    def __init__(self, kod: str, yol: str, detay: Path | None = None) -> None:
        self.kod = kod
        self._yol = yol
        # Kişi sayfaları bir kez alınıp burada saklanır; her koşuda yeniden istenmez.
        self._detay = detay
        self.izinli_yollar = (re.escape(yol), _DAHA, *((r"/[a-z0-9-]+",) if detay else ()))

    def topla(self, istemci: Istemci) -> list[Yanit]:
        ilk = istemci.iste(self._yol)
        html = ilk.govde.decode("utf-8")
        govde = {a: _degisken(html, a) for a in ("ContentTypeId", "OrderByAsc", "ContentCount")}
        sayfalar, gorulen = [_kartlar(ilk.govde)], {k["slug"] for k in _kartlar(ilk.govde)}
        for sayfa in range(2, EN_COK_SAYFA):
            y = istemci.iste(_DAHA, yontem="POST", govde={"page": sayfa, **govde})
            kartlar = _kartlar(y.govde)
            yeni = {k["slug"] for k in kartlar}
            if not yeni:
                if y.govde.strip():
                    raise KaynakHatasi("liste sonu beklenen biçimde değil")
                break
            if yeni & gorulen:
                # Aynı kayıtlar yeniden geldi: sayfalama bozuk ya da tarama sırasında kayıt eklendi.
                raise KaynakHatasi("sayfalar çakışıyor")
            gorulen |= yeni
            sayfalar.append(kartlar)
        else:
            raise KaynakHatasi("liste sonu bulunamadı")
        kisiler = [k for s in sayfalar for k in s if k["slug"] not in _KISI_DEGIL]
        for k in kisiler:
            if metin := self._detay_metni(istemci, k["slug"]):
                k["metin"] = metin
        return [Yanit(ilk.url, 200, "application/json", json.dumps(kisiler, ensure_ascii=False).encode())]

    def _detay_metni(self, istemci: Istemci, slug: str) -> str:
        if self._detay is None or not re.fullmatch(r"[a-z0-9-]{3,120}", slug):
            return ""
        yol = self._detay / f"{slug}.txt"
        if yol.exists():
            return yol.read_text("utf-8")
        try:
            y = istemci.iste(f"/{slug}")
        except KaynakHatasi:
            return (
                ""  # Kişi sayfası yok ya da geçici hata: liste bilgisi yeter, sonraki koşuda yeniden denenir.
            )
        dugum = LexborHTMLParser(y.govde.decode("utf-8", "replace")).css_first(".condolence-message-detail")
        metin = temizle(dugum.text(separator=" ")) if dugum else ""
        self._detay.mkdir(parents=True, exist_ok=True)
        yol.write_text(metin, "utf-8")
        return metin

    def ayristir(self, yanit: Yanit) -> list[Kayit]:
        kayitlar: list[Kayit] = []
        for k in json.loads(yanit.govde):
            ham = k["baslik"]
            unvan, ad_soyad = unvan_ayir(ham)
            ad, soyad = ad_soyad_ayir(ad_soyad)
            alanlar: dict[str, object] = {"ad": ad, "kurum": "egm"}
            alintilar = {"ad": ham}
            if soyad:
                alanlar["soyad"], alintilar["soyad"] = soyad, ham
            if unvan:
                alanlar["rutbe"], alintilar["rutbe"] = unvan, ham
            metin = k.get("metin", "")
            if metin:
                alanlar["olay"] = metin
            if bulunan := metin_tarihi(metin):
                alanlar["sehadet_tarihi"], alintilar["sehadet_tarihi"] = bulunan
            elif self._detay and (tarih := tarih_oku(k["tarih"], "duyuru")):
                alanlar["sehadet_tarihi"], alintilar["sehadet_tarihi"] = tarih, k["tarih"]
            kayitlar.append(Kayit(k["slug"], alanlar, alintilar))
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
