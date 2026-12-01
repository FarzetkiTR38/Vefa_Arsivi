// Tabloların tek sahibi. Değişiklikten sonra: corepack pnpm db:uret
// Tetikleyici, rol ve yetkiler drizzle/*_kurallar.sql içindedir.
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const kaynakSinifi = pgEnum("source_class", ["R1", "R2", "A", "H", "D"]);
export const kisiDurumu = pgEnum("person_status", ["taslak", "yayinda", "gizli", "birlesti"]);
export const karar = pgEnum("decision", ["bekliyor", "kabul", "ret"]);
export const medyaDurumu = pgEnum("media_status", ["bekliyor", "kabul", "ret", "gizli"]);
export const hakDayanagi = pgEnum("rights_basis", [
  "aile_izni",
  "kurum_izni",
  "acik_lisans",
  "resmi_kaynakli",
  "haber",
  "bilinmiyor",
]);
export const hassasiyet = pgEnum("date_precision", ["gun", "ay", "yil"]);
export const alan = pgEnum("field", [
  "ad",
  "soyad",
  "baba_adi",
  "rutbe",
  "kurum",
  "birlik",
  "gorev_yeri",
  "dogum_tarihi",
  "dogum_yeri",
  "memleket",
  "sehadet_tarihi",
  "sehadet_yeri",
  "olay",
  "olay_turu",
  "defin_yeri",
  "biyografi",
  "gorev_gecmisi",
]);

const kimlik = () =>
  uuid()
    .primaryKey()
    .default(sql`uuidv7()`);
const an = (ad: string) => timestamp(ad, { withTimezone: true });
const simdi = (ad: string) => an(ad).notNull().defaultNow();

export const source = pgTable("source", {
  id: smallint().primaryKey().generatedAlwaysAsIdentity(),
  code: text().notNull().unique(),
  name: text().notNull(),
  class: kaynakSinifi().notNull(),
  baseUrl: text("base_url"),
  robotsNote: text("robots_note"),
  llmAllowed: boolean("llm_allowed").notNull().default(false),
  photoAllowed: boolean("photo_allowed").notNull().default(false),
});

export const rawDocument = pgTable(
  "raw_document",
  {
    id: kimlik(),
    sourceId: smallint("source_id")
      .notNull()
      .references(() => source.id),
    url: text(),
    /** Çevrimdışı kaynak künyesi (kitap, albüm, aile belgesi). */
    citation: text(),
    fetchedAt: simdi("fetched_at"),
    sha256: text().notNull(),
    path: text(),
    httpStatus: smallint("http_status"),
    contentType: text("content_type"),
  },
  (t) => [
    // Aynı içerik yeniden görülürse yeni satırdır: "şu tarihte de böyleydi" kanıtı.
    index("raw_document_kaynak").on(t.sourceId, t.url),
    check("raw_document_kaynakli", sql`${t.url} is not null or ${t.citation} is not null`),
    check("raw_document_sha", sql`${t.sha256} ~ '^[0-9a-f]{64}$'`),
  ],
);

export const rawRecord = pgTable(
  "raw_record",
  {
    id: kimlik(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => rawDocument.id),
    sourceKey: text("source_key").notNull(),
    parsed: jsonb().notNull(),
    sha256: text().notNull(),
    parserVersion: text("parser_version").notNull(),
    createdAt: simdi("created_at"),
  },
  (t) => [unique("raw_record_tek").on(t.documentId, t.sourceKey, t.parserVersion)],
);

