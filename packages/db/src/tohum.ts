import type { ClientBase } from "pg";

type Kaynak = [
  kod: string,
  ad: string,
  sinif: "R1",
  url: string,
  robots: string,
  llm: boolean,
  foto: boolean,
];

// ARASTIRMA.md'deki ölçümler. foto: bot fotoğraf indirebilir mi.
const KAYNAKLAR: Kaynak[] = [
  [
    "sgk",
    "Sahil Güvenlik Komutanlığı",
    "R1",
    "https://www.sg.gov.tr/sehitlerimiz",
    "/kurumlar yasak",
    true,
    false,
  ],
  [
    "jgk",
    "Jandarma Genel Komutanlığı",
    "R1",
    "https://vatandas.jandarma.gov.tr/sehit/sehitsorgu",
    "robots.txt yok; varsayılan listeyle sınırlı",
    true,
    true,
  ],
  [
    "egm",
    "Emniyet Genel Müdürlüğü",
    "R1",
    "https://www.egm.gov.tr/sehitlerimiz",
    "/kurumlar yasak",
    true,
    false,
  ],
  [
    "egm_poh",
    "EGM Özel Harekât Başkanlığı",
    "R1",
    "https://www.egm.gov.tr/ozelharekat/sehitlerimiz",
    "/kurumlar yasak",
    true,
    false,
  ],
  [
    "egm_hvc",
    "EGM Havacılık Daire Başkanlığı",
    "R1",
    "https://www.egm.gov.tr/havacilik/sehitlerimiz",
    "/kurumlar yasak",
    true,
    false,
  ],
  [
    "msb",
    "Millî Savunma Bakanlığı",
    "R1",
    "https://www.msb.gov.tr/SehitVefat/Sehitlerimiz",
    "* izinli, AI ajanları yasak: LLM'e verilmez, kullanıcı çalıştırır",
    false,
    true,
  ],
];

/** Kaynak sözlüğünü ekler/günceller. Kişi verisi içermez; tekrar çalıştırılabilir. */
export async function tohumla(c: ClientBase): Promise<void> {
  for (const k of KAYNAKLAR) {
    await c.query(
      `insert into source (code, name, class, base_url, robots_note, llm_allowed, photo_allowed)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (code) do update set name = excluded.name, class = excluded.class, base_url = excluded.base_url,
         robots_note = excluded.robots_note, llm_allowed = excluded.llm_allowed, photo_allowed = excluded.photo_allowed`,
      k,
    );
  }
}

/** Uydurma iki kişilik örnek. Yalnız test veritabanında kullanılır. */
export async function uydurmaVeri(c: ClientBase): Promise<{ kisiler: string[]; iddialar: string[] }> {
  await c.query(
    "insert into source (code, name, class) values ('elle_uydurma', 'Uydurma', 'R2') on conflict do nothing",
  );
  const kisiler: string[] = [];
  const iddialar: string[] = [];
  const tek = async (q: string, p: unknown[]): Promise<string> => {
    const satir = (await c.query<{ id: string }>(q, p)).rows[0];
    if (!satir) throw new Error("Satır dönmedi");
    return satir.id;
  };
  for (const [i, ad] of ["Örnek", "Deneme"].entries()) {
    const sha = String(i).repeat(64);
    const belge = await tek(
      `insert into raw_document (source_id, citation, sha256)
       select id, 'Uydurma belge', $1 from source where code = 'sgk' returning id`,
      [sha],
    );
    const kayit = await tek(
      `insert into raw_record (document_id, source_key, parsed, sha256, parser_version)
       values ($1, $2, '{}', $3, 'uydurma') returning id`,
      [belge, `uydurma-${String(i)}`, sha],
    );
    const kisi = await tek("insert into person default values returning id", []);
    const alanlar: [string, unknown][] = [
      ["ad", ad],
      ["soyad", "KİŞİ"],
      ["baba_adi", "Uydurma"],
      ["sehadet_tarihi", { deger: "2001-02-03", hassasiyet: "gun", tur: "sehadet" }],
      ["kurum", "jgk"],
      ["sehadet_yeri", "Uydurma Yer"],
    ];
    for (const [alan, deger] of alanlar) {
      iddialar.push(
        await tek(
          "insert into claim (person_id, field, value, raw_record_id) values ($1, $2, $3, $4) returning id",
          [kisi, alan, JSON.stringify(deger), kayit],
        ),
      );
    }
    kisiler.push(kisi);
  }
  return { kisiler, iddialar };
}
