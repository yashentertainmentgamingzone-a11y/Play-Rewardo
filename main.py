import os
import hmac
import hashlib
import secrets
import math
import smtplib
from email.message import EmailMessage
from datetime import datetime, timedelta, timezone, date
from typing import Optional, List
import asyncpg
import redis.asyncio as aioredis
from fastapi import FastAPI, HTTPException, Header, Depends, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

IST = timezone(timedelta(hours=5, minutes=30))

DATABASE_URL = os.getenv("DATABASE_URL", "")
REDIS_URL = os.getenv("REDIS_URL", "")
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "yashentertainmentgamingzone@gmail.com")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "Admin@2026")
ADMIN_PIN = os.getenv("ADMIN_PIN", "135790")
OFFICIAL_ALERT_EMAIL = os.getenv("OFFICIAL_ALERT_EMAIL", "yashentertainmentgamingzone@gmail.com")
SMTP_HOST = os.getenv("SMTP_HOST", "gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASS = os.getenv("SMTP_PASS", "")
HMAC_SECRET = os.getenv("HMAC_SECRET", "yash_cubegrid_secret_key_2026")
JWT_SECRET = os.getenv("JWT_SECRET", "yash_jwt_secret_2026")

app = FastAPI(title="CubeGrid: Block Puzzle API — Yash Entertainments")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

db_pool: Optional[asyncpg.Pool] = None
redis_client: Optional[aioredis.Redis] = None

def now_ist() -> datetime:
    return datetime.now(IST)

def today_ist() -> date:
    return now_ist().date()

def verify_hmac(payload: str, signature: str) -> bool:
    if not signature:
        return False
    expected = hmac.new(HMAC_SECRET.encode(), payload.encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)

def calculate_target_coins(rupee_value: float, ecpm_inr: float, user_pool_pct: float) -> int:
    effective_ecpm = max(10.0, float(ecpm_inr))
    pool_ratio = max(0.05, float(user_pool_pct) / 100.0)
    scale_factor = 100.0 / effective_ecpm
    raw_coins = (float(rupee_value) * 100.0 * scale_factor) / (pool_ratio / 0.40)
    return max(100, int(math.ceil(raw_coins)))

def send_security_alert_email(attempted_email: str, pin_entered: str, device_info: str):
    if not SMTP_USER or not SMTP_PASS:
        print(f"[SECURITY ALERT] Failed Admin Login Attempt | Email: {attempted_email} | Device: {device_info}")
        return
    try:
        timestamp_ist = now_ist().strftime("%d-%b-%Y %I:%M:%S %p IST")
        msg = EmailMessage()
        msg["Subject"] = "SECURITY ALERT: Failed Owner Admin Login - CubeGrid"
        msg["From"] = SMTP_USER
        msg["To"] = OFFICIAL_ALERT_EMAIL
        msg.set_content(
            f"Warning! Someone failed to log into the PLAYREWARDO Owner Admin Panel.\n\n"
            f"Time (IST): {timestamp_ist}\n"
            f"Entered Email: {attempted_email}\n"
            f"Entered PIN Masked: {'*' * len(pin_entered)}\n"
            f"Device Info: {device_info}\n\n"
            f"If this was not you, review your Render Environment Variables immediately."
        )
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASS)
            server.send_message(msg)
    except Exception as e:
        print(f"[SMTP ERROR] Security alert failed: {e}")

@app.on_event("startup")
async def startup():
    global db_pool, redis_client
    if DATABASE_URL:
        db_pool = await asyncpg.create_pool(DATABASE_URL, min_size=1, max_size=10, statement_cache_size=0)
        if os.path.exists("schema.sql"):
            with open("schema.sql", "r", encoding="utf-8") as f:
                sql_script = f.read()
            async with db_pool.acquire() as conn:
                await conn.execute(sql_script)
    if REDIS_URL:
        redis_client = aioredis.from_url(REDIS_URL, decode_responses=True)

@app.on_event("shutdown")
async def shutdown():
    if db_pool:
        await db_pool.close()
    if redis_client:
        await redis_client.close()

