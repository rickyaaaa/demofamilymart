CREATE TABLE IF NOT EXISTS fm_workspace (
  id TINYINT UNSIGNED PRIMARY KEY,
  revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
  settings JSON NOT NULL,
  rate_limits JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO fm_workspace (id, settings, rate_limits) VALUES (1, '{}', '{}');

CREATE TABLE IF NOT EXISTS fm_staff (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(190) NOT NULL UNIQUE,
  name VARCHAR(180) NOT NULL,
  role ENUM('Admin','Presenter','Viewer') NOT NULL,
  password_hash VARCHAR(192) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fm_password_resets (
  token CHAR(64) PRIMARY KEY,
  staff_id CHAR(36) NOT NULL,
  expires_at BIGINT UNSIGNED NOT NULL,
  INDEX fm_reset_expiry(expires_at),
  INDEX fm_reset_staff(staff_id),
  FOREIGN KEY (staff_id) REFERENCES fm_staff(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fm_stores (
  id VARCHAR(100) PRIMARY KEY,
  store_code VARCHAR(35) NOT NULL UNIQUE,
  document JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fm_sponsors (
  id VARCHAR(100) PRIMARY KEY,
  document JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fm_campaigns (
  id VARCHAR(100) PRIMARY KEY,
  sponsor_id VARCHAR(100) NOT NULL,
  document JSON NOT NULL,
  FOREIGN KEY (sponsor_id) REFERENCES fm_sponsors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fm_customer_sessions (
  id VARCHAR(100) PRIMARY KEY,
  store_id VARCHAR(100) NOT NULL,
  campaign_id VARCHAR(100) NULL,
  opened_at VARCHAR(30) NOT NULL,
  attempt_visitor CHAR(64) NULL,
  document JSON NOT NULL,
  UNIQUE KEY fm_one_attempt_per_visitor(campaign_id, attempt_visitor),
  INDEX fm_sessions_store_time(store_id, opened_at),
  FOREIGN KEY (store_id) REFERENCES fm_stores(id),
  FOREIGN KEY (campaign_id) REFERENCES fm_campaigns(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fm_vouchers (
  id VARCHAR(100) PRIMARY KEY,
  voucher_code VARCHAR(40) NOT NULL UNIQUE,
  session_id VARCHAR(100) NOT NULL UNIQUE,
  campaign_id VARCHAR(100) NOT NULL,
  voucher_status ENUM('Available','Claimed','Redeemed','Cancelled') NOT NULL,
  issued_at VARCHAR(30) NOT NULL,
  document JSON NOT NULL,
  FOREIGN KEY (session_id) REFERENCES fm_customer_sessions(id),
  FOREIGN KEY (campaign_id) REFERENCES fm_campaigns(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fm_analytics_events (
  id VARCHAR(160) PRIMARY KEY,
  session_id VARCHAR(100) NOT NULL,
  store_id VARCHAR(100) NOT NULL,
  campaign_id VARCHAR(100) NULL,
  occurred_at VARCHAR(30) NOT NULL,
  document JSON NOT NULL,
  INDEX fm_analytics_store_time(store_id, occurred_at),
  INDEX fm_analytics_campaign_time(campaign_id, occurred_at),
  FOREIGN KEY (session_id) REFERENCES fm_customer_sessions(id),
  FOREIGN KEY (store_id) REFERENCES fm_stores(id),
  FOREIGN KEY (campaign_id) REFERENCES fm_campaigns(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fm_historical_daily (
  id VARCHAR(160) PRIMARY KEY,
  store_id VARCHAR(100) NOT NULL,
  sample_date DATE NOT NULL,
  document JSON NOT NULL,
  INDEX fm_history_store_date(store_id, sample_date),
  FOREIGN KEY (store_id) REFERENCES fm_stores(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fm_campaign_assets (
  id VARCHAR(100) PRIMARY KEY,
  document JSON NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fm_media (
  filename VARCHAR(100) PRIMARY KEY,
  content_type VARCHAR(40) NOT NULL,
  media LONGBLOB NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fm_audit_logs (
  id VARCHAR(100) PRIMARY KEY,
  occurred_at VARCHAR(30) NOT NULL,
  document JSON NOT NULL,
  INDEX fm_audit_log_time(occurred_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
