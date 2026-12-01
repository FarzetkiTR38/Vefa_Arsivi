CREATE TYPE "public"."field" AS ENUM('ad', 'soyad', 'baba_adi', 'rutbe', 'kurum', 'birlik', 'gorev_yeri', 'dogum_tarihi', 'dogum_yeri', 'memleket', 'sehadet_tarihi', 'sehadet_yeri', 'olay', 'olay_turu', 'defin_yeri', 'biyografi', 'gorev_gecmisi');--> statement-breakpoint
CREATE TYPE "public"."rights_basis" AS ENUM('aile_izni', 'kurum_izni', 'acik_lisans', 'resmi_kaynakli', 'haber', 'bilinmiyor');--> statement-breakpoint
CREATE TYPE "public"."date_precision" AS ENUM('gun', 'ay', 'yil');--> statement-breakpoint
CREATE TYPE "public"."decision" AS ENUM('bekliyor', 'kabul', 'ret');--> statement-breakpoint
CREATE TYPE "public"."source_class" AS ENUM('R1', 'R2', 'A', 'H', 'D');--> statement-breakpoint
CREATE TYPE "public"."person_status" AS ENUM('taslak', 'yayinda', 'gizli', 'birlesti');--> statement-breakpoint
CREATE TYPE "public"."media_status" AS ENUM('bekliyor', 'kabul', 'ret', 'gizli');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "audit_log_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"old" jsonb,
	"new" jsonb
);
--> statement-breakpoint
CREATE TABLE "claim" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"person_id" uuid NOT NULL,
	"field" "field" NOT NULL,
	"value" jsonb NOT NULL,
	"raw_record_id" uuid NOT NULL,
	"quote" text,
	"status" "decision" DEFAULT 'bekliyor' NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "claim_yayin_baglantisi" UNIQUE("id","person_id","field"),
	CONSTRAINT "claim_karar_sahibi" CHECK (("claim"."status" = 'bekliyor') = ("claim"."decided_by" is null) and ("claim"."decided_by" is null) = ("claim"."decided_at" is null)),
	CONSTRAINT "claim_tarih_bicimi" CHECK ("claim"."field" not in ('dogum_tarihi', 'sehadet_tarihi') or coalesce(
        "claim"."value"->>'deger' ~ '^\d{4}(-\d{2}(-\d{2})?)?$'
        and length("claim"."value"->>'deger') = case "claim"."value"->>'hassasiyet' when 'yil' then 4 when 'ay' then 7 when 'gun' then 10 end
        and "claim"."value"->>'tur' in ('dogum', 'sehadet', 'olay', 'duyuru', 'defin'), false))
);
--> statement-breakpoint
CREATE TABLE "contribution" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"person_id" uuid,
	"kind" text NOT NULL,
	"message" text NOT NULL,
	"contact" text,
	"attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "decision" DEFAULT 'bekliyor' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delete_after" date
);
--> statement-breakpoint
CREATE TABLE "event" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"slug" text,
	"kind" text,
	"date_value" text,
	"date_precision" date_precision,
	"place_id" integer,
	"title" text NOT NULL,
	"summary" text,
	"status" "decision" DEFAULT 'bekliyor' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_slug_unique" UNIQUE("slug"),
	CONSTRAINT "event_tarih" CHECK (("event"."date_value" is null) = ("event"."date_precision" is null))
);
--> statement-breakpoint
CREATE TABLE "event_person" (
	"event_id" uuid NOT NULL,
	"person_id" uuid NOT NULL,
	CONSTRAINT "event_person_event_id_person_id_pk" PRIMARY KEY("event_id","person_id")
);
--> statement-breakpoint
CREATE TABLE "match_candidate" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"person_a" uuid NOT NULL,
	"person_b" uuid NOT NULL,
	"score" real NOT NULL,
	"reasons" jsonb NOT NULL,
	"must_review" boolean DEFAULT false NOT NULL,
	"decision" "decision" DEFAULT 'bekliyor' NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	CONSTRAINT "match_candidate_cift" UNIQUE("person_a","person_b"),
	CONSTRAINT "match_candidate_sirali" CHECK ("match_candidate"."person_a" < "match_candidate"."person_b"),
	CONSTRAINT "match_candidate_skor" CHECK ("match_candidate"."score" between 0 and 1),
	CONSTRAINT "match_candidate_karar" CHECK (("match_candidate"."decision" = 'bekliyor') = ("match_candidate"."decided_by" is null) and ("match_candidate"."decided_by" is null) = ("match_candidate"."decided_at" is null))
);
--> statement-breakpoint
CREATE TABLE "media" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"person_id" uuid NOT NULL,
	"sha256" text NOT NULL,
	"path" text NOT NULL,
	"mime" text NOT NULL,
	"raw_document_id" uuid NOT NULL,
	"rights_basis" "rights_basis" DEFAULT 'bilinmiyor' NOT NULL,
	"attribution" text,
	"publish_after" date,
	"status" "media_status" DEFAULT 'bekliyor' NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_tek" UNIQUE("person_id","sha256"),
	CONSTRAINT "media_karar_sahibi" CHECK (("media"."status" = 'bekliyor') = ("media"."decided_by" is null) and ("media"."decided_by" is null) = ("media"."decided_at" is null)),
	CONSTRAINT "media_hak_kaydi" CHECK ("media"."status" <> 'kabul' or ("media"."rights_basis" not in ('haber', 'bilinmiyor') and "media"."attribution" is not null)),
	CONSTRAINT "media_on_yil" CHECK ("media"."status" <> 'kabul' or "media"."rights_basis" <> 'resmi_kaynakli' or "media"."publish_after" is not null)
);
--> statement-breakpoint
CREATE TABLE "named_place" (
	"osm_id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"place_id" integer,
	"person_id" uuid,
	"decision" "decision" DEFAULT 'bekliyor' NOT NULL,
	"decided_by" text
);
--> statement-breakpoint
CREATE TABLE "person" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"slug" text,
	"status" "person_status" DEFAULT 'taslak' NOT NULL,
	"merged_into" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "person_slug_unique" UNIQUE("slug"),
	CONSTRAINT "person_birlesti" CHECK (("person"."status" = 'birlesti') = ("person"."merged_into" is not null)),
	CONSTRAINT "person_kendisi_degil" CHECK ("person"."merged_into" is distinct from "person"."id"),
	CONSTRAINT "person_yayinda_slug" CHECK ("person"."status" <> 'yayinda' or "person"."slug" is not null),
	CONSTRAINT "person_slug_bicim" CHECK ("person"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);
