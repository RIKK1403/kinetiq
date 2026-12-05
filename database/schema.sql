-- ============================================================
-- KINETIQ — Struktur Database (PostgreSQL 14+)
-- Diturunkan dari src/types.ts, src/data/initialData.ts, server.ts
-- Catatan: kolom turunan (relativeTime, slaText, readinessBadge,
-- initials, status kesiapan) TIDAK disimpan; dihitung di aplikasi.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()

-- ---------- ENUM ----------
CREATE TYPE user_role          AS ENUM ('pelatih', 'atlet', 'admin');
CREATE TYPE readiness_status   AS ENUM ('optimal', 'moderat', 'berisiko');
CREATE TYPE day_key            AS ENUM ('senin','selasa','rabu','kamis','jumat','sabtu','minggu');
CREATE TYPE intensity_level    AS ENUM ('Intensitas Tinggi','Intensitas Sedang','Intensitas Rendah','Pemulihan Penuh');
CREATE TYPE adaptation_choice  AS ENUM ('pending','accepted','kept_original');
CREATE TYPE ticket_category    AS ENUM ('Bug','Permintaan Fitur','Pertanyaan','Masalah Akun','Sinkronisasi Perangkat');
CREATE TYPE ticket_priority    AS ENUM ('Rendah','Sedang','Tinggi','Kritis');
CREATE TYPE ticket_status      AS ENUM ('Baru','Dalam Antrian','Diproses','Menunggu Pengguna','Selesai');
CREATE TYPE message_sender     AS ENUM ('user','agent');
CREATE TYPE attachment_type    AS ENUM ('image','document');
CREATE TYPE device_brand       AS ENUM ('garmin','polar','lainnya');

-- ============================================================
-- 1. AKUN & AUTH
-- ============================================================
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,      -- admin memakai username di kolom ini
  password_salt VARCHAR(64)  NOT NULL,             -- scrypt salt (hex)
  password_hash VARCHAR(256) NOT NULL,             -- scrypt hash (hex)
  role          user_role    NOT NULL,
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);

