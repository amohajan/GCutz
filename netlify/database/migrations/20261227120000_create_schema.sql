CREATE TABLE chairs (
  id smallint PRIMARY KEY CHECK (id > 0)
);
INSERT INTO chairs (id) SELECT generate_series(1, 9);

CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  chair_id smallint NOT NULL REFERENCES chairs (id),
  -- 'blocked' is the owner taking a chair out of service
  plan text NOT NULL CHECK (plan IN ('hourly', 'half_day', 'full_day', 'weekly', 'monthly', 'blocked')),
  during tstzrange NOT NULL CHECK (
    NOT isempty(during) AND NOT lower_inf(during) AND NOT upper_inf(during)
    AND lower_inc(during) AND NOT upper_inc(during)
  ),
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,

  -- The clash guard. Postgres refuses any confirmed booking that overlaps another
  -- confirmed booking on the same chair, even when two requests land at the same
  -- instant. chair_id is wrapped in a range so no extension is needed.
  CONSTRAINT no_double_booking EXCLUDE USING gist (
    int4range(chair_id::integer, chair_id::integer, '[]') WITH &&,
    during WITH &&
  ) WHERE (status = 'confirmed')
);
CREATE INDEX bookings_during_idx ON bookings USING gist (during);

CREATE TABLE products (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  size text NOT NULL DEFAULT '',
  price_cents integer NOT NULL CHECK (price_cents > 0),
  stock integer NOT NULL CHECK (stock >= 0),
  sort smallint NOT NULL DEFAULT 0
);

CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  total_cents integer NOT NULL CHECK (total_cents >= 0),
  status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved', 'picked_up', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
  order_id uuid NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES products (id),
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price_cents integer NOT NULL,
  PRIMARY KEY (order_id, product_id)
);

CREATE TABLE inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  message text NOT NULL,
  handled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