--> statement-breakpoint
CREATE TABLE "person_merge" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"from_person" uuid NOT NULL,
	"into_person" uuid NOT NULL,
	"snapshot" jsonb NOT NULL,
	"decided_by" text NOT NULL,
	"decided_at" timestamp with time zone DEFAULT now() NOT NULL,
	"undone_at" timestamp with time zone,
	CONSTRAINT "person_merge_farkli" CHECK ("person_merge"."from_person" <> "person_merge"."into_person")
);
--> statement-breakpoint
CREATE TABLE "place" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "place_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"province" text NOT NULL,
	"district" text,
	"lat" double precision,
	"lng" double precision,
	"aliases" text[] DEFAULT '{}' NOT NULL,
	CONSTRAINT "place_tek" UNIQUE NULLS NOT DISTINCT("province","district")
);
--> statement-breakpoint
CREATE TABLE "published_field" (
	"person_id" uuid NOT NULL,
	"field" "field" NOT NULL,
	"claim_id" uuid NOT NULL,
	"chosen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "published_field_person_id_field_pk" PRIMARY KEY("person_id","field"),
	CONSTRAINT "published_field_baba_adi_yok" CHECK ("published_field"."field" <> 'baba_adi')
);
--> statement-breakpoint
CREATE TABLE "raw_document" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"source_id" smallint NOT NULL,
	"url" text,
	"citation" text,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sha256" text NOT NULL,
	"path" text,
	"http_status" smallint,
	"content_type" text,
	CONSTRAINT "raw_document_kaynakli" CHECK ("raw_document"."url" is not null or "raw_document"."citation" is not null),
	CONSTRAINT "raw_document_sha" CHECK ("raw_document"."sha256" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE TABLE "raw_record" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"document_id" uuid NOT NULL,
	"source_key" text NOT NULL,
	"parsed" jsonb NOT NULL,
	"sha256" text NOT NULL,
	"parser_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "raw_record_tek" UNIQUE("document_id","source_key","parser_version")
);
--> statement-breakpoint
CREATE TABLE "release" (
	"version" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"person_count" integer NOT NULL,
	"manifest_sha256" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source" (
	"id" smallint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "source_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 32767 START WITH 1 CACHE 1),
	"code" text NOT NULL,
	"name" text NOT NULL,
	"class" "source_class" NOT NULL,
	"base_url" text,
	"robots_note" text,
	"llm_allowed" boolean DEFAULT false NOT NULL,
	"photo_allowed" boolean DEFAULT false NOT NULL,
	CONSTRAINT "source_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "claim" ADD CONSTRAINT "claim_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claim" ADD CONSTRAINT "claim_raw_record_id_raw_record_id_fk" FOREIGN KEY ("raw_record_id") REFERENCES "public"."raw_record"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contribution" ADD CONSTRAINT "contribution_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_person" ADD CONSTRAINT "event_person_event_id_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."event"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_person" ADD CONSTRAINT "event_person_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_candidate" ADD CONSTRAINT "match_candidate_person_a_person_id_fk" FOREIGN KEY ("person_a") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "match_candidate" ADD CONSTRAINT "match_candidate_person_b_person_id_fk" FOREIGN KEY ("person_b") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_raw_document_id_raw_document_id_fk" FOREIGN KEY ("raw_document_id") REFERENCES "public"."raw_document"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "named_place" ADD CONSTRAINT "named_place_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "named_place" ADD CONSTRAINT "named_place_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person" ADD CONSTRAINT "person_merged_into" FOREIGN KEY ("merged_into") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person_merge" ADD CONSTRAINT "person_merge_from_person_person_id_fk" FOREIGN KEY ("from_person") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person_merge" ADD CONSTRAINT "person_merge_into_person_person_id_fk" FOREIGN KEY ("into_person") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "published_field" ADD CONSTRAINT "published_field_claim" FOREIGN KEY ("claim_id","person_id","field") REFERENCES "public"."claim"("id","person_id","field") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "raw_document" ADD CONSTRAINT "raw_document_source_id_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "raw_record" ADD CONSTRAINT "raw_record_document_id_raw_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."raw_document"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "claim_tek" ON "claim" USING btree ("raw_record_id","field",md5(("value")::text));--> statement-breakpoint
CREATE INDEX "claim_kisi" ON "claim" USING btree ("person_id","field");--> statement-breakpoint
CREATE INDEX "claim_bekleyen" ON "claim" USING btree ("status");--> statement-breakpoint
CREATE INDEX "raw_document_kaynak" ON "raw_document" USING btree ("source_id","url");