# -------------------- MODELS --------------------
class AuthRequest(BaseModel):
    uid: str
    nickname: str
    email: Optional[str] = None
    phone: Optional[str] = None
    avatar_id: Optional[str] = "avatar_1"
    referred_by: Optional[str] = None
    fcm_token: Optional[str] = None

class RoundSubmitRequest(BaseModel):
    uid: str
    game_mode: str
    lines_cleared: int
    combo_count: int
    level_reached: int
    moves_used: int
    duration_sec: int
    timestamp: int
    signature: str

class AdImpressionRequest(BaseModel):
    uid: Optional[str] = None
    network_name: str
    ad_type: str
    revenue_inr: float = 0.0
    is_blank: bool = False

class RedeemRequest(BaseModel):
    uid: str
    brand_name: str
    tier_id: int

class AdminLoginRequest(BaseModel):
    email: Optional[str] = ""
    password: Optional[str] = ""
    pin: str = ""
    device_info: Optional[str] = "Unknown Device"

class ReserveAdjustRequest(BaseModel):
    entry_type: str
    amount: int
    note: str = "Admin Reserve Update"

class ConfigUpdateRequest(BaseModel):
    coins_per_line: Optional[int] = None
    referral_bonus_coins: Optional[int] = None
    fallback_ecpm_inr: Optional[float] = None
    owner_share_pct: Optional[float] = None
    base_user_pct: Optional[float] = None
    skill_user_pct: Optional[float] = None
    ad_entry_sec: Optional[int] = None
    ad_reveal_sec: Optional[int] = None
    ad_retry_sec: Optional[int] = None
    ad_banner_refresh_sec: Optional[int] = None
    winner_popup_enabled: Optional[bool] = None
    winner_popup_title: Optional[str] = None
    winner_popup_caption: Optional[str] = None
    winner_proof_image_url: Optional[str] = None
    inactive_push_template: Optional[str] = None

class BrandCreateRequest(BaseModel):
    name: str
    logo_url: str

class TierCreateRequest(BaseModel):
    title: str
    rupee_value: float

class RedeemApproveRequest(BaseModel):
    status: str
    gift_code: Optional[str] = ""
    gift_pdf_url: Optional[str] = ""

class BlockUserRequest(BaseModel):
    uid: str
    block: bool
    reason: Optional[str] = "Manual Admin Block"

class AdNetworkUpdateRequest(BaseModel):
    id: Optional[int] = None
    network_name: str
    app_id: Optional[str] = ""
    banner_id: Optional[str] = ""
    interstitial_id: Optional[str] = ""
    rewarded_id: Optional[str] = ""
    priority: int = 1
    is_active: bool = True

# -------------------- AUTH HELPER --------------------
async def verify_admin(x_admin_token: Optional[str] = Header(None)):
    if not x_admin_token:
        raise HTTPException(status_code=401, detail="Admin token missing")
    if redis_client:
        valid = await redis_client.get(f"admin_token:{x_admin_token}")
        if not valid:
            raise HTTPException(status_code=401, detail="Invalid or expired admin session")
    return True

# -------------------- PUBLIC & GAME ENDPOINTS --------------------
@app.get("/")
async def health():
    return {"status": "online", "app": "CubeGrid: Block Puzzle", "publisher": "Yash Entertainments"}

@app.get("/api/config")
async def get_config():
    async with db_pool.acquire() as conn:
        cfg = dict(await conn.fetchrow("SELECT * FROM app_config WHERE id = 1"))
        brands = [dict(r) for r in await conn.fetch("SELECT * FROM voucher_brands WHERE is_active = TRUE ORDER BY sort_order, id")]
        tiers_raw = [dict(r) for r in await conn.fetch("SELECT * FROM voucher_tiers WHERE is_active = TRUE ORDER BY rupee_value ASC")]
        ads = [dict(r) for r in await conn.fetch("SELECT * FROM ad_networks WHERE is_active = TRUE ORDER BY priority ASC")]
        today_row = await conn.fetchrow("SELECT live_ecpm_inr FROM daily_metrics WHERE metric_date = $1", today_ist())

    live_ecpm = float(today_row["live_ecpm_inr"]) if today_row and float(today_row["live_ecpm_inr"]) > 0 else float(cfg["fallback_ecpm_inr"])
    user_pool_pct = float(cfg["base_user_pct"]) + float(cfg["skill_user_pct"])

    tiers = []
    for t in tiers_raw:
        t["target_coins"] = calculate_target_coins(float(t["rupee_value"]), live_ecpm, user_pool_pct)
        tiers.append(t)

    return {
        "config": cfg,
        "live_ecpm_inr": live_ecpm,
        "brands": brands,
        "tiers": tiers,
        "ad_networks": ads,
    }

