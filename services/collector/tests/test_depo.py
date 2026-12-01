"""Gerçek PostgreSQL (vefa_test). Çalıştırma: corepack pnpm check:db (önce şemayı sıfırdan kurar)."""

from pathlib import Path
from typing import cast

import pytest

from tests.test_hat import SahteAdaptor, kayit
from vefa_collector.ag import Istemci
from vefa_collector.depo import Depo
from vefa_collector.hat import HamdanOku, YapiBozuldu, calistir
from vefa_collector.sozlesme import Foto, Kayit

pytestmark = pytest.mark.db


class TestAdaptor(SahteAdaptor):
    __test__ = False
    kod = "sgk"


@pytest.fixture
def depo() -> Depo:
    return Depo("vefa_test")


def kos(ks: list[Kayit], depo: Depo, veri: Path) -> tuple[int, int, int, int, int]:
    r = calistir(TestAdaptor(ks), cast(Istemci, None), depo, veri)
    return r.yeni, r.degisen, r.ayni, r.iddia, r.foto


def test_ucdan_uca_yazar_ve_tekrarda_kopyalamaz(depo: Depo, tmp_path: Path) -> None:
    foto = Foto(b"\xff\xd8\xffuydurma", "image/jpeg")
    ilk = [
        Kayit("depo-a", {"ad": "Örnek", "soyad": "KİŞİ"}, {"ad": "Örnek KİŞİ"}, foto),
        Kayit("depo-b", {"ad": "Deneme"}),
    ]
    assert kos(ilk, depo, tmp_path) == (2, 0, 0, 3, 1)
    assert kos(ilk, depo, tmp_path) == (0, 0, 2, 0, 0)

    # Yalnız değişen alan yeni iddia olur; kişi ve eski iddia yerinde kalır.
    degisik = [Kayit("depo-a", {"ad": "Örnek", "soyad": "DÜZELTİLMİŞ"}, {}, foto), ilk[1]]
    assert kos(degisik, depo, tmp_path) == (0, 1, 1, 1, 0)
    # Kaynak eski hâline dönerse aynı söz ikinci kez iddia olmaz.
    assert kos(ilk, depo, tmp_path) == (0, 1, 1, 0, 0)

    satirlar = depo._b.execute(
        """select count(distinct c.person_id), count(*), count(*) filter (where c.status = 'bekliyor')
           from claim c join raw_record r on r.id = c.raw_record_id where r.source_key like 'depo-_'"""
    ).fetchone()
    assert satirlar == (2, 4, 4)
    medya = depo._b.execute("select rights_basis, attribution, status, publish_after from media").fetchall()
    assert medya == [("resmi_kaynakli", "Sahil Güvenlik Komutanlığı", "bekliyor", None)]


def test_hamdan_yeniden_okur_ve_bozuk_dosyayi_reddeder(depo: Depo, tmp_path: Path) -> None:
    kos([Kayit("ham-a", {"ad": "Örnek KİŞİ"})], depo, tmp_path)
    duzeltilmis = TestAdaptor([Kayit("ham-a", {"ad": "Örnek"})])
    duzeltilmis.surum = "2"
    r = calistir(HamdanOku(duzeltilmis, depo, tmp_path), cast(Istemci, None), depo, tmp_path)
    assert (r.yeni, r.degisen, r.iddia) == (0, 1, 1)
    for p in (tmp_path / "raw/sgk").rglob("*.html"):
        p.write_bytes(b"oynanmis")
    with pytest.raises(YapiBozuldu, match="özeti tutmuyor"):
        calistir(HamdanOku(duzeltilmis, depo, tmp_path), cast(Istemci, None), depo, tmp_path)


def test_hata_olursa_hicbir_sey_kalmaz(depo: Depo, tmp_path: Path) -> None:
    onceki = depo._b.execute("select count(*) from person").fetchone()
    with pytest.raises(Exception, match="claim_tarih_bicimi"):
        kos([kayit(501), kayit(502, sehadet_tarihi="03.02.2001")], depo, tmp_path)
    assert depo._b.execute("select count(*) from person").fetchone() == onceki
    assert not (tmp_path / "raw/sgk/son-kosu.json").exists()