-- Pengganti Set<revokedTokens> di memori server (logout)
CREATE TABLE revoked_tokens (
  token_hash CHAR(64)    PRIMARY KEY,              -- SHA-256 dari token
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_revoked_tokens_exp ON revoked_tokens(expires_at);

-- ============================================================
-- 2. PROFIL, PREFERENSI, PERANGKAT
-- ============================================================
CREATE TABLE profiles (
  user_id                 UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  role_title              VARCHAR(100),
  handle                  VARCHAR(50) UNIQUE,
  status_label            VARCHAR(50),
  vo2_max                 NUMERIC(4,1),
  resting_hr              SMALLINT,
  baseline_hrv            SMALLINT,
  weekly_distance_target  NUMERIC(6,1),            -- km
  sleep_duration_target   NUMERIC(3,1),            -- jam
  max_hr                  SMALLINT,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE user_preferences (
  user_id                  UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  auto_adapt_plan          BOOLEAN NOT NULL DEFAULT TRUE,
  acwr_risk_alert          BOOLEAN NOT NULL DEFAULT TRUE,
  share_telemetry_coach    BOOLEAN NOT NULL DEFAULT TRUE,
  daily_recovery_reminder  BOOLEAN NOT NULL DEFAULT TRUE,
  theme                    VARCHAR(5) NOT NULL DEFAULT 'light' CHECK (theme IN ('light','dark'))
);

CREATE TABLE devices (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  brand        device_brand NOT NULL,
  model        VARCHAR(80),
  status_label VARCHAR(80),
  battery_pct  SMALLINT CHECK (battery_pct BETWEEN 0 AND 100),
  last_sync_at TIMESTAMPTZ
);
CREATE INDEX idx_devices_user ON devices(user_id);

-- ============================================================
-- 3. ATLET & TELEMETRI
-- ============================================================
CREATE TABLE athletes (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,   -- akun atlet (opsional)
  coach_id   UUID NOT NULL REFERENCES users(id),                    -- pelatih pemilik
  name       VARCHAR(100) NOT NULL,
  sport      VARCHAR(60)  NOT NULL,
  pinned     BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_athletes_coach ON athletes(coach_id);

-- Satu baris per atlet per hari (readiness, HRV, RHR, ACWR)
CREATE TABLE athlete_daily_metrics (
  athlete_id     UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  metric_date    DATE NOT NULL,
  readiness      SMALLINT NOT NULL CHECK (readiness BETWEEN 0 AND 100),
  status         readiness_status NOT NULL,
  acwr           NUMERIC(3,2) NOT NULL,
  hrv_ms         SMALLINT,
  rhr_bpm        SMALLINT,
  doms_level     SMALLINT CHECK (doms_level BETWEEN 1 AND 5),  -- grafik DOMS 7 hari
  last_session   VARCHAR(100),
  acwr_reduction_applied BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (athlete_id, metric_date)
);

-- ============================================================
-- 4. RENCANA LATIHAN & PEMULIHAN
-- ============================================================
CREATE TABLE training_sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id      UUID NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  session_date    DATE NOT NULL,
  day             day_key NOT NULL,
  title           VARCHAR(100) NOT NULL,
  duration_min    SMALLINT NOT NULL CHECK (duration_min > 0),
  icon            VARCHAR(50),                 -- nama Material Symbol
  intensity       intensity_level NOT NULL,
  readiness_pct   SMALLINT,                    -- basis "Kesiapan 88%"
  has_warning     BOOLEAN NOT NULL DEFAULT FALSE,
  warning_message TEXT,
  adaptation      adaptation_choice NOT NULL DEFAULT 'pending',
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sessions_athlete_date ON training_sessions(athlete_id, session_date);

CREATE TABLE recovery_items (                  -- master checklist
  id       SMALLSERIAL PRIMARY KEY,
  code     VARCHAR(30) UNIQUE NOT NULL,        -- hidrasi, nutrisi, peregangan, tidur-siang, mobilitas
  label    VARCHAR(100) NOT NULL,
  subtitle VARCHAR(200),
  icon     VARCHAR(50)
);

CREATE TABLE recovery_checks (
  athlete_id  UUID     NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  item_id     SMALLINT NOT NULL REFERENCES recovery_items(id),
  check_date  DATE     NOT NULL,
  checked     BOOLEAN  NOT NULL DEFAULT FALSE,
  PRIMARY KEY (athlete_id, item_id, check_date)
);

-- ============================================================
-- 5. SERVICE DESK
-- ============================================================
CREATE TABLE support_agents (
  id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  name    VARCHAR(100) NOT NULL,               -- "Arif", "Maya", "Budi"
  level   VARCHAR(30)  NOT NULL                -- Support L1 / L2 / Tech Lead
);

CREATE SEQUENCE ticket_number_seq START 1;     -- KNQ-0001, KNQ-0002, ...

CREATE TABLE tickets (
  id             VARCHAR(12) PRIMARY KEY
                 DEFAULT ('KNQ-' || lpad(nextval('ticket_number_seq')::text, 4, '0')),
  title          VARCHAR(200) NOT NULL,
  category       ticket_category NOT NULL,
  priority       ticket_priority NOT NULL DEFAULT 'Sedang',
  status         ticket_status   NOT NULL DEFAULT 'Baru',
  created_by     UUID NOT NULL REFERENCES users(id),
  assigned_to    UUID REFERENCES support_agents(id),
  description    TEXT NOT NULL,
  bug_steps      TEXT,
  device_info    VARCHAR(200),
  telemetry_consent BOOLEAN NOT NULL DEFAULT FALSE,
  internal_note  TEXT,
  sla_due_at     TIMESTAMPTZ,                  -- "sisa 4j 00m" dihitung dari kolom ini
  sla_breached   BOOLEAN NOT NULL DEFAULT FALSE,
  rating         SMALLINT CHECK (rating BETWEEN 1 AND 5),
  rating_comment TEXT,
  is_closed      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at      TIMESTAMPTZ
);
CREATE INDEX idx_tickets_status   ON tickets(status);
CREATE INDEX idx_tickets_creator  ON tickets(created_by);
CREATE INDEX idx_tickets_assignee ON tickets(assigned_to);

CREATE TABLE ticket_messages (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id      VARCHAR(12) NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  sender         message_sender NOT NULL,
  sender_user_id UUID REFERENCES users(id),
  body           TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_messages_ticket ON ticket_messages(ticket_id, created_at);

-- Screenshot tiket (message_id NULL) atau lampiran balasan (message_id terisi)
CREATE TABLE ticket_attachments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id   VARCHAR(12) NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  message_id  UUID REFERENCES ticket_messages(id) ON DELETE CASCADE,
  file_name   VARCHAR(200) NOT NULL,
  file_type   attachment_type NOT NULL,
  storage_url TEXT NOT NULL
);

-- Audit perubahan status/prioritas/penugasan
CREATE TABLE ticket_history (
  id         BIGSERIAL PRIMARY KEY,
  ticket_id  VARCHAR(12) NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  changed_by UUID REFERENCES users(id),
  field      VARCHAR(30) NOT NULL,             -- status | priority | assigned_to
  old_value  VARCHAR(100),
  new_value  VARCHAR(100),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_ticket_history ON ticket_history(ticket_id, changed_at);

-- ============================================================
-- DATA AWAL (master checklist pemulihan)
-- ============================================================
INSERT INTO recovery_items (code, label, subtitle, icon) VALUES
  ('hidrasi','Hidrasi','Minum cairan setelah latihan','water_drop'),
  ('nutrisi','Nutrisi','Protein & karbohidrat pemulihan','restaurant'),
  ('peregangan','Peregangan','Peregangan statis ringan','self_improvement'),
  ('tidur-siang','Tidur Siang','Istirahat singkat','bedtime'),
  ('mobilitas','Mobilitas','Latihan mobilitas sendi','accessibility_new');
