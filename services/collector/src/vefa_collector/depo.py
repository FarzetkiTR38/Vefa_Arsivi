"""Veritabanı. vefa_toplayici rolüyle bağlanır: yalnız ham kayıt ve bekleyen iddia ekleyebilir."""

import os
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from uuid import UUID

import psycopg
from psycopg.types.json import Jsonb

from vefa_collector.ag import Yanit
from vefa_collector.sozlesme import Adaptor, Foto, Kayit

KOK = Path(__file__).parents[4]


def ortam() -> dict[str, str]:
    """.env dosyası + ortam değişkenleri (ortam önceliklidir)."""
    degerler: dict[str, str] = {}
    yol = KOK / ".env"
    if yol.exists():
        for satir in yol.read_text("utf-8").splitlines():
            ad, ayrac, deger = satir.partition("=")
            if ayrac and not ad.lstrip().startswith("#"):
                degerler[ad.strip()] = deger.strip()
    return degerler | dict(os.environ)


def veri_dizini() -> Path:
    return (KOK / ortam().get("VEFA_DATA_DIR", "./data")).resolve()


@dataclass(frozen=True)
class Sonuc:
    kisi: UUID
    yeni: bool
    iddia: int


class Depo:
    def __init__(self, veritabani: str | None = None) -> None:
        o = ortam()
        self._b = psycopg.connect(
            host="127.0.0.1",
            port=int(o.get("POSTGRES_PORT", "5433")),
            user="vefa_toplayici",
            password=o["TOPLAYICI_PASSWORD"],
            dbname=veritabani or o.get("POSTGRES_DB", "vefa"),
            connect_timeout=5,
            autocommit=True,
        )

    def kapat(self) -> None:
        self._b.close()

    @contextmanager
    def islem(self) -> Iterator[None]:
        with self._b.transaction():
            # Aynı anda iki koşu aynı kişiyi iki kez açmasın.
            self._b.execute("select pg_advisory_xact_lock(19960101)")
            yield

    def _tek(self, sorgu: str, *p: object) -> tuple[object, ...] | None:
        return self._b.execute(sorgu, p).fetchone()

    def degisti_mi(self, adaptor: Adaptor, k: Kayit) -> bool:
        son = self._tek(
            """select r.sha256, r.parser_version from raw_record r
               join raw_document d on d.id = r.document_id join source s on s.id = d.source_id
               where s.code = %s and r.source_key = %s order by r.created_at desc, r.id desc limit 1""",
            adaptor.kod,
            k.anahtar,
        )
        return son != (k.sha256, adaptor.surum)

    def belge(self, kod: str, yanit: Yanit, sha: str, yol: str, kunye: str | None = None) -> UUID:
        return self._id(
            """insert into raw_document (source_id, url, citation, sha256, path, http_status, content_type)
               select id, %s, %s, %s, %s, %s, %s from source where code = %s returning id""",
            yanit.url or None,
            kunye,
            sha,
            yol,
            yanit.durum,
            yanit.icerik_turu,
            kod,
        )

    def son_belgeler(self, kod: str) -> list[tuple[str, str, str, str]]:
        """Bu kaynağın en son aldığı belge (adres, yol, özet, tür)."""
        satirlar = self._b.execute(
            """select d.url, d.path, d.sha256, d.content_type from raw_document d
               join source s on s.id = d.source_id
               where s.code = %s and d.path is not null and d.url is not null
               order by d.fetched_at desc, d.id desc limit 1""",
            (kod,),
        ).fetchall()
        return [(str(u), str(p), str(h), str(t)) for u, p, h, t in satirlar]

    def kaydet(self, adaptor: Adaptor, belge: UUID, k: Kayit) -> Sonuc:
        kisi = self._kisi(adaptor.kod, k.anahtar)
        yeni = kisi is None
        if kisi is None:
            kisi = self._id("insert into person default values returning id")
        kayit = self._id(
            """insert into raw_record (document_id, source_key, parsed, sha256, parser_version)
               values (%s, %s, %s, %s, %s) returning id""",
            belge,
            k.anahtar,
            Jsonb(k.json()),
            k.sha256,
            adaptor.surum,
        )
        iddia = 0
        for alan, deger in k.alanlar.items():
            # Aynı kaynağın aynı kişi için aynı sözü ikinci kez iddia olmaz.
            iddia += self._b.execute(
                """insert into claim (person_id, field, value, raw_record_id, quote)
                   select %(kisi)s, %(alan)s::field, %(deger)s, %(kayit)s, %(alinti)s
                   where not exists (
                     select 1 from claim c join raw_record r on r.id = c.raw_record_id
                     join raw_document d on d.id = r.document_id join source s on s.id = d.source_id
                     where c.person_id = %(kisi)s and c.field = %(alan)s::field and c.value = %(deger)s
                       and s.code = %(kod)s and r.source_key = %(anahtar)s)""",
                {
                    "kisi": kisi,
                    "alan": alan,
                    "deger": Jsonb(deger),
                    "kayit": kayit,
                    "alinti": k.alintilar.get(alan),
                    "kod": adaptor.kod,
                    "anahtar": k.anahtar,
                },
            ).rowcount
        return Sonuc(kisi, yeni, iddia)

    def foto(self, belge: UUID, kisi: UUID, foto: Foto, yol: str) -> int:
        """Hak kaydıyla ekler. Yayın tarihi panelde, onaylı şehadet tarihinden hesaplanır."""
        return self._b.execute(
            """insert into media (person_id, sha256, path, mime, raw_document_id, rights_basis, attribution)
               select %s, %s, %s, %s, d.id, 'resmi_kaynakli', s.name
               from raw_document d join source s on s.id = d.source_id where d.id = %s
               on conflict do nothing""",
            (kisi, foto.sha256, yol, foto.tur, belge),
        ).rowcount

    def _id(self, sorgu: str, *p: object) -> UUID:
        satir = self._tek(sorgu, *p)
        if satir is None or not isinstance(satir[0], UUID):
            raise LookupError("satır eklenemedi")
        return satir[0]

    def _kisi(self, kod: str, anahtar: str) -> UUID | None:
        satir = self._tek(
            """select c.person_id from claim c join raw_record r on r.id = c.raw_record_id
               join raw_document d on d.id = r.document_id join source s on s.id = d.source_id
               where s.code = %s and r.source_key = %s order by r.created_at desc limit 1""",
            kod,
            anahtar,
        )
        return satir[0] if satir and isinstance(satir[0], UUID) else None
