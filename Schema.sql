-- 1. Users Table (Supports 100,000+ users, Audit, Block, Deletion, Persistent Login)
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    uid VARCHAR(128) UNIQUE NOT NULL,
    nickname VARCHAR(60) NOT NULL,
    email VARCHAR(150),
    phone VARCHAR(30),
    avatar_id VARCHAR(50) DEFAULT 'avatar_1',
    m_coins BIGINT DEFAULT 0,
    total_earned_coins BIGINT DEFAULT 0,
    redeemed_coins BIGINT DEFAULT 0,
    referral_code VARCHAR(20) UNIQUE NOT NULL,
    referred_by VARCHAR(20),
    referral_verified BOOLEAN DEFAULT FALSE,
    referral_coins_earned BIGINT DEFAULT 0,
    games_played INT DEFAULT 0,
    ad_revenue_generated NUMERIC(12, 4) DEFAULT 0,
    status VARCHAR(30) DEFAULT 'active', -- active, blocked, deleted
    block_reason TEXT,
    fcm_token TEXT,
    last_active_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_m_coins ON users(m_coins DESC);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_users_last_active ON users(last_active_at);

-- 2. House M Coins Double-Entry Reserve Ledger (Starts at 100,000)
CREATE TABLE IF NOT EXISTS house_ledger (
    id SERIAL PRIMARY KEY,
    entry_type VARCHAR(40) NOT NULL, -- topup, adjustment, gameplay_outflow, referral_outflow, redeem_inflow
    amount BIGINT NOT NULL,
    balance_after BIGINT NOT NULL,
    user_uid VARCHAR(128),
    note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Voucher Brands (6 Default Editable + Add-on)
CREATE TABLE IF NOT EXISTS voucher_brands (
    id SERIAL PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    logo_url TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    sort_order INT DEFAULT 0
);

-- 4. Voucher Tiers (6 Default ₹100 - ₹10,000 Editable + Add-on)
CREATE TABLE IF NOT EXISTS voucher_tiers (
    id SERIAL PRIMARY KEY,
    tier_number INT NOT NULL,
    title VARCHAR(80) NOT NULL,
    rupee_value NUMERIC(10, 2) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE
);

-- 5. Voucher Redemption Requests (+7 Days IST Verification Queue)
CREATE TABLE IF NOT EXISTS redeem_requests (
    id SERIAL PRIMARY KEY,
    user_uid VARCHAR(128) NOT NULL,
    nickname VARCHAR(60) NOT NULL,
    brand_name VARCHAR(80) NOT NULL,
    tier_title VARCHAR(80) NOT NULL,
    rupee_value NUMERIC(10, 2) NOT NULL,
    coins_deducted BIGINT NOT NULL,
    status VARCHAR(30) DEFAULT 'pending', -- pending, approved, rejected
    gift_code TEXT,
    gift_pdf_url TEXT,
    unlock_at_ist TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Daily Redeemed Coins & Ad Revenue Metrics
CREATE TABLE IF NOT EXISTS daily_metrics (
    metric_date DATE PRIMARY KEY,
    impressions BIGINT DEFAULT 0,
    blank_ads BIGINT DEFAULT 0,
    ad_revenue_inr NUMERIC(12, 4) DEFAULT 0,
    live_ecpm_inr NUMERIC(10, 2) DEFAULT 100.00,
    coins_redeemed BIGINT DEFAULT 0,
    vouchers_value_inr NUMERIC(12, 2) DEFAULT 0
);

-- 7. Ad Networks & Mediation Config
CREATE TABLE IF NOT EXISTS ad_networks (
    id SERIAL PRIMARY KEY,
    network_name VARCHAR(60) NOT NULL,
    app_id TEXT,
    banner_id TEXT,
    interstitial_id TEXT,
    rewarded_id TEXT,
    priority INT DEFAULT 1,
    is_active BOOLEAN DEFAULT TRUE
);

-- 8. App & Admin Config (Single Row)
CREATE TABLE IF NOT EXISTS app_config (
    id INT PRIMARY KEY DEFAULT 1,
    house_reserve_coins BIGINT DEFAULT 100000,
    coins_per_line INT DEFAULT 10,
    referral_bonus_coins INT DEFAULT 25,
    fallback_ecpm_inr NUMERIC(10, 2) DEFAULT 100.00,
    owner_share_pct NUMERIC(5, 2) DEFAULT 60.00,
    base_user_pct NUMERIC(5, 2) DEFAULT 35.00,
    skill_user_pct NUMERIC(5, 2) DEFAULT 5.00,
    ad_entry_sec INT DEFAULT 15,
    ad_reveal_sec INT DEFAULT 30,
    ad_retry_sec INT DEFAULT 15,
    ad_banner_refresh_sec INT DEFAULT 30,
    winner_popup_enabled BOOLEAN DEFAULT TRUE,
    winner_popup_title VARCHAR(120) DEFAULT 'Recent Verified Winner!',
    winner_popup_caption TEXT DEFAULT '100% Free-to-Play E-Gift Voucher Delivered!',
    winner_proof_image_url TEXT DEFAULT '',
    inactive_push_template TEXT DEFAULT '🔥 We miss you! Come back and keep blasting blocks to unlock your next E-Gift Voucher!'
);

-- Seed Default Config, Brands, Tiers & Ad Networks
INSERT INTO app_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

INSERT INTO house_ledger (entry_type, amount, balance_after, note)
SELECT 'topup', 100000, 100000, 'Initial House Reserve Pool'
WHERE NOT EXISTS (SELECT 1 FROM house_ledger);

INSERT INTO voucher_brands (name, logo_url, sort_order) VALUES
('Amazon Pay', 'https://clearbit.com', 1),
('Flipkart', 'https://clearbit.com', 2),
('Blinkit', 'https://clearbit.com', 3),
('Zepto', 'https://clearbit.com', 4),
('Zomato', 'https://clearbit.com', 5),
('District', 'https://clearbit.com', 6)
ON CONFLICT DO NOTHING;

INSERT INTO voucher_tiers (tier_number, title, rupee_value) VALUES
(1, 'E-Gift Voucher 1', 100),
(2, 'E-Gift Voucher 2', 250),
(3, 'E-Gift Voucher 3', 500),
(4, 'E-Gift Voucher 4', 1500),
(5, 'E-Gift Voucher 5', 5000),
(6, 'E-Gift Voucher 6', 10000)
ON CONFLICT DO NOTHING;

INSERT INTO ad_networks (network_name, priority) VALUES
('Google AdMob', 1),
('Unity Ads', 2),
('AppLovin', 3),
('Meta Audience Network', 4)
ON CONFLICT DO NOTHING;
