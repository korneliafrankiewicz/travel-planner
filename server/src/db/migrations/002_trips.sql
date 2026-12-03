-- Trips and their stops, owned by a user.
--
-- The app works offline and syncs later, so:
--  * the app makes the ids (uuid) and the server keeps them;
--  * `updated_at` is when the person made the change (the app's clock, never later than the
--    server's), and the newest change wins;
--  * `synced_at` is when the server stored the change. The app asks for what changed since the
--    last `synced_at` it saw;
--  * a deleted row stays as a tombstone (`deleted_at`), so the deletion reaches the other
--    devices too.

CREATE TABLE trips (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title text NOT NULL,
  destination text NOT NULL,
  notes text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  updated_at timestamptz NOT NULL,
  synced_at timestamptz NOT NULL,
  deleted_at timestamptz,
  CONSTRAINT trips_dates_in_order CHECK (end_date >= start_date),
  CONSTRAINT trips_title_length CHECK (char_length(title) BETWEEN 1 AND 120),
  CONSTRAINT trips_destination_length CHECK (char_length(destination) <= 200),
  CONSTRAINT trips_notes_length CHECK (char_length(notes) <= 2000)
);

CREATE INDEX trips_user_synced_idx ON trips (user_id, synced_at);

CREATE TABLE stops (
  id uuid PRIMARY KEY,
  trip_id uuid NOT NULL REFERENCES trips (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  date date NOT NULL,
  type text NOT NULL,
  title text NOT NULL,
  start_time text NOT NULL,
  duration_min integer NOT NULL,
  notes text NOT NULL,
  url text NOT NULL,
  latitude double precision,
  longitude double precision,
  updated_at timestamptz NOT NULL,
  synced_at timestamptz NOT NULL,
  deleted_at timestamptz,
  CONSTRAINT stops_type_known CHECK (type IN ('lodging', 'meal', 'attraction', 'other')),
  CONSTRAINT stops_title_length CHECK (char_length(title) BETWEEN 1 AND 120),
  CONSTRAINT stops_start_time_format CHECK (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  CONSTRAINT stops_duration_range CHECK (duration_min BETWEEN 0 AND 1440),
  CONSTRAINT stops_notes_length CHECK (char_length(notes) <= 2000),
  CONSTRAINT stops_url_https CHECK (url = '' OR (url ~* '^https://[^[:space:]]+$' AND char_length(url) <= 2000)),
  -- A place has both coordinates or neither.
  CONSTRAINT stops_place_complete CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CONSTRAINT stops_latitude_range CHECK (latitude BETWEEN -90 AND 90),
  CONSTRAINT stops_longitude_range CHECK (longitude BETWEEN -180 AND 180)
);

CREATE INDEX stops_trip_idx ON stops (trip_id);
CREATE INDEX stops_user_synced_idx ON stops (user_id, synced_at);
