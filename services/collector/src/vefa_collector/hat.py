"""Boru hattı: topla → ayrıştır → denetle → yaz. Raporlar yalnız sayı içerir, kişi bilgisi içermez."""

import hashlib
import json
import os
import tempfile
from collections import Counter
from dataclasses import asdict, dataclass
from datetime import UTC, datetime
from pathlib import Path

from vefa_collector.ag import Istemci, Yanit
from vefa_collector.depo import Depo
from vefa_collector.sozlesme import Adaptor, Foto, Kayit, ozet

EN_COK_DUSUS = 0.20
KAPSAM_YILI = "1996"
_FOTO_UZANTI = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif"}


class YapiBozuldu(Exception):
    """Sayfa beklenen yapıda değil; hiçbir şey yazılmadı."""


@dataclass(frozen=True)
class Rapor:
    kaynak: str
    kayit: int
    kapsam_disi: int
    yeni: int
    degisen: int
    ayni: int
    iddia: int
    foto: int
    kaybolan: int


def _guvenli_yaz(yol: Path, govde: bytes) -> None:
    """Yarım dosya bırakmadan yazar; varsa dokunmaz."""
    if yol.exists():
        return
    yol.parent.mkdir(parents=True, exist_ok=True)
    fd, gecici = tempfile.mkstemp(dir=yol.parent)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(govde)
        os.replace(gecici, yol)
    except BaseException:
        Path(gecici).unlink(missing_ok=True)
        raise


def foto_yaz(kok: Path, foto: Foto) -> str:
    goreli = f"media/{foto.sha256[:2]}/{foto.sha256}.{_FOTO_UZANTI[foto.tur]}"
    _guvenli_yaz(kok / goreli, foto.govde)
    return goreli


def ham_yaz(kok: Path, kod: str, yanit: Yanit) -> tuple[str, str]:
    sha = hashlib.sha256(yanit.govde).hexdigest()
    uzanti = next((u for u in ("json", "csv") if u in yanit.icerik_turu), "html")
    goreli = f"raw/{kod}/{datetime.now(UTC):%Y-%m-%d}/{sha}.{uzanti}"
    _guvenli_yaz(kok / goreli, yanit.govde)
    return goreli, sha


class Kosular:
    """Son başarılı koşunun özeti (data/raw/<kod>/son-kosu.json)."""

    def __init__(self, kok: Path, kod: str) -> None:
        self._yol = kok / "raw" / kod / "son-kosu.json"

    def oku(self) -> dict[str, object]:
        return json.loads(self._yol.read_text("utf-8")) if self._yol.exists() else {}

    def yaz(self, kayitlar: list[Kayit]) -> None:
        self._yol.parent.mkdir(parents=True, exist_ok=True)
        veri = {"anahtarlar": sorted(k.anahtar for k in kayitlar), "ozet": ozet([k.sha256 for k in kayitlar])}
        gecici = self._yol.with_suffix(".tmp")
        gecici.write_text(json.dumps(veri, ensure_ascii=False), "utf-8")
        os.replace(gecici, self._yol)


def kapsam_disi(k: Kayit) -> bool:
    """Yılı 1996'dan önce olduğu kesin olan. Tarihi bilinmeyen kayıt elenmez; insan bakar."""
    tarih = k.alanlar.get("sehadet_tarihi")
    return isinstance(tarih, dict) and str(tarih["deger"])[:4] < KAPSAM_YILI


def denetle(adaptor: Adaptor, kayitlar: list[Kayit], onceki: int) -> None:
    if not kayitlar:
        raise YapiBozuldu("hiç kayıt yok")
    if len(kayitlar) < onceki * (1 - EN_COK_DUSUS):
        raise YapiBozuldu(f"kayıt sayısı {onceki} → {len(kayitlar)}")
    tekrar = sum(1 for n in Counter(k.anahtar for k in kayitlar).values() if n > 1)
    if tekrar:
        raise YapiBozuldu(f"{tekrar} anahtar tekrar ediyor")
    eksik = Counter(a for k in kayitlar for a in adaptor.zorunlu if not k.alanlar.get(a))
    if eksik:
        raise YapiBozuldu("zorunlu alan boş: " + ", ".join(f"{a}={n}" for a, n in sorted(eksik.items())))
    if any(not k.anahtar or "" in k.alanlar.values() or None in k.alanlar.values() for k in kayitlar):
        raise YapiBozuldu("boş anahtar ya da boş değer")


