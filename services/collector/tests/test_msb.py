"""MSB kayıtlı sayfa ayrıştırıcısı. Gerçek sayfa görülmeden, uydurma düzenlerle sınanır."""

from pathlib import Path
from typing import cast

import pytest

from vefa_collector.ag import Istemci, Yanit
from vefa_collector.msb import Msb, MsbHatasi
from vefa_collector.sozlesme import Kayit

KISILER = [
    ("P. Uzm. Çvş. Örnek KİŞİ", "03.02.2024"),
    ("Örnek İkinci KİŞİ", "5 Ağustos 2023"),
    ("Er Deneme KİŞİ", "01.01.2020"),
]
DUZENLER = {
    "kart": '<div class="k"><img><h4>{0}</h4><p>{1}</p></div>',
    "tablo": "<tr><td>{0}</td><td>{1}</td></tr>",
    "liste": '<li class="b a"><a href="#"><span>{0}</span><br><small>{1}</small></a></li>',
}


def oku(html: str) -> list[Kayit]:
    return Msb(Path()).ayristir(Yanit("u", 200, "text/html", html.encode()))


def sayfa(sablon: str, kisiler: list[tuple[str, str]] = KISILER) -> str:
    govde = "".join(sablon.format(*k) for k in kisiler)
    return f"<html><body><nav>ANA SAYFA</nav><table>{govde}</table><footer>© 2026 MSB</footer></body></html>"


@pytest.mark.parametrize("duzen", ["kart", "liste"])
def test_farkli_duzenler(duzen: str) -> None:
    html = sayfa(DUZENLER[duzen]).replace("<table>", "<main>").replace("</table>", "</main>")
    _dogrula(oku(html))


def test_tablo_duzeni() -> None:
    _dogrula(oku(sayfa(DUZENLER["tablo"])))


def _dogrula(ks: list[Kayit]) -> None:
    assert [(k.alanlar.get("rutbe"), k.alanlar["ad"], k.alanlar["soyad"]) for k in ks] == [
        ("P. Uzm. Çvş.", "Örnek", "KİŞİ"),
        (None, "Örnek İkinci", "KİŞİ"),
        ("Er", "Deneme", "KİŞİ"),
    ]
    assert ks[0].alanlar["sehadet_tarihi"] == {"deger": "2024-02-03", "hassasiyet": "gun", "tur": "duyuru"}
    assert len({k.anahtar for k in ks}) == 3


@pytest.mark.parametrize(
    "bozuk",
    [("GIZLI", "03.02.2024"), ("Gizli kişi", "03.02.2024"), ("Gizli KİŞİ", "31.02.2024")],
)
def test_emin_olunmayan_kart_sessizce_atlanmaz(bozuk: tuple[str, str]) -> None:
    html = sayfa(DUZENLER["tablo"], [*KISILER, bozuk])
    with pytest.raises(MsbHatasi, match="kart=4 okunamayan=1") as e:
        oku(html)
    assert "izli" not in str(e.value).lower()


def test_kartsiz_sayfa_reddedilir() -> None:
    with pytest.raises(MsbHatasi, match="kart=0"):
        oku("<html><body><p>03.02.2024</p></body></html>")


def test_claude_icinden_calismaz(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    (tmp_path / "a.html").write_text(sayfa(DUZENLER["tablo"]), "utf-8")
    monkeypatch.setenv("CLAUDECODE", "1")
    with pytest.raises(MsbHatasi, match="kendi terminalinde"):
        Msb(tmp_path).topla(cast(Istemci, None))
    monkeypatch.delenv("CLAUDECODE")
    (y,) = Msb(tmp_path).topla(cast(Istemci, None))
    assert len(Msb(tmp_path).ayristir(y)) == 3
    ikinci = sayfa(DUZENLER["tablo"], [KISILER[0], ("Yeni KİŞİ", "04.04.2004")])
    (tmp_path / "b.html").write_text(ikinci, "utf-8")
    (y,) = Msb(tmp_path).topla(cast(Istemci, None))
    assert len(Msb(tmp_path).ayristir(y)) == 4, "sayfalar arası tekrar tek kişidir"


def test_dosya_yoksa_soyler(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("CLAUDECODE", raising=False)
    with pytest.raises(MsbHatasi, match=r"\.html dosyası yok"):
        Msb(tmp_path).topla(cast(Istemci, None))
