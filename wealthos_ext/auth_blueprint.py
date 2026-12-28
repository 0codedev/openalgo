"""
WealthOS Mock Authentication Blueprint (extracted from blueprints/auth.py).

Serves /auth/mock-upstox-login without modifying upstream auth.py route definitions.
"""

import os
import secrets
from datetime import datetime
from threading import Thread

from flask import Blueprint, current_app, redirect, session

from utils.logging import get_logger

logger = get_logger(__name__)

wealthos_auth_bp = Blueprint("wealthos_auth", __name__, url_prefix="/auth")


def _load_upstox_analytics_token() -> str | None:
    """Resolve UPSTOX_ANALYTICS_TOKEN from env vars or known WealthOS/OpenAlgo .env files."""
    env_token = os.getenv("UPSTOX_ANALYTICS_TOKEN")
    if env_token:
        return env_token.strip()

    possible_envs = [
        "/home/ubuntu/wealthos/.env",
        "/home/ubuntu/wealth-dashboard-v2/.env",
        r"c:\Users\gadda\Desktop\Projects\1. Wealth Dashboard v2\.env",
        "/home/ubuntu/openalgo/.env",
        "/home/ubuntu/openalgo/.env.upstox",
        os.path.join(os.getcwd(), ".env"),
    ]
    for env_path in possible_envs:
        if not os.path.exists(env_path):
            continue
        try:
            with open(env_path, "r", encoding="utf-8") as fh:
                for line in fh:
                    if line.startswith("UPSTOX_ANALYTICS_TOKEN="):
                        val = line.split("=", 1)[1].strip()
                        if (val.startswith('"') and val.endswith('"')) or (
                            val.startswith("'") and val.endswith("'")
                        ):
                            val = val[1:-1]
                        if val:
                            return val
        except Exception as exc:
            logger.error(f"[WealthOS Auth] Error reading env file {env_path}: {exc}")

    return None


@wealthos_auth_bp.route("/mock-upstox-login")
def mock_upstox_login():
    import pytz

    from database.auth_db import (
        auth_cache,
        broker_cache,
        feed_token_cache,
        register_session,
        upsert_auth,
    )
    from utils.auth_utils import (
        async_master_contract_download,
        init_broker_status,
        load_existing_master_contract,
        should_download_master_contract,
    )
    from utils.ip_helper import get_real_ip
    from utils.session import get_session_expiry_time

    session.permanent = True
    session["remember_me"] = True
    session["logged_in"] = True
    session["broker"] = "upstox"
    session["user"] = "admin"

    now_utc = datetime.now(pytz.timezone("UTC"))
    now_ist = now_utc.astimezone(pytz.timezone("Asia/Kolkata"))
    session["login_time"] = now_ist.isoformat()
    current_app.config["PERMANENT_SESSION_LIFETIME"] = get_session_expiry_time()

    session_id = secrets.token_hex(32)
    session["session_id"] = session_id

    upstox_token = _load_upstox_analytics_token()
    if upstox_token:
        try:
            upsert_auth(
                name="admin",
                auth_token=upstox_token,
                broker="upstox",
                feed_token=None,
                user_id="admin",
                revoke=False,
            )
            auth_cache.clear()
            feed_token_cache.clear()
            broker_cache.clear()
        except Exception as exc:
            logger.exception(f"[WealthOS Auth] Error upserting admin auth token: {exc}")
    else:
        logger.warning("[WealthOS Auth] UPSTOX_ANALYTICS_TOKEN not found in environment or .env files")

    try:
        init_broker_status("upstox")
        should_download, reason = should_download_master_contract("upstox")
        logger.info(
            f"[WealthOS Auth] Smart master contract check: should_download={should_download}, reason={reason}"
        )
        target = async_master_contract_download if should_download else load_existing_master_contract
        Thread(target=target, args=("upstox",), daemon=True).start()
    except Exception as exc:
        logger.exception(f"[WealthOS Auth] Error initiating master contract check: {exc}")

    try:
        register_session(
            username="admin",
            session_id=session_id,
            device_info="Mock Login Bypass",
            ip_address=get_real_ip() if callable(get_real_ip) else "127.0.0.1",
            broker="upstox",
        )
    except Exception as exc:
        logger.exception(f"[WealthOS Auth] Error registering session: {exc}")

    return redirect("/dashboard")
