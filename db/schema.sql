CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  username VARCHAR(60) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin','corregedoria','atendente')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS cases (
  id BIGSERIAL PRIMARY KEY,
  protocol VARCHAR(24) UNIQUE NOT NULL,
  category VARCHAR(24) NOT NULL CHECK (category IN ('denuncia','ocorrencia','corregedoria')),
  anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  reporter_name VARCHAR(120),
  reporter_contact VARCHAR(160),
  subject VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  involved VARCHAR(500),
  occurred_at VARCHAR(80),
  location VARCHAR(180),
  status VARCHAR(24) NOT NULL DEFAULT 'recebido',
  priority VARCHAR(16) NOT NULL DEFAULT 'normal',
  assigned_to BIGINT REFERENCES users(id),
  public_reply TEXT,
  internal_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id),
  case_id BIGINT REFERENCES cases(id),
  action VARCHAR(80) NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cases_created ON cases(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cases_status ON cases(status);

CREATE TABLE IF NOT EXISTS applications (
  id BIGSERIAL PRIMARY KEY,
  protocol VARCHAR(32) UNIQUE NOT NULL,
  character_name VARCHAR(100) NOT NULL,
  game_id VARCHAR(40) NOT NULL,
  character_age SMALLINT NOT NULL CHECK (character_age BETWEEN 17 AND 99),
  city_time VARCHAR(40) NOT NULL,
  discord VARCHAR(100) NOT NULL,
  availability VARCHAR(40) NOT NULL,
  experience VARCHAR(100) NOT NULL,
  motivation TEXT NOT NULL,
  rp_experience TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'recebida' CHECK (status IN ('recebida','em_analise','convocado_taf','aprovado_taf','entrevista','aprovado','reprovado')),
  staff_message VARCHAR(1200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_applications_created ON applications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);


ALTER TABLE applications ADD COLUMN IF NOT EXISTS character_job VARCHAR(100);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS prior_org VARCHAR(160);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS rp_hours VARCHAR(60);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS desired_sector VARCHAR(80);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS character_bio TEXT;
CREATE TABLE IF NOT EXISTS exam_attempts (
 id BIGSERIAL PRIMARY KEY,
 application_id BIGINT UNIQUE NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
 score SMALLINT NOT NULL CHECK (score BETWEEN 0 AND 30),
 passed BOOLEAN NOT NULL,
 answers JSONB NOT NULL,
 submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_score ON exam_attempts(score DESC);


CREATE TABLE IF NOT EXISTS exam_security_events (
 application_id BIGINT PRIMARY KEY REFERENCES applications(id) ON DELETE CASCADE,
 violation_count SMALLINT NOT NULL DEFAULT 0 CHECK (violation_count >= 0),
 last_event_at TIMESTAMPTZ,
 disqualified BOOLEAN NOT NULL DEFAULT FALSE
);


-- Área restrita aos candidatos aprovados na prova escrita.
CREATE TABLE IF NOT EXISTS candidate_accounts (
  id BIGSERIAL PRIMARY KEY,
  application_id BIGINT UNIQUE NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  access_code_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS candidate_announcements (
  id BIGSERIAL PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
  stage VARCHAR(24) NOT NULL CHECK (stage IN ('geral','taf','entrevista','acadepol','documentacao','resultado')),
  event_at TIMESTAMPTZ,
  location VARCHAR(180),
  created_by BIGINT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS candidate_forum_posts (
  id BIGSERIAL PRIMARY KEY,
  application_id BIGINT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  parent_id BIGINT REFERENCES candidate_forum_posts(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 3 AND 2500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_candidate_announcements_date ON candidate_announcements(event_at ASC,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_candidate_forum_posts_date ON candidate_forum_posts(created_at DESC);
