-- FishMap India Database Schema
-- Compatible with PostgreSQL 13+ and PostGIS / PGlite

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  avatar_url TEXT,
  role VARCHAR(20) NOT NULL DEFAULT 'user', -- 'user', 'admin', 'moderator'
  location VARCHAR(100),
  bio TEXT,
  score INTEGER NOT NULL DEFAULT 0,
  rank_badge VARCHAR(50) NOT NULL DEFAULT 'Explorer',
  status VARCHAR(20) NOT NULL DEFAULT 'active', -- 'active', 'suspended', 'banned'
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_score ON users(score DESC);

CREATE TABLE IF NOT EXISTS fish_species (
  id TEXT PRIMARY KEY,
  species_id VARCHAR(50) UNIQUE NOT NULL,
  scientific_name VARCHAR(150) NOT NULL,
  common_name VARCHAR(150) NOT NULL,
  genus VARCHAR(100),
  family VARCHAR(100),
  order_name VARCHAR(100),
  class_name VARCHAR(100) DEFAULT 'Actinopterygii',
  phylum VARCHAR(100) DEFAULT 'Chordata',
  water_type VARCHAR(50) DEFAULT 'Freshwater',
  habitat TEXT,
  preferred_habitat TEXT,
  native_status VARCHAR(50) DEFAULT 'Native',
  endemic_status VARCHAR(50),
  introduced_status VARCHAR(50),
  invasive_status VARCHAR(50),
  conservation_status VARCHAR(50) DEFAULT 'Least Concern (LC)',
  identification_summary TEXT,
  typical_size VARCHAR(50),
  maximum_size VARCHAR(50),
  fishing_relevance VARCHAR(100) DEFAULT 'Sport & Food',
  commonly_reported_by_anglers VARCHAR(50),
  suitable_for_fishing_spot_database VARCHAR(50),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fish_species_active ON fish_species(is_active);
CREATE INDEX IF NOT EXISTS idx_fish_species_common_name ON fish_species(common_name);
CREATE INDEX IF NOT EXISTS idx_fish_species_scientific ON fish_species(scientific_name);
CREATE INDEX IF NOT EXISTS idx_fish_species_genus ON fish_species(genus);
CREATE INDEX IF NOT EXISTS idx_fish_species_family ON fish_species(family);

CREATE TABLE IF NOT EXISTS fish_species_names (
  id TEXT PRIMARY KEY,
  species_id VARCHAR(50) NOT NULL REFERENCES fish_species(species_id) ON DELETE CASCADE,
  language VARCHAR(50) NOT NULL,
  name VARCHAR(150) NOT NULL,
  name_type VARCHAR(50) NOT NULL DEFAULT 'local' -- 'common', 'local', 'regional', 'alternate', 'synonym'
);

CREATE INDEX IF NOT EXISTS idx_species_names_species_id ON fish_species_names(species_id);
CREATE INDEX IF NOT EXISTS idx_species_names_name ON fish_species_names(name);

CREATE TABLE IF NOT EXISTS fish_species_distribution (
  id TEXT PRIMARY KEY,
  species_id VARCHAR(50) NOT NULL REFERENCES fish_species(species_id) ON DELETE CASCADE,
  state VARCHAR(100),
  union_territory VARCHAR(100),
  region VARCHAR(100),
  basin VARCHAR(100),
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_species_dist_species_id ON fish_species_distribution(species_id);

CREATE TABLE IF NOT EXISTS fish_species_synonyms (
  id TEXT PRIMARY KEY,
  species_id VARCHAR(50) NOT NULL REFERENCES fish_species(species_id) ON DELETE CASCADE,
  synonym VARCHAR(150) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_species_synonyms_species_id ON fish_species_synonyms(species_id);
CREATE INDEX IF NOT EXISTS idx_species_synonyms_synonym ON fish_species_synonyms(synonym);

CREATE TABLE IF NOT EXISTS fish_species_sources (
  id TEXT PRIMARY KEY,
  species_id VARCHAR(50) NOT NULL REFERENCES fish_species(species_id) ON DELETE CASCADE,
  source_name VARCHAR(255),
  source_url TEXT,
  source_type VARCHAR(50),
  verification_date VARCHAR(50),
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_species_sources_species_id ON fish_species_sources(species_id);

CREATE TABLE IF NOT EXISTS fish_species_images (
  id TEXT PRIMARY KEY,
  species_id VARCHAR(50) NOT NULL REFERENCES fish_species(species_id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  image_type VARCHAR(50) DEFAULT 'photo',
  source VARCHAR(255),
  photographer VARCHAR(255),
  license VARCHAR(100),
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_species_images_species_id ON fish_species_images(species_id);

CREATE TABLE IF NOT EXISTS fishing_spots (
  id TEXT PRIMARY KEY,
  slug VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(200) NOT NULL,
  description TEXT,
  water_body_type VARCHAR(50) NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  state VARCHAR(100),
  district VARCHAR(100),
  status VARCHAR(30) NOT NULL DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'changes_requested', 'hidden'
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  approved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMP WITH TIME ZONE,
  rejection_reason TEXT,
  admin_note TEXT,
  cover_image_url TEXT,
  images TEXT[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fishing_spots_status ON fishing_spots(status);
CREATE INDEX IF NOT EXISTS idx_fishing_spots_created_by ON fishing_spots(created_by);
CREATE INDEX IF NOT EXISTS idx_fishing_spots_lat_lng ON fishing_spots(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_fishing_spots_water_body ON fishing_spots(water_body_type);
CREATE INDEX IF NOT EXISTS idx_fishing_spots_state ON fishing_spots(state);
CREATE INDEX IF NOT EXISTS idx_fishing_spots_district ON fishing_spots(district);

CREATE TABLE IF NOT EXISTS spot_species (
  id TEXT PRIMARY KEY,
  spot_id TEXT NOT NULL REFERENCES fishing_spots(id) ON DELETE CASCADE,
  species_id VARCHAR(50) NOT NULL REFERENCES fish_species(species_id) ON DELETE CASCADE,
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'verified',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_spot_species UNIQUE (spot_id, species_id)
);

CREATE INDEX IF NOT EXISTS idx_spot_species_spot ON spot_species(spot_id);
CREATE INDEX IF NOT EXISTS idx_spot_species_species ON spot_species(species_id);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  spot_id TEXT NOT NULL REFERENCES fishing_spots(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  images TEXT[] DEFAULT '{}',
  status VARCHAR(30) NOT NULL DEFAULT 'approved', -- 'approved', 'reported', 'hidden'
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_user_spot_review UNIQUE (user_id, spot_id)
);

CREATE INDEX IF NOT EXISTS idx_reviews_spot ON reviews(spot_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user ON reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(status);

CREATE TABLE IF NOT EXISTS saved_spots (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  spot_id TEXT NOT NULL REFERENCES fishing_spots(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_user_saved_spot UNIQUE (user_id, spot_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_spots_user ON saved_spots(user_id);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  target_type VARCHAR(30) NOT NULL, -- 'spot', 'review', 'species', 'user'
  target_id TEXT NOT NULL,
  reported_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  reason_type VARCHAR(100) NOT NULL, -- 'wrong_location', 'wrong_species', 'duplicate', 'inappropriate', 'prohibited', 'incorrect_info', 'other'
  description TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'pending', -- 'pending', 'resolved', 'dismissed'
  admin_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_target ON reports(target_type, target_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  actor_name VARCHAR(100),
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id TEXT NOT NULL,
  details TEXT,
  previous_value TEXT,
  new_value TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

CREATE TABLE IF NOT EXISTS user_contributions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action_type VARCHAR(50) NOT NULL,
  points INTEGER NOT NULL,
  entity_type VARCHAR(50),
  entity_id TEXT,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_contributions_user ON user_contributions(user_id);

-- Email OTP codes for signup verification (one-time, hashed, 10-min expiry)
CREATE TABLE IF NOT EXISTS email_otps (
  id TEXT PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  code_hash TEXT NOT NULL,
  purpose VARCHAR(20) NOT NULL DEFAULT 'signup',
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  verified_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_otps_email ON email_otps(email);
CREATE INDEX IF NOT EXISTS idx_email_otps_expires ON email_otps(expires_at);

-- Rate limiting counters (login brute-force protection, etc.)
-- One row per key, e.g. `login:account:<email>` or `login:ip:<ip>`.
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_start TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  locked_until TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_locked ON rate_limits(locked_until);

-- Upload log (per-user upload quota: hourly count, total files, total size)
CREATE TABLE IF NOT EXISTS upload_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_upload_logs_user ON upload_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_upload_logs_created ON upload_logs(created_at);
