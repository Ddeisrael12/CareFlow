BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE agencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES agencies(id),
  external_subject text NOT NULL,
  roles text[] NOT NULL DEFAULT '{}',
  disabled_at timestamptz,
  UNIQUE (agency_id, external_subject)
);

CREATE TABLE inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES agencies(id),
  first_name text NOT NULL,
  last_name text NOT NULL,
  county text NOT NULL,
  service_interest text NOT NULL,
  source text NOT NULL,
  waiver_status text,
  callback_preference text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','assessment','closed')),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX inquiries_agency_status_idx ON inquiries (agency_id, status, created_at DESC);

CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES agencies(id),
  actor_subject text NOT NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}',
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_agency_time_idx ON audit_events (agency_id, occurred_at DESC);

ALTER TABLE inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY inquiries_tenant ON inquiries USING (agency_id = current_setting('app.agency_id')::uuid) WITH CHECK (agency_id = current_setting('app.agency_id')::uuid);
CREATE POLICY audit_tenant ON audit_events USING (agency_id = current_setting('app.agency_id')::uuid) WITH CHECK (agency_id = current_setting('app.agency_id')::uuid);
COMMIT;
