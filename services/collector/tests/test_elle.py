"""Elle giriş. Tüm kişiler uydurmadır."""

from pathlib import Path
from typing import cast

import pytest

from vefa_collector.ag import Istemci, Yanit
from vefa_collector.depo import Depo
from vefa_collector.elle import CsvHatasi, ElleCsv
from vefa_collector.hat import calistir
from vefa_collector.sozlesme import Kayit

KUNYE = "Uydurma Yayınevi, Uydurma Albüm, 2001"
ORNEK = Path(__file__).parent / "ornek/uydurma-liste.csv"
BASLIK = "anahtar,ad,soyad,kurum,sehadet_tarihi,sayfa\n"


def oku(metin: str | bytes) -> list[Kayit]:
    govde = metin.encode() if isinstance(metin, str) else metin
    return ElleCsv("elle_uydurma", ORNEK, KUNYE).ayristir(Yanit("", 200, "text/csv", govde))


def test_ornek_dosya_okunur() -> None:
    a, b = oku(ORNEK.read_bytes())
    assert a.anahtar == "1"
    assert a.alanlar["sehadet_tarihi"] == {"deger": "1997-08-05", "hassasiyet": "gun", "tur": "sehadet"}
    assert a.alintilar["ad"] == "s. 12: Örnek"
    assert b.alanlar["sehadet_tarihi"] == {"deger": "1998", "hassasiyet": "yil", "tur": "sehadet"}
    assert "dogum_yeri" not in b.alanlar, "boş hücre iddia olmaz"


@pytest.mark.parametrize(
    "metin",
    [
        (BASLIK + "1,Örnek,KİŞİ,jgk,1997,5\n"),
        ("﻿" + BASLIK + "1,Örnek,KİŞİ,jgk,1997,5\n"),
        (BASLIK + "1,Örnek,KİŞİ,jgk,1997,5\n").replace(",", ";"),
        (BASLIK + '1,Örnek,"KİŞİ",jgk,1997,5\n').replace("\n", "\r\n"),
    ],
)
def test_excel_bicimleri_ayni_sonucu_verir(metin: str) -> None:
    (k,) = oku(metin)
    assert (k.alanlar["ad"], k.alanlar["soyad"], k.alanlar["kurum"]) == ("Örnek", "KİŞİ", "jgk")


@pytest.mark.parametrize(
    ("metin", "hata"),
    [
        (BASLIK + "1,GIZLI,KİŞİ,jgk,31.02.1997,5\n", "satır 2: sehadet_tarihi"),
        (BASLIK + "1,GIZLI,KİŞİ,jgk,1997,\n", "sayfa"),
        (BASLIK + "1,,GIZLI,jgk,1997,5\n", "satır 2: boş zorunlu alan: ad"),
        (BASLIK + "1,GIZLI,KİŞİ,jgk,1997,5\n2,GIZLI\n", "satır 3: sütun sayısı"),
        (BASLIK + "1,GIZLI,KİŞİ,jgk,1997,5,fazla\n", "satır 2: sütun sayısı"),
        ("anahtar,ad,kurum,sayfa,baba_adi\n1,GIZLI,jgk,5,GIZLI\n", "tanınmayan"),
        ("anahtar,ad,kurum\n1,GIZLI,jgk\n", "eksik sütun: sayfa"),
        ("anahtar,ad,ad,kurum,sayfa\n1,GIZLI,GIZLI,jgk,5\n", "iki kez"),
        ((BASLIK + "1,GIZLI Ğ,K,jgk,1997,5\n").encode("cp1254"), "UTF-8"),
    ],
)
def test_hatali_dosya_reddedilir_ve_icerik_sizmaz(metin: str | bytes, hata: str) -> None:
    with pytest.raises(CsvHatasi, match=hata) as e:
        oku(metin)
    assert "GIZLI" not in str(e.value)


@pytest.mark.parametrize("kunye", ["", "   ", "albüm"])
def test_kunyesiz_kaynak_olmaz(kunye: str) -> None:
    with pytest.raises(CsvHatasi, match="künye"):
        ElleCsv("elle_uydurma", ORNEK, kunye)


@pytest.mark.parametrize("kod", ["egm", "elle_", "elle_A b", "elle_../x"])
def test_kaynak_kodu_resmi_kaynakla_karismaz(kod: str) -> None:
    with pytest.raises(CsvHatasi, match="elle_"):
        ElleCsv(kod, ORNEK, KUNYE)


@pytest.mark.db
def test_ornek_csv_iddiaya_donusur(tmp_path: Path) -> None:
    depo = Depo("vefa_test")
    a = ElleCsv("elle_uydurma", ORNEK, KUNYE)
    r = calistir(a, cast(Istemci, None), depo, tmp_path)
    assert (r.yeni, r.kaybolan) == (2, 0)
    r = calistir(a, cast(Istemci, None), depo, tmp_path)
    assert (r.yeni, r.ayni) == (0, 2)
    satirlar = depo._b.execute(
        """select distinct d.citation, d.url, c.status from claim c
           join raw_record r on r.id = c.raw_record_id
           join raw_document d on d.id = r.document_id join source s on s.id = d.source_id
           where s.code = 'elle_uydurma'"""
    ).fetchall()
    assert satirlar == [(KUNYE, None, "bekliyor")]
