"""Kaynak adaptörleri."""

from vefa_collector.depo import veri_dizini
from vefa_collector.kaynaklar.egm import EgmHavacilik, EgmListe
from vefa_collector.kaynaklar.jgk import Jgk
from vefa_collector.kaynaklar.sgk import Sgk
from vefa_collector.sozlesme import Adaptor

_HEPSI: list[Adaptor] = [
    Sgk(),
    Jgk(),
    EgmHavacilik(),
    EgmListe("egm_poh", "/ozelharekat/sehitlerimiz"),
    EgmListe("egm", "/sehitlerimiz", veri_dizini() / "raw" / "egm" / "detay"),
]
ADAPTORLER: dict[str, Adaptor] = {a.kod: a for a in _HEPSI}
