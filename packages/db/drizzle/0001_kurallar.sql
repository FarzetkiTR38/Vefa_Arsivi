-- Şemanın ifade edemediği kurallar: değişmezlik, onay, denetim kaydı, en az yetki.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS unaccent;
--> statement-breakpoint

CREATE FUNCTION vefa_degismez() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% tablosu değiştirilemez (%)', TG_TABLE_NAME, TG_OP;
END $$;
--> statement-breakpoint
CREATE TRIGGER audit_log_degismez BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION vefa_degismez();
--> statement-breakpoint
CREATE TRIGGER raw_document_degismez BEFORE UPDATE OR DELETE OR TRUNCATE ON raw_document
  FOR EACH STATEMENT EXECUTE FUNCTION vefa_degismez();
--> statement-breakpoint
CREATE TRIGGER raw_record_degismez BEFORE UPDATE OR DELETE OR TRUNCATE ON raw_record
  FOR EACH STATEMENT EXECUTE FUNCTION vefa_degismez();
--> statement-breakpoint

-- İddianın içeriği değişmez; yalnız karar ve (birleştirmede) kişi değişir.
CREATE FUNCTION vefa_claim_koru() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.id, NEW.field, NEW.value, NEW.raw_record_id, NEW.quote, NEW.created_at)
     IS DISTINCT FROM (OLD.id, OLD.field, OLD.value, OLD.raw_record_id, OLD.quote, OLD.created_at) THEN
    RAISE EXCEPTION 'İddianın içeriği değiştirilemez';
  END IF;
  IF OLD.status = 'kabul' AND NEW.status <> 'kabul'
     AND EXISTS (SELECT 1 FROM published_field p WHERE p.claim_id = OLD.id) THEN
    RAISE EXCEPTION 'Yayındaki iddianın kabulü geri alınamaz; önce yayından çıkar';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER claim_koru BEFORE UPDATE ON claim FOR EACH ROW EXECUTE FUNCTION vefa_claim_koru();
--> statement-breakpoint
CREATE TRIGGER claim_silinmez BEFORE DELETE OR TRUNCATE ON claim
  FOR EACH STATEMENT EXECUTE FUNCTION vefa_degismez();
--> statement-breakpoint

-- Yayına yalnız onaylı iddia girer. Satır kilidi, eşzamanlı ret ile yarışı önler.
CREATE FUNCTION vefa_yayin_koru() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  d decision;
BEGIN
  SELECT status INTO d FROM claim WHERE id = NEW.claim_id FOR UPDATE;
  IF d IS DISTINCT FROM 'kabul' THEN
    RAISE EXCEPTION 'Onaylanmamış iddia yayınlanamaz';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER published_field_koru BEFORE INSERT OR UPDATE ON published_field
  FOR EACH ROW EXECUTE FUNCTION vefa_yayin_koru();
--> statement-breakpoint

-- Denetim kaydı. contribution bilerek dışarıda: başvuru verisi süresi dolunca tamamen silinebilmeli.
CREATE FUNCTION vefa_denetle() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  INSERT INTO audit_log (actor, action, entity, old, new) VALUES (
    coalesce(nullif(current_setting('vefa.actor', true), ''), session_user),
    TG_OP,
    TG_TABLE_NAME,
    CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END
  );
  RETURN NULL;
END $$;
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['person', 'claim', 'published_field', 'person_merge', 'match_candidate',
                           'event', 'event_person', 'media', 'named_place', 'release'] LOOP
    EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION vefa_denetle()',
                   t || '_denetle', t);
  END LOOP;
END $$;
--> statement-breakpoint

-- Toplayıcı en az yetkiyle çalışır: ham veri ve bekleyen iddia ekler; onaylayamaz, yayınlayamaz, silemez.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vefa_toplayici') THEN
    CREATE ROLE vefa_toplayici NOLOGIN;
  END IF;
END $$;
--> statement-breakpoint
REVOKE ALL ON SCHEMA public FROM PUBLIC;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO vefa_toplayici;
--> statement-breakpoint
GRANT SELECT ON source, raw_document, raw_record, person, claim, media TO vefa_toplayici;
--> statement-breakpoint
GRANT INSERT ON raw_document, raw_record TO vefa_toplayici;
--> statement-breakpoint
GRANT INSERT (id) ON person TO vefa_toplayici;
--> statement-breakpoint
GRANT INSERT (id, person_id, field, value, raw_record_id, quote) ON claim TO vefa_toplayici;
--> statement-breakpoint
GRANT INSERT (id, person_id, sha256, path, mime, raw_document_id, rights_basis, attribution, publish_after)
  ON media TO vefa_toplayici;
