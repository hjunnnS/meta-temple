CREATE OR REPLACE VIEW public_offerings AS
 SELECT i.id, s.kind,
   CASE WHEN o.inscription->>'tag'='true' AND
        (o.inscription->>'public'='true' OR o.inscription->>'nameConsent'='true')
        THEN o.inscription->>'name' END AS name,
   CASE WHEN o.inscription->>'public'='true' THEN o.inscription->>'text' END AS text
 FROM installations i JOIN orders o ON i.order_id=o.id JOIN slots s ON s.id=i.slot_id
 WHERE NOT i.hidden AND i.removed_at IS NULL AND i.starts_at<=now() AND i.ends_at>now()
   AND (o.inscription->>'public'='true' OR o.inscription->>'nameConsent'='true');
