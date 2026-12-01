"""packages/core metin ve tarih kurallarının Python karşılığı.

İkisinin ayrışmaması için packages/core/src/vektorler.json iki tarafta da test edilir.
"""

import re
import unicodedata
from datetime import date

_AYLAR = ("ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim")
_AY_NO = {ad: i for i, ad in enumerate((*_AYLAR, "kasım", "aralık"), 1)}
_GORUNMEZ = re.compile("[\u200b-\u200f\u2060\ufeff\u00ad]")
_UNVAN = re.compile(
    r"(?:şehidimiz|şehit|sehit|[1-4]\. ?sınıf emniyet(?: müdürü)?|kıdemli başpolis memuru"
    r"|başpolis memuru|polis memuru|polis memur|polis|pilot|komiser yardımcısı|başkomiser"
    r"|komiser|emniyet müdürü|emniyet amiri|çarşı ve mahalle bekçisi|bekçi|güvenlik korucusu"
    r"|köy korucusu|teknisyen|teknisyen yardımcısı|sivil memur|memur|işçi|aşçı|hizmetli)(?=\s)"
)

Tarih = dict[str, str]


def temizle(s: str) -> str:
    s = _GORUNMEZ.sub("", unicodedata.normalize("NFC", s))
    return re.sub(r"\s+", " ", s).strip()


def kucuk_harf(s: str) -> str:
    s = unicodedata.normalize("NFC", s).replace("İ", "i").replace("I", "ı").lower()
    return unicodedata.normalize("NFC", s)


def tarih_oku(ham: str, tur: str) -> Tarih | None:
    """Anlaşılmayan ya da geçersiz tarih None döner; tahmin yapılmaz."""
    s = kucuk_harf(temizle(ham))
    y: str
    a: str | None
    g: str | None
    if m := re.fullmatch(r"([0-9]{4})(?:-([0-9]{2})(?:-([0-9]{2}))?)?", s):
        y, a, g = m[1], m[2], m[3]
    elif m := re.fullmatch(r"([0-9]{1,2})[./-]([0-9]{1,2})[./-]([0-9]{4})", s):
        g, a, y = m[1], m[2], m[3]
    elif m := re.fullmatch(r"(?:([0-9]{1,2}) )?([^\W\d_]+) ([0-9]{4})", s):
        if m[2] not in _AY_NO:
            return None
        g, a, y = m[1], str(_AY_NO[m[2]]), m[3]
    else:
        return None
    if not 1900 <= int(y) <= 2100:
        return None
    if a is None:
        return {"deger": y, "hassasiyet": "yil", "tur": tur}
    try:
        gun = date(int(y), int(a), int(g) if g is not None else 1)
    except ValueError:
        return None
    if g is None:
        return {"deger": f"{gun:%Y-%m}", "hassasiyet": "ay", "tur": tur}
    return {"deger": gun.isoformat(), "hassasiyet": "gun", "tur": tur}


def unvan_ayir(ham: str) -> tuple[str | None, str]:
    """Baştaki "Şehit", "Polis Memuru" gibi unvanları ayırır. Ad hiçbir zaman boş kalmaz."""
    kalan = temizle(ham)
    unvanlar: list[str] = []
    while m := _UNVAN.match(kalan.replace("İ", "i").replace("I", "ı").lower()):
        parca, kalan = kalan[: m.end()], kalan[m.end() :].strip()
        if m[0] not in ("şehit", "sehit", "şehidimiz"):
            unvanlar.append(parca)
    return (" ".join(unvanlar) or None, kalan)


def _hepsi_buyuk(s: str) -> bool:
    harfler = [c for c in s if c.isalpha()]
    return len(harfler) > 1 and all(c.isupper() for c in harfler)


def ad_soyad_ayir(ham: str) -> tuple[str, str | None]:
    """Sondaki tümü büyük harfli sözcükler soyaddır. Emin değilse soyad None."""
    sozcukler = temizle(ham).split(" ")
    i = len(sozcukler)
    while i > 0 and _hepsi_buyuk(sozcukler[i - 1]):
        i -= 1
    if i in (0, len(sozcukler)):
        return temizle(ham), None
    return " ".join(sozcukler[:i]), " ".join(sozcukler[i:])