@app.post("/api/auth/login")
async def auth_login(req: AuthRequest):
    async with db_pool.acquire() as conn:
        existing = await conn.fetchrow("SELECT * FROM users WHERE uid = $1", req.uid)
        if existing:
            if existing["status"] == "blocked":
                raise HTTPException(status_code=403, detail="Account blocked for policy/coin violation")
            if existing["status"] == "deleted":
                raise HTTPException(status_code=403, detail="Account was deleted")
            await conn.execute(
                "UPDATE users SET last_active_at = NOW(), fcm_token = COALESCE($2, fcm_token) WHERE uid = $1",
                req.uid, req.fcm_token
            )
            user = dict(await conn.fetchrow("SELECT * FROM users WHERE uid = $1", req.uid))
            return {"user": user}

        ref_code = "YG" + secrets.token_hex(3).upper()
        await conn.execute(
            """
            INSERT INTO users (uid, nickname, email, phone, avatar_id, referral_code, referred_by, fcm_token)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            """,
            req.uid, req.nickname, req.email, req.phone, req.avatar_id, ref_code, req.referred_by, req.fcm_token
        )
        user = dict(await conn.fetchrow("SELECT * FROM users WHERE uid = $1", req.uid))
        return {"user": user}

@app.post("/api/user/delete")
async def delete_user_account(uid: str):
    async with db_pool.acquire() as conn:
        await conn.execute("UPDATE users SET status = 'deleted', fcm_token = NULL WHERE uid = $1", uid)
    return {"status": "deleted"}

@app.post("/api/game/submit-round")
async def submit_round(req: RoundSubmitRequest):
    raw_sig = f"{req.uid}:{req.game_mode}:{req.lines_cleared}:{req.level_reached}:{req.timestamp}"
    if not verify_hmac(raw_sig, req.signature):
        raise HTTPException(status_code=403, detail="Invalid round signature")
    if req.duration_sec < 3 or req.lines_cleared < 0 or req.lines_cleared > 200:
        raise HTTPException(status_code=400, detail="Impossible gameplay telemetry")

    async with db_pool.acquire() as conn:
        async with conn.transaction():
            user = await conn.fetchrow("SELECT * FROM users WHERE uid = $1 FOR UPDATE", req.uid)
            if not user or user["status"] != "active":
                raise HTTPException(status_code=403, detail="User inactive or blocked")

            cfg = await conn.fetchrow("SELECT * FROM app_config WHERE id = 1 FOR UPDATE")
            coins_per_line = int(cfg["coins_per_line"])
            base_pct = float(cfg["base_user_pct"])
            skill_pct = float(cfg["skill_user_pct"])

            base_coins = req.lines_cleared * coins_per_line
            efficiency = min(1.0, req.lines_cleared / max(1, req.moves_used))
            combo_factor = min(1.0, req.combo_count / 10.0)
            level_factor = min(1.0, req.level_reached / 5.0)
            skill_score = round((0.4 * combo_factor) + (0.3 * level_factor) + (0.3 * efficiency), 4)

            skill_bonus = int(round(base_coins * (skill_pct / max(1.0, base_pct)) * skill_score))
            earned_coins = base_coins + skill_bonus

            house_balance = int(cfg["house_reserve_coins"])
            new_user_coins = int(user["m_coins"]) + earned_coins

            if new_user_coins > house_balance:
                await conn.execute(
                    "UPDATE users SET status = 'blocked', block_reason = 'Auto-blocked: Coins exceeded House Reserve' WHERE uid = $1",
                    req.uid
                )
                raise HTTPException(status_code=403, detail="Account auto-blocked due to abnormal coin balance")

            new_house_balance = house_balance - earned_coins
            await conn.execute("UPDATE app_config SET house_reserve_coins = $1 WHERE id = 1", new_house_balance)
            if earned_coins > 0:
                await conn.execute(
                    "INSERT INTO house_ledger (entry_type, amount, balance_after, user_uid, note) VALUES ('gameplay_outflow', $1, $2, $3, $4)",
                    -earned_coins, new_house_balance, req.uid, f"{req.game_mode} L{req.level_reached}"
                )

            ref_awarded = 0
            if not user["referral_verified"] and user["referred_by"] and (user["games_played"] + 1) >= 1:
                referrer = await conn.fetchrow("SELECT * FROM users WHERE referral_code = $1 AND status = 'active'", user["referred_by"])
                ref_bonus = int(cfg["referral_bonus_coins"])
                if referrer and new_house_balance >= ref_bonus:
                    new_house_balance -= ref_bonus
                    await conn.execute("UPDATE app_config SET house_reserve_coins = $1 WHERE id = 1", new_house_balance)
                    await conn.execute(
                        "UPDATE users SET m_coins = m_coins + $1, total_earned_coins = total_earned_coins + $1, referral_coins_earned = referral_coins_earned + $1 WHERE uid = $2",
                        ref_bonus, referrer["uid"]
                    )
                    await conn.execute(
                        "INSERT INTO house_ledger (entry_type, amount, balance_after, user_uid, note) VALUES ('referral_outflow', $1, $2, $3, 'Verified Referral Bonus')",
                        -ref_bonus, new_house_balance, referrer["uid"]
                    )
                    ref_awarded = ref_bonus
                await conn.execute("UPDATE users SET referral_verified = TRUE WHERE uid = $1", req.uid)

            await conn.execute(
                """
                UPDATE users
                SET m_coins = m_coins + $1,
                    total_earned_coins = total_earned_coins + $1,
                    games_played = games_played + 1,
                    last_active_at = NOW()
                WHERE uid = $2
                """,
                earned_coins, req.uid
            )

    if redis_client:
        await redis_client.zadd("leaderboard:m_coins", {req.uid: new_user_coins})

    return {
        "earned_coins": earned_coins,
        "base_coins": base_coins,
        "skill_bonus": skill_bonus,
        "skill_score": skill_score,
        "total_m_coins": new_user_coins,
        "referral_awarded": ref_awarded
    }

