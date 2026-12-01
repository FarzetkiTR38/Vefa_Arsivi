"""packages/core ile ortak vektörler: iki dil aynı sonucu vermeli."""

import json
from pathlib import Path

import pytest

from vefa_collector.metin import ad_soyad_ayir, kucuk_harf, tarih_oku, temizle, unvan_ayir

KOK = Path(__file__).parents[3]
V = json.loads((KOK / "packages/core/src/vektorler.json").read_text("utf-8"))


@pytest.mark.parametrize(("ham", "deger", "hassasiyet"), V["tarih"])
def test_tarih(ham: str, deger: str | None, hassasiyet: str | None) -> None:
    beklenen = None if deger is None else {"deger": deger, "hassasiyet": hassasiyet, "tur": "olay"}
    assert tarih_oku(ham, "olay") == beklenen


@pytest.mark.parametrize(("ham", "unvan", "ad"), V["unvan"])
def test_unvan(ham: str, unvan: str | None, ad: str) -> None:
    assert unvan_ayir(ham) == (unvan, ad)


@pytest.mark.parametrize(("ham", "ad", "soyad"), V["adSoyad"])
def test_ad_soyad(ham: str, ad: str, soyad: str | None) -> None:
    assert ad_soyad_ayir(ham) == (ad, soyad)


@pytest.mark.parametrize(("ham", "beklenen"), V["kucukHarf"])
def test_kucuk_harf(ham: str, beklenen: str) -> None:
    assert kucuk_harf(ham) == beklenen


def test_temizle() -> None:
    assert temizle(" Örnek\u00a0\u200bKİŞİ\n") == "Örnek KİŞİ"
