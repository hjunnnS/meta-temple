CREATE TABLE yeonhwa_entries (
 account_id uuid NOT NULL REFERENCES accounts(id),
 reference_id uuid NOT NULL,
 kind text NOT NULL CHECK (kind IN ('test_charge','offering')),
 delta integer NOT NULL CHECK (delta <> 0),
 package_id text,
 amount_krw integer,
 order_id uuid UNIQUE REFERENCES orders(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (account_id, kind, reference_id),
 CHECK (
  (kind = 'test_charge' AND delta > 0 AND package_id IS NOT NULL AND amount_krw > 0 AND order_id IS NULL)
  OR
  (kind = 'offering' AND delta < 0 AND package_id IS NULL AND amount_krw IS NULL AND order_id IS NOT NULL)
 )
);
ALTER TABLE offers ALTER COLUMN price_krw DROP NOT NULL,
 ADD COLUMN price_yeonhwa integer CHECK (price_yeonhwa > 0),
 ADD CHECK (num_nonnulls(price_krw,price_yeonhwa)=1);
ALTER TABLE reservations ADD COLUMN quoted_yeonhwa integer CHECK (quoted_yeonhwa > 0);
ALTER TABLE orders ADD COLUMN amount_yeonhwa integer CHECK (amount_yeonhwa > 0);
INSERT INTO offers(id,kind,days,price_krw,price_yeonhwa)
SELECT kind||'-yeonhwa-'||days,kind,days,NULL,
 CASE WHEN kind IN ('wish-plaque','candle') THEN smaller ELSE standard END
FROM products CROSS JOIN (VALUES
 (7,7,3),(21,20,7),(49,45,15),(108,95,30),(365,300,90)
) AS terms(days,standard,smaller)
WHERE kind IN ('lantern','votive','memorial','wish-plaque','candle');
