-- Optional, private reporting mirror. Run under an owner role on PostgreSQL 14+.
BEGIN;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA IF NOT EXISTS saathi;
REVOKE ALL ON SCHEMA saathi FROM public;
CREATE TABLE IF NOT EXISTS saathi.stops (
 id text PRIMARY KEY, display_name text NOT NULL, urdu text, area boolean NOT NULL,
 approximate boolean NOT NULL, location geography(point,4326)
);
CREATE INDEX IF NOT EXISTS ss_geo ON saathi.stops USING gist(location);
CREATE TABLE IF NOT EXISTS saathi.routes (
 id text PRIMARY KEY, code text NOT NULL, category text NOT NULL,
 service_status text NOT NULL CHECK(service_status IN ('operational','unverified','suspended')),
 hours text, checked date, confidence text, fare_rule jsonb NOT NULL,
 source_urls jsonb NOT NULL, revision text NOT NULL
);
-- Upgrade the constraint on installations of the first version.
ALTER TABLE saathi.routes DROP CONSTRAINT IF EXISTS routes_service_status_check;
ALTER TABLE saathi.routes ADD CONSTRAINT routes_service_status_check CHECK (service_status IN ('operational','unverified','suspended'));
CREATE TABLE IF NOT EXISTS saathi.route_stops (
 route_id text NOT NULL REFERENCES saathi.routes ON DELETE CASCADE,
 sequence integer NOT NULL CHECK (sequence >= 0),
 stop_id text NOT NULL REFERENCES saathi.stops,
 metres integer NOT NULL CHECK(metres>=0), approximate_next_leg boolean NOT NULL,
 PRIMARY KEY(route_id,sequence)
);
CREATE INDEX IF NOT EXISTS ss_connections ON saathi.route_stops(stop_id);
COMMIT;