@app.post("/api/ads/track")
async def track_ad(req: AdImpressionRequest):
    d = today_ist()
    async with db_pool.acquire() as conn:
        await conn.execute(
            """
            INSERT INTO daily_metrics (metric_date, impressions, blank_ads, ad_revenue_inr)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (metric_date) DO UPDATE
            SET impressions = daily_metrics.impressions + $2,
                blank_ads = daily_metrics.blank_ads + $3,
                ad_revenue_inr = daily_metrics.ad_revenue_inr + $4
            """,
            d, 0 if req.is_blank else 1, 1 if req.is_blank else 0, req.revenue_inr
        )
        row = await conn.fetchrow("SELECT impressions, ad_revenue_inr FROM daily_metrics WHERE metric_date = $1", d)
        if row and row["impressions"] > 0 and float(row["ad_revenue_inr"]) > 0:
            live_ecpm = round((float(row["ad_revenue_inr"]) / row["impressions"]) * 1000.0, 2)
            await conn.execute("UPDATE daily_metrics SET live_ecpm_inr = $1 WHERE metric_date = $2", live_ecpm, d)
        if req.uid and req.revenue_inr > 0:
            await conn.execute(
                "UPDATE users SET ad_revenue_generated = ad_revenue_generated + $1 WHERE uid = $2",
                req.revenue_inr, req.uid
            )
    return {"logged": True}

@app.post("/api/ads/blank")
async def log_blank_ad(req: AdImpressionRequest):
    req.is_blank = True
    return await track_ad(req)

@app.get("/api/leaderboard")
async def get_leaderboard():
    async with db_pool.acquire() as conn:
        rows = await conn.fetch(
            "SELECT uid, nickname, avatar_id, m_coins FROM users WHERE status = 'active' ORDER BY m_coins DESC LIMIT 10"
        )
    return {"top_10": [dict(r) for r in rows]}