export const person = pgTable(
  "person",
  {
    id: kimlik(),
    slug: text().unique(),
    status: kisiDurumu().notNull().default("taslak"),
    mergedInto: uuid("merged_into"),
    createdAt: simdi("created_at"),
  },
  (t) => [
    foreignKey({ name: "person_merged_into", columns: [t.mergedInto], foreignColumns: [t.id] }),
    check("person_birlesti", sql`(${t.status} = 'birlesti') = (${t.mergedInto} is not null)`),
    check("person_kendisi_degil", sql`${t.mergedInto} is distinct from ${t.id}`),
    check("person_yayinda_slug", sql`${t.status} <> 'yayinda' or ${t.slug} is not null`),
    check("person_slug_bicim", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  ],
);

/** "Şu kaynak, şu kişi için, şu alanda, şunu diyor." raw_record zorunlu: kaynaksız bilgi yazılamaz. */
export const claim = pgTable(
  "claim",
  {
    id: kimlik(),
    personId: uuid("person_id")
      .notNull()
      .references(() => person.id),
    field: alan().notNull(),
    value: jsonb().notNull(),
    rawRecordId: uuid("raw_record_id")
      .notNull()
      .references(() => rawRecord.id),
    quote: text(),
    status: karar().notNull().default("bekliyor"),
    decidedBy: text("decided_by"),
    decidedAt: an("decided_at"),
    createdAt: simdi("created_at"),
  },
  (t) => [
    // Uzun biyografi btree satır sınırını aşmasın diye özet üzerinden.
    uniqueIndex("claim_tek").on(t.rawRecordId, t.field, sql`md5((${t.value})::text)`),
    unique("claim_yayin_baglantisi").on(t.id, t.personId, t.field),
    index("claim_kisi").on(t.personId, t.field),
    index("claim_bekleyen").on(t.status),
    check(
      "claim_karar_sahibi",
      sql`(${t.status} = 'bekliyor') = (${t.decidedBy} is null) and (${t.decidedBy} is null) = (${t.decidedAt} is null)`,
    ),
    check(
      "claim_tarih_bicimi",
      sql`${t.field} not in ('dogum_tarihi', 'sehadet_tarihi') or coalesce(
        ${t.value}->>'deger' ~ '^\\d{4}(-\\d{2}(-\\d{2})?)?$'
        and length(${t.value}->>'deger') = case ${t.value}->>'hassasiyet' when 'yil' then 4 when 'ay' then 7 when 'gun' then 10 end
        and ${t.value}->>'tur' in ('dogum', 'sehadet', 'olay', 'duyuru', 'defin'), false)`,
    ),
  ],
);

/** Yayına giden tek yer. Seçilen iddia aynı kişiye ve alana ait olmak zorunda. */
export const publishedField = pgTable(
  "published_field",
  {
    personId: uuid("person_id").notNull(),
    field: alan().notNull(),
    claimId: uuid("claim_id").notNull(),
    chosenAt: simdi("chosen_at"),
  },
  (t) => [
    primaryKey({ columns: [t.personId, t.field] }),
    foreignKey({
      name: "published_field_claim",
      columns: [t.claimId, t.personId, t.field],
      foreignColumns: [claim.id, claim.personId, claim.field],
    }),
    check("published_field_baba_adi_yok", sql`${t.field} <> 'baba_adi'`),
  ],
);

/** Birleştirmenin kayıpsız geri alınması için taşınan her şeyin kaydı. */
export const personMerge = pgTable(
  "person_merge",
  {
    id: kimlik(),
    fromPerson: uuid("from_person")
      .notNull()
      .references(() => person.id),
    intoPerson: uuid("into_person")
      .notNull()
      .references(() => person.id),
    snapshot: jsonb().notNull(),
    decidedBy: text("decided_by").notNull(),
    decidedAt: simdi("decided_at"),
    undoneAt: an("undone_at"),
  },
  (t) => [check("person_merge_farkli", sql`${t.fromPerson} <> ${t.intoPerson}`)],
);

export const matchCandidate = pgTable(
  "match_candidate",
  {
    id: kimlik(),
    personA: uuid("person_a")
      .notNull()
      .references(() => person.id),
    personB: uuid("person_b")
      .notNull()
      .references(() => person.id),
    score: real().notNull(),
    reasons: jsonb().notNull(),
    mustReview: boolean("must_review").notNull().default(false),
    decision: karar().notNull().default("bekliyor"),
    decidedBy: text("decided_by"),
    decidedAt: an("decided_at"),
  },
  (t) => [
    unique("match_candidate_cift").on(t.personA, t.personB),
    check("match_candidate_sirali", sql`${t.personA} < ${t.personB}`),
    check("match_candidate_skor", sql`${t.score} between 0 and 1`),
    check(
      "match_candidate_karar",
      sql`(${t.decision} = 'bekliyor') = (${t.decidedBy} is null) and (${t.decidedBy} is null) = (${t.decidedAt} is null)`,
    ),
  ],
);

export const place = pgTable(
  "place",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    province: text().notNull(),
    district: text(),
    /** Yalnız il/ilçe merkezi; olay noktası tutulmaz. */
    lat: doublePrecision(),
    lng: doublePrecision(),
    aliases: text().array().notNull().default([]),
  },
  (t) => [unique("place_tek").on(t.province, t.district).nullsNotDistinct()],
);