def calistir(adaptor: Adaptor, istemci: Istemci, depo: Depo, veri: Path) -> Rapor:
    kosular = Kosular(veri, adaptor.kod)
    son = kosular.oku()
    son_anahtarlar = son.get("anahtarlar")
    onceki = set(son_anahtarlar) if isinstance(son_anahtarlar, list) else set()

    yanitlar = adaptor.topla(istemci)
    ikililer: list[tuple[Yanit, list[Kayit]]] = []
    try:
        ikililer = [(y, adaptor.ayristir(y)) for y in yanitlar]
        kayitlar = [k for _, ks in ikililer for k in ks]
        denetle(adaptor, kayitlar, len(onceki))
    except Exception as e:
        for y in yanitlar:
            ham_yaz(veri, f"_red/{adaptor.kod}", y)
        if isinstance(e, YapiBozuldu):
            raise
        # Asıl ileti sayfa içeriği taşıyabilir; rapora yalnız türü çıkar.
        raise YapiBozuldu(f"ayrıştırma hatası: {type(e).__name__}") from None

    sayac: Counter[str] = Counter()
    with depo.islem():
        for yanit, ks in ikililer:
            icerde = [k for k in ks if not kapsam_disi(k)]
            sayac["kapsam_disi"] += len(ks) - len(icerde)
            degisenler = [k for k in icerde if depo.degisti_mi(adaptor, k)]
            sayac["ayni"] += len(icerde) - len(degisenler)
            if not degisenler:
                continue  # Değişmeyen sayfanın ham kopyası tekrar saklanmaz.
            yol, sha = ham_yaz(veri, adaptor.kod, yanit)
            belge = depo.belge(adaptor.kod, yanit, sha, yol, getattr(adaptor, "kunye", None))
            for k in degisenler:
                sonuc = depo.kaydet(adaptor, belge, k)
                sayac["yeni" if sonuc.yeni else "degisen"] += 1
                sayac["iddia"] += sonuc.iddia
                if k.foto:
                    sayac["foto"] += depo.foto(belge, sonuc.kisi, k.foto, foto_yaz(veri, k.foto))
    kosular.yaz(kayitlar)
    return Rapor(
        kaynak=adaptor.kod,
        kayit=len(kayitlar),
        kapsam_disi=sayac["kapsam_disi"],
        yeni=sayac["yeni"],
        degisen=sayac["degisen"],
        ayni=sayac["ayni"],
        iddia=sayac["iddia"],
        foto=sayac["foto"],
        kaybolan=len(onceki - {k.anahtar for k in kayitlar}),
    )


class HamdanOku:
    """Son alınan ham belgeyi ağa çıkmadan, güncel ayrıştırıcıyla yeniden okur."""

    def __init__(self, asil: Adaptor, depo: Depo, veri: Path) -> None:
        self.kod, self.kok, self.surum, self.zorunlu = asil.kod, asil.kok, asil.surum, asil.zorunlu
        self.izinli_yollar = ()
        self._asil, self._depo, self._veri = asil, depo, veri

    def topla(self, istemci: Istemci) -> list[Yanit]:
        yanitlar = []
        for url, yol, sha, tur in self._depo.son_belgeler(self.kod):
            govde = (self._veri / yol).read_bytes()
            if hashlib.sha256(govde).hexdigest() != sha:
                raise YapiBozuldu("ham dosya özeti tutmuyor")
            yanitlar.append(Yanit(url, 200, tur, govde))
        if not yanitlar:
            raise YapiBozuldu("ham belge yok")
        return yanitlar

    def ayristir(self, yanit: Yanit) -> list[Kayit]:
        return self._asil.ayristir(yanit)


def rapor_yaz(r: Rapor) -> str:
    return " ".join(f"{a}={d}" for a, d in asdict(r).items())
