"""Boru hattı, bellek içi depo ile. Gerçek veritabanı testi: test_depo.py."""

from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import cast
from uuid import UUID, uuid4

import pytest

from vefa_collector.ag import Istemci, Yanit
from vefa_collector.depo import Depo, Sonuc
from vefa_collector.hat import YapiBozuldu, calistir, denetle, foto_yaz
from vefa_collector.sozlesme import Adaptor, Foto, Kayit

TARIH = {"deger": "2001-02-03", "hassasiyet": "gun", "tur": "duyuru"}


def kayit(n: int, **alan: object) -> Kayit:
    return Kayit(str(n), {"ad": f"Örnek {n}", **alan})


class SahteAdaptor:
    kod = "uydurma"
    kok = "https://ornek.test/"
    izinli_yollar = ("/x",)
    surum = "1"
    zorunlu = frozenset({"ad"})

    def __init__(self, kayitlar: list[Kayit]) -> None:
        self.kayitlar = kayitlar

    def topla(self, istemci: Istemci) -> list[Yanit]:
        return [Yanit("https://ornek.test/x", 200, "text/html", repr(self.kayitlar).encode())]

    def ayristir(self, yanit: Yanit) -> list[Kayit]:
        return self.kayitlar


class BozukAdaptor(SahteAdaptor):
    def ayristir(self, yanit: Yanit) -> list[Kayit]:
        raise ValueError("Gizli Kişi Adı")


class SahteDepo:
    def __init__(self) -> None:
        self.son: dict[str, str] = {}
        self.yazma = 0

    @contextmanager
    def islem(self) -> Iterator[None]:
        yield

    def degisti_mi(self, _: Adaptor, k: Kayit) -> bool:
        return self.son.get(k.anahtar) != k.sha256

    def belge(self, *_: object) -> UUID:
        return uuid4()

    def kaydet(self, _: Adaptor, __: UUID, k: Kayit) -> Sonuc:
        yeni = k.anahtar not in self.son
        self.son[k.anahtar] = k.sha256
        self.yazma += 1
        return Sonuc(uuid4(), yeni, len(k.alanlar))

    def foto(self, *_: object) -> int:
        return 1


def kos(adaptor: SahteAdaptor, depo: SahteDepo, veri: Path) -> tuple[int, int, int, int]:
    r = calistir(adaptor, cast(Istemci, None), cast(Depo, depo), veri)
    return r.yeni, r.degisen, r.ayni, r.kaybolan


def ham_dosyalar(veri: Path) -> list[Path]:
    return [p for p in (veri / "raw").rglob("*.html")]


def test_ikinci_kosu_sifir_yeni_sifir_kopya(tmp_path: Path) -> None:
    d = SahteDepo()
    ks = [kayit(i) for i in range(10)]
    assert kos(SahteAdaptor(ks), d, tmp_path) == (10, 0, 0, 0)
    assert kos(SahteAdaptor(ks), d, tmp_path) == (0, 0, 10, 0)
    assert d.yazma == 10
    assert len(ham_dosyalar(tmp_path)) == 1


def test_degisen_yeni_ve_kaybolan_sayilir(tmp_path: Path) -> None:
    d = SahteDepo()
    kos(SahteAdaptor([kayit(i) for i in range(10)]), d, tmp_path)
    ks = [kayit(0, rutbe="Er"), *(kayit(i) for i in range(1, 9)), kayit(99)]
    assert kos(SahteAdaptor(ks), d, tmp_path) == (1, 1, 8, 1)


@pytest.mark.parametrize(
    ("ks", "hata"),
    [
        ([], "hiç kayıt yok"),
        ([kayit(i) for i in range(7)], "10 → 7"),
        ([kayit(1), *(kayit(i) for i in range(10))], "1 anahtar tekrar"),
        ([*(kayit(i) for i in range(9)), Kayit("9", {"ad": ""})], "ad=1"),
        ([*(kayit(i) for i in range(9)), Kayit("9", {})], "ad=1"),
        ([*(kayit(i) for i in range(9)), kayit(9, rutbe="")], "boş değer"),
        ([*(kayit(i) for i in range(9)), Kayit("", {"ad": "x"})], "boş anahtar"),
    ],
)
def test_yapi_bozulursa_hicbir_sey_yazilmaz(tmp_path: Path, ks: list[Kayit], hata: str) -> None:
    d = SahteDepo()
    kos(SahteAdaptor([kayit(i) for i in range(10)]), d, tmp_path)
    with pytest.raises(YapiBozuldu, match=hata):
        kos(SahteAdaptor(ks), d, tmp_path)
    assert d.yazma == 10
    assert list((tmp_path / "raw/_red").rglob("*.html")), "bozuk sayfa incelemek için saklanır"
    # Bozuk koşu ölçüyü bozmaz; düzelince kaldığı yerden sürer.
    assert kos(SahteAdaptor([kayit(i) for i in range(10)]), d, tmp_path) == (0, 0, 10, 0)


def test_sinir_yuzde_yirmi_dusus_kabul(tmp_path: Path) -> None:
    denetle(SahteAdaptor([]), [kayit(i) for i in range(8)], 10)


@pytest.mark.parametrize(
    ("deger", "yazilir"), [("1995-12-31", 0), ("1996-01-01", 1), ("1995", 0), ("1996", 1), (None, 1)]
)
def test_1996_oncesi_yazilmaz_tarihsiz_elenmez(tmp_path: Path, deger: str | None, yazilir: int) -> None:
    d = SahteDepo()
    k = kayit(1, sehadet_tarihi={**TARIH, "deger": deger}) if deger else kayit(1)
    r = calistir(SahteAdaptor([k]), cast(Istemci, None), cast(Depo, d), tmp_path)
    assert (d.yazma, r.kapsam_disi) == (yazilir, 1 - yazilir)


def test_hata_raporu_sayfa_icerigi_tasimaz(tmp_path: Path) -> None:
    with pytest.raises(YapiBozuldu) as e:
        kos(BozukAdaptor([]), SahteDepo(), tmp_path)
    assert str(e.value) == "ayrıştırma hatası: ValueError"
    assert e.value.__cause__ is None


def test_foto_tek_kez_yazilir(tmp_path: Path) -> None:
    f = Foto(b"\xff\xd8\xffuydurma", "image/jpeg")
    yol = foto_yaz(tmp_path, f)
    assert foto_yaz(tmp_path, f) == yol
    assert (tmp_path / yol).read_bytes() == f.govde
    assert len(list(tmp_path.rglob("*.*"))) == 1


def test_ozet_alan_sirasindan_etkilenmez() -> None:
    assert Kayit("1", {"a": 1, "b": TARIH}).sha256 == Kayit("1", {"b": TARIH, "a": 1}).sha256