export const event = pgTable(
  "event",
  {
    id: kimlik(),
    slug: text().unique(),
    kind: text(),
    dateValue: text("date_value"),
    datePrecision: hassasiyet("date_precision"),
    placeId: integer("place_id").references(() => place.id),
    title: text().notNull(),
    summary: text(),
    status: karar().notNull().default("bekliyor"),
    decidedBy: text("decided_by"),
    createdAt: simdi("created_at"),
  },
  (t) => [check("event_tarih", sql`(${t.dateValue} is null) = (${t.datePrecision} is null)`)],
);

export const eventPerson = pgTable(
  "event_person",
  {
    eventId: uuid("event_id")
      .notNull()
      .references(() => event.id),
    personId: uuid("person_id")
      .notNull()
      .references(() => person.id),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.personId] })],
);

export const media = pgTable(
  "media",
  {
    id: kimlik(),
    personId: uuid("person_id")
      .notNull()
      .references(() => person.id),
    sha256: text().notNull(),
    path: text().notNull(),
    mime: text().notNull(),
    rawDocumentId: uuid("raw_document_id")
      .notNull()
      .references(() => rawDocument.id),
    rightsBasis: hakDayanagi("rights_basis").notNull().default("bilinmiyor"),
    attribution: text(),
    publishAfter: date("publish_after"),
    status: medyaDurumu().notNull().default("bekliyor"),
    decidedBy: text("decided_by"),
    decidedAt: an("decided_at"),
    createdAt: simdi("created_at"),
  },
  (t) => [
    unique("media_tek").on(t.personId, t.sha256),
    check(
      "media_karar_sahibi",
      sql`(${t.status} = 'bekliyor') = (${t.decidedBy} is null) and (${t.decidedBy} is null) = (${t.decidedAt} is null)`,
    ),
    check(
      "media_hak_kaydi",
      sql`${t.status} <> 'kabul' or (${t.rightsBasis} not in ('haber', 'bilinmiyor') and ${t.attribution} is not null)`,
    ),
    check(
      "media_on_yil",
      sql`${t.status} <> 'kabul' or ${t.rightsBasis} <> 'resmi_kaynakli' or ${t.publishAfter} is not null`,
    ),
  ],
);

export const namedPlace = pgTable("named_place", {
  osmId: text("osm_id").primaryKey(),
  kind: text().notNull(),
  name: text().notNull(),
  placeId: integer("place_id").references(() => place.id),
  personId: uuid("person_id").references(() => person.id),
  decision: karar().notNull().default("bekliyor"),
  decidedBy: text("decided_by"),
});

export const contribution = pgTable("contribution", {
  id: kimlik(),
  personId: uuid("person_id").references(() => person.id),
  kind: text({ enum: ["duzeltme", "belge", "kaldirma"] }).notNull(),
  message: text().notNull(),
  contact: text(),
  attachments: jsonb().notNull().default([]),
  status: karar().notNull().default("bekliyor"),
  createdAt: simdi("created_at"),
  deleteAfter: date("delete_after"),
});

export const auditLog = pgTable("audit_log", {
  id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  at: simdi("at"),
  actor: text().notNull(),
  action: text().notNull(),
  entity: text().notNull(),
  old: jsonb(),
  new: jsonb(),
});

export const release = pgTable("release", {
  version: text().primaryKey(),
  createdAt: simdi("created_at"),
  personCount: integer("person_count").notNull(),
  manifestSha256: text("manifest_sha256").notNull(),
});