@app.get("/api/user/{uid}/stats")
async def get_user_stats(uid: str):
    async with db_pool.acquire() as conn:
        user = await conn.fetchrow("SELECT * FROM users WHERE uid = $1", uid)
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        gifts = await conn.fetch("SELECT * FROM redeem_requests WHERE user_uid = $1 ORDER BY created_at DESC", uid)
    return {"user": dict(user), "gifts": [dict(g) for g in gifts]}

@app.post("/api/gifts/redeem")
async def redeem_voucher(req: RedeemRequest):
    async with db_pool.acquire() as conn:
        async with conn.transaction():
            user = await conn.fetchrow("SELECT * FROM users WHERE uid = $1 FOR UPDATE", req.uid)
            if not user or user["status"] != "active":
                raise HTTPException(status_code=403, detail="Account not eligible")
            tier = await conn.fetchrow("SELECT * FROM voucher_tiers WHERE id = $1 AND is_active = TRUE", req.tier_id)
            if not tier:
                raise HTTPException(status_code=404, detail="Voucher tier not found")

            cfg = await conn.fetchrow("SELECT * FROM app_config WHERE id = 1 FOR UPDATE")
            today_row = await conn.fetchrow("SELECT live_ecpm_inr FROM daily_metrics WHERE metric_date = $1", today_ist())
            live_ecpm = float(today_row["live_ecpm_inr"]) if today_row and float(today_row["live_ecpm_inr"]) > 0 else float(cfg["fallback_ecpm_inr"])
            user_pool_pct = float(cfg["base_user_pct"]) + float(cfg["skill_user_pct"])
            required_coins = calculate_target_coins(float(tier["rupee_value"]), live_ecpm, user_pool_pct)

            if int(user["m_coins"]) < required_coins:
                raise HTTPException(status_code=400, detail="Insufficient M Coins for this voucher")

            unlock_time = now_ist() + timedelta(days=7)
            await conn.execute(
                "UPDATE users SET m_coins = 0, redeemed_coins = redeemed_coins + $1 WHERE uid = $2",
                required_coins, req.uid
            )
            new_house = int(cfg["house_reserve_coins"]) + required_coins
            await conn.execute("UPDATE app_config SET house_reserve_coins = $1 WHERE id = 1", new_house)
            await conn.execute(
                "INSERT INTO house_ledger (entry_type, amount, balance_after, user_uid, note) VALUES ('redeem_inflow', $1, $2, $3, $4)",
                required_coins, new_house, req.uid, f"Redeemed {req.brand_name} ₹{tier['rupee_value']}"
            )
            await conn.execute(
                """
                INSERT INTO redeem_requests (user_uid, nickname, brand_name, tier_title, rupee_value, coins_deducted, unlock_at_ist)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                """,
                req.uid, user["nickname"], req.brand_name, tier["title"], tier["rupee_value"], required_coins, unlock_time
            )
            await conn.execute(
                """
                INSERT INTO daily_metrics (metric_date, coins_redeemed, vouchers_value_inr)
                VALUES ($1, $2, $3)
                ON CONFLICT (metric_date) DO UPDATE
                SET coins_redeemed = daily_metrics.coins_redeemed + $2,
                    vouchers_value_inr = daily_metrics.vouchers_value_inr + $3
                """,
                today_ist(), required_coins, tier["rupee_value"]
            )

    return {
        "message": "Your request has been sent! Visit the Gifts icon for your redeem request.",
        "unlock_at_ist": unlock_time.isoformat()
    }

