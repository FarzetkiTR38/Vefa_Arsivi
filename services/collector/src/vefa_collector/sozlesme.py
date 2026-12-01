"""Adaptör sözleşmesi: topla (ağ) ve ayristir (ağsız, saf)."""

import hashlib
import json
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Protocol

from vefa_collector.ag import Istemci, Yanit


@dataclass(frozen=True)
class Foto:
    govde: bytes
    tur: str

    @property
    def sha256(self) -> str:
        return hashlib.sha256(self.govde).hexdigest()


@dataclass(frozen=True)
class Kayit:
    """Kaynaktaki tek kişi. Alanda yalnız kaynakta yazan bulunur; boş olan hiç eklenmez."""

    anahtar: str
    alanlar: dict[str, object]
    alintilar: dict[str, str] = field(default_factory=dict)
    foto: Foto | None = None

    def json(self) -> dict[str, object]:
        veri: dict[str, object] = {"alanlar": self.alanlar, "alintilar": self.alintilar}
        if self.foto:
            veri["foto_sha256"] = self.foto.sha256
        return veri

    @property
    def sha256(self) -> str:
        return ozet(self.json())


def ozet(veri: object) -> str:
    return hashlib.sha256(json.dumps(veri, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


class Adaptor(Protocol):
    @property
    def kod(self) -> str: ...
    @property
    def kok(self) -> str: ...
    @property
    def izinli_yollar(self) -> Sequence[str]: ...
    @property
    def surum(self) -> str: ...
    @property
    def zorunlu(self) -> frozenset[str]: ...

    def topla(self, istemci: Istemci) -> list[Yanit]: ...

    def ayristir(self, yanit: Yanit) -> list[Kayit]: ...