# -------------------- OWNER ADMIN PANEL (ADMIN25 + UPDATE2) --------------------
@app.post("/api/admin/login")
async def admin_login(req: AdminLoginRequest, background_tasks: BackgroundTasks):
    env_email = os.getenv("ADMIN_EMAIL", "yashentertainmentgamingzone@gmail.com").strip().lower()
    env_pass = os.getenv("ADMIN_PASSWORD", "Admin@2026").strip()
    env_pin = os.getenv("ADMIN_PIN", "135790").strip()

    in_email = (req.email or "").strip().lower()
    in_pass = (req.password or "").strip()
    in_pin = (req.pin or "").strip()

    if in_email != env_email or in_pass != env_pass or in_pin != env_pin:
        background_tasks.add_task(
            send_security_alert_email,
            in_email or "(No Email Sent)",
            in_pin,
            req.device_info or "Unknown Device",
        )
        if not in_email or not in_pass:
            raise HTTPException(
                status_code=401,
                detail="Old PIN-only screen detected. Update mobile app to 3-field Admin Login.",
            )
        if in_email != env_email:
            raise HTTPException(status_code=401, detail="Admin Email mismatch")
        if in_pass != env_pass:
            raise HTTPException(status_code=401, detail="Admin Password mismatch")
        raise HTTPException(status_code=401, detail="Secret PIN mismatch")

    token = secrets.token_urlsafe(32)
    if redis_client:
        try:
            await redis_client.delete("admin_lockout", "admin_fails")
            await redis_client.setex(f"admin_token:{token}", 43200, "1")
        except Exception as e:
            print(f"[REDIS WARNING] {e}")

    return {"success": True, "token": token, "admin_token": token}

@app.get("/api/admin/overview", dependencies=[Depends(verify_admin)])
async def admin_overview():
    async with db_pool.acquire() as conn:
        cfg = dict(await conn.fetchrow("SELECT * FROM app_config WHERE id = 1"))
        total_downloads = await conn.fetchval("SELECT COUNT(*) FROM users")
        active_users = await conn.fetchval("SELECT COUNT(*) FROM users WHERE status = 'active' AND last_active_at >= NOW() - INTERVAL '3 days'")
        inactive_users = await conn.fetchval("SELECT COUNT(*) FROM users WHERE status = 'active' AND last_active_at < NOW() - INTERVAL '3 days'")
        deleted_users = await conn.fetchval("SELECT COUNT(*) FROM users WHERE status = 'deleted'")
        total_user_m_coins = await conn.fetchval("SELECT COALESCE(SUM(m_coins), 0) FROM users WHERE status = 'active'")
        total_ad_rev = await conn.fetchval("SELECT COALESCE(SUM(ad_revenue_inr), 0) FROM daily_metrics")
        total_redeemed_coins = await conn.fetchval("SELECT COALESCE(SUM(coins_redeemed), 0) FROM daily_metrics")
        total_vouchers_val = await conn.fetchval("SELECT COALESCE(SUM(vouchers_value_inr), 0) FROM daily_metrics")
        ledger = [dict(r) for r in await conn.fetch("SELECT * FROM house_ledger ORDER BY id DESC LIMIT 100")]
        daily = [dict(r) for r in await conn.fetch("SELECT * FROM daily_metrics ORDER BY metric_date DESC LIMIT 60")]
        requests = [dict(r) for r in await conn.fetch("SELECT * FROM redeem_requests ORDER BY created_at DESC LIMIT 200")]
        ads = [dict(r) for r in await conn.fetch("SELECT * FROM ad_networks ORDER BY priority ASC")]

    return {
        "kpis": {
            "total_downloads": total_downloads,
            "active_users": active_users,
            "inactive_users": inactive_users,
            "deleted_users": deleted_users,
            "house_reserve_coins": cfg["house_reserve_coins"],
            "total_user_m_coins": total_user_m_coins,
            "total_ad_revenue_inr": float(total_ad_rev),
            "total_redeemed_coins": total_redeemed_coins,
            "total_vouchers_value_inr": float(total_vouchers_val),
        },
        "config": cfg,
        "ledger": ledger,
        "daily_metrics": daily,
        "redeem_requests": requests,
        "ad_networks": ads,
    }

@app.get("/api/admin/users", dependencies=[Depends(verify_admin)])
async def admin_users(page: int = 1, limit: int = 50, status: Optional[str] = None):
    offset = (page - 1) * limit
    async with db_pool.acquire() as conn:
        if status == "inactive":
            rows = await conn.fetch(
                "SELECT * FROM users WHERE status = 'active' AND last_active_at < NOW() - INTERVAL '3 days' ORDER BY last_active_at ASC LIMIT $1 OFFSET $2",
                limit, offset
            )
        elif status:
            rows = await conn.fetch("SELECT * FROM users WHERE status = $1 ORDER BY m_coins DESC LIMIT $2 OFFSET $3", status, limit, offset)
        else:
            rows = await conn.fetch("SELECT * FROM users ORDER BY m_coins DESC LIMIT $1 OFFSET $2", limit, offset)
    return {"users": [dict(r) for r in rows], "page": page}

@app.post("/api/admin/block-user", dependencies=[Depends(verify_admin)])
async def admin_block_user(req: BlockUserRequest):
    new_status = "blocked" if req.block else "active"
    async with db_pool.acquire() as conn:
        await conn.execute(
            "UPDATE users SET status = $1, block_reason = $2 WHERE uid = $3",
            new_status, req.reason if req.block else None, req.uid
        )
    return {"uid": req.uid, "status": new_status}

@app.post("/api/admin/reserve", dependencies=[Depends(verify_admin)])
async def admin_adjust_reserve(req: ReserveAdjustRequest):
    async with db_pool.acquire() as conn:
        async with conn.transaction():
            cfg = await conn.fetchrow("SELECT house_reserve_coins FROM app_config WHERE id = 1 FOR UPDATE")
            new_bal = max(0, int(cfg["house_reserve_coins"]) + req.amount)
            await conn.execute("UPDATE app_config SET house_reserve_coins = $1 WHERE id = 1", new_bal)
            await conn.execute(
                "INSERT INTO house_ledger (entry_type, amount, balance_after, note) VALUES ($1, $2, $3, $4)",
                req.entry_type, req.amount, new_bal, req.note
            )
    return {"house_reserve_coins": new_bal}

@app.post("/api/admin/config", dependencies=[Depends(verify_admin)])
async def admin_update_config(req: ConfigUpdateRequest):
    updates = {k: v for k, v in req.dict().items() if v is not None}
    if not updates:
        return {"updated": False}
    set_clauses = ", ".join([f"{k} = ${i+1}" for i, k in enumerate(updates.keys())])
    values = list(updates.values())
    async with db_pool.acquire() as conn:
        await conn.execute(f"UPDATE app_config SET {set_clauses} WHERE id = 1", *values)
    return {"updated": True}

@app.post("/api/admin/brands", dependencies=[Depends(verify_admin)])
async def admin_add_brand(req: BrandCreateRequest):
    async with db_pool.acquire() as conn:
        await conn.execute("INSERT INTO voucher_brands (name, logo_url) VALUES ($1, $2)", req.name, req.logo_url)
    return {"added": True}

@app.post("/api/admin/tiers", dependencies=[Depends(verify_admin)])
async def admin_add_tier(req: TierCreateRequest):
    async with db_pool.acquire() as conn:
        next_num = await conn.fetchval("SELECT COALESCE(MAX(tier_number), 0) + 1 FROM voucher_tiers")
        await conn.execute("INSERT INTO voucher_tiers (tier_number, title, rupee_value) VALUES ($1, $2, $3)", next_num, req.title, req.rupee_value)
    return {"added": True}

@app.post("/api/admin/redeem/{request_id}", dependencies=[Depends(verify_admin)])
async def admin_process_redeem(request_id: int, req: RedeemApproveRequest):
    async with db_pool.acquire() as conn:
        await conn.execute(
            "UPDATE redeem_requests SET status = $1, gift_code = $2, gift_pdf_url = $3 WHERE id = $4",
            req.status, req.gift_code, req.gift_pdf_url, request_id
        )
    return {"processed": True}

@app.post("/api/admin/ad-networks", dependencies=[Depends(verify_admin)])
async def admin_save_ad_network(req: AdNetworkUpdateRequest):
    async with db_pool.acquire() as conn:
        if req.id:
            await conn.execute(
                """
                UPDATE ad_networks SET network_name=$1, app_id=$2, banner_id=$3, interstitial_id=$4, rewarded_id=$5, priority=$6, is_active=$7
                WHERE id=$8
                """,
                req.network_name, req.app_id, req.banner_id, req.interstitial_id, req.rewarded_id, req.priority, req.is_active, req.id
            )
        else:
            await conn.execute(
                """
                INSERT INTO ad_networks (network_name, app_id, banner_id, interstitial_id, rewarded_id, priority, is_active)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                """,
                req.network_name, req.app_id, req.banner_id, req.interstitial_id, req.rewarded_id, req.priority, req.is_active
            )
    return {"saved": True}

