"""
NBS MASTERPIECE OPS — Mission control dashboard for LG TV (Streamlit).
Dash (GM) presence: Agent Hive, Vibe Commands, Harbor Master, DCE ops, Victus telemetry.
"""

from __future__ import annotations

import json
import os
import re
import socket
import time
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path
from typing import Any

import psutil
import streamlit as st

APP_DIR = Path(__file__).resolve().parent
CONFIG_DIR = APP_DIR / "config"
SETTINGS_EXAMPLE = CONFIG_DIR / "settings.example.json"
SETTINGS_LOCAL = CONFIG_DIR / "settings.local.json"

HEARTBEAT_LOG_RESOURCE = "NBS_MASTERPIECE_OPS/openclaw-heartbeat"
HARBOR_LOG_RESOURCE = "NBS_MASTERPIECE_OPS/harbor-master"

DELICIOUS_CATERING_HARBOR_DIR = "delicious-catering"
_LEGACY_DELICIOUS_CATER_SLUGS = frozenset(
    {"recipe-by-wendy-go-cater", "catering-events"},
)


def harbor_primary_display_name(folder_name: str) -> str:
    """LG wall Harbor title — never surface legacy deploy-folder slugs for this mission."""
    key = folder_name.casefold().strip()
    if key == DELICIOUS_CATERING_HARBOR_DIR.casefold() or key in _LEGACY_DELICIOUS_CATER_SLUGS:
        return "Delicious Catering & Events"
    return folder_name


def delicious_catering_mission_live(settings: dict | None = None) -> bool:
    p = resolve_primary_operational_path(settings)
    try:
        return p.is_dir()
    except OSError:
        return False


def _now_stamp() -> str:
    return datetime.now().strftime("%Y-%m-%d %I:%M %p")


def deep_merge(a: dict, b: dict) -> dict:
    out = dict(a)
    for k, v in b.items():
        if k in out and isinstance(out[k], dict) and isinstance(v, dict):
            out[k] = deep_merge(out[k], v)
        else:
            out[k] = v
    return out


def default_settings() -> dict:
    return {
        "paths": {
            "nbs_engine_root": "",
            "switchboard_agent_log": "",
            "primary_operational_root": "",
        },
        "openclaw": {"host": "127.0.0.1", "port": 18789},
        "vercel": {
            "wendy_project_id": "",
            "wendy_deploy_url": "",
            "iso_tools_project_id": "",
            "iso_tools_deploy_url": "",
            "iso_agent_project_id": "",
            "iso_agent_deploy_url": "",
            "iso_docs_project_id": "",
            "iso_docs_deploy_url": "",
            "north_static_project_id": "",
            "north_static_deploy_url": "",
        },
        "wendy_links": {"memoir_url": "", "recipe_vault_url": ""},
        "commerce": {"lemon_squeezy_buy_pro_url": ""},
    }


def load_settings_disk() -> dict:
    data = default_settings()
    if SETTINGS_EXAMPLE.is_file():
        try:
            data = deep_merge(data, json.loads(SETTINGS_EXAMPLE.read_text(encoding="utf-8")))
        except (json.JSONDecodeError, OSError):
            pass
    if SETTINGS_LOCAL.is_file():
        try:
            data = deep_merge(data, json.loads(SETTINGS_LOCAL.read_text(encoding="utf-8")))
        except (json.JSONDecodeError, OSError):
            pass
    return data


def save_settings_local(data: dict) -> None:
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    SETTINGS_LOCAL.write_text(json.dumps(data, indent=2), encoding="utf-8")


def get_settings() -> dict:
    return st.session_state.app_settings


def pro_license_key_entered() -> bool:
    """True if sidebar License Key is non-empty (Lemon Squeezy validation TBD)."""
    return bool(str(st.session_state.get("premium_license_key") or "").strip())


def resolve_switchboard_log_path(settings: dict | None = None) -> Path:
    s = settings if settings is not None else get_settings()
    raw = (s.get("paths") or {}).get("switchboard_agent_log") or ""
    raw = str(raw).strip()
    if raw:
        return Path(raw)
    return APP_DIR.parent / "nbs-switchboard" / "agent_logs.json"


def resolve_nbs_engine_root(settings: dict | None = None) -> Path:
    s = settings if settings is not None else get_settings()
    raw = (s.get("paths") or {}).get("nbs_engine_root") or ""
    raw = str(raw).strip()
    if raw:
        return Path(raw)
    return APP_DIR.parent


def resolve_primary_operational_path(settings: dict | None = None) -> Path:
    """DCE operational workspace — defaults to `delicious-catering` under the engine root."""
    s = settings if settings is not None else get_settings()
    raw = str((s.get("paths") or {}).get("primary_operational_root") or "").strip()
    if raw:
        return Path(raw)
    return resolve_nbs_engine_root(settings) / DELICIOUS_CATERING_HARBOR_DIR


def openclaw_host_port(settings: dict | None = None) -> tuple[str, int]:
    s = settings if settings is not None else get_settings()
    oc = s.get("openclaw") or {}
    host = str(oc.get("host") or "127.0.0.1").strip() or "127.0.0.1"
    try:
        port = int(oc.get("port") or 18789)
    except (TypeError, ValueError):
        port = 18789
    return host, port


def openclaw_base_url(settings: dict | None = None) -> str:
    host, port = openclaw_host_port(settings)
    return f"http://{host}:{port}"


def append_switchboard_log(
    task: str,
    resource: str = "NBS_MASTERPIECE_OPS/main.py",
    **extra_fields: Any,
) -> None:
    entry = {
        "timestamp": _now_stamp(),
        "agent": "Dash",
        "task": task,
        "resource": resource,
        "visited_sites": [],
    }
    if extra_fields:
        entry.update(extra_fields)
    log_path = resolve_switchboard_log_path()
    try:
        if log_path.exists():
            data = json.loads(log_path.read_text(encoding="utf-8"))
            if not isinstance(data, list):
                data = []
        else:
            data = []
        data.append(entry)
        log_path.parent.mkdir(parents=True, exist_ok=True)
        log_path.write_text(json.dumps(data, indent=2), encoding="utf-8")
    except OSError:
        pass


def openclaw_reachable(timeout_sec: float = 1.5, settings: dict | None = None) -> bool:
    host, port = openclaw_host_port(settings)
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.settimeout(timeout_sec)
        s.connect((host, port))
        s.close()
        return True
    except OSError:
        return False


def record_openclaw_heartbeat_state(online: bool) -> None:
    key = "openclaw_prev_online"
    prev: bool | None = st.session_state.get(key)
    _, port = openclaw_host_port()
    if prev is not None and prev != online:
        was = "ONLINE" if prev else "OFFLINE"
        now = "ONLINE" if online else "OFFLINE"
        append_switchboard_log(
            f"OpenClaw port {port}: {now} (was {was})",
            resource=HEARTBEAT_LOG_RESOURCE,
        )
    st.session_state[key] = online


_GENERIC_FOLDER = re.compile(
    r"^(untitled|untitled[-_\s]?\d*|new[-_\s]?folder|folder[-_\s]?\d*|"
    r"project[-_\s]?\d*|test[-_\s]?\d*|temp[-_\s]?\d*|tmp[-_\s]?\d*|"
    r"demo|sample|workspace|app[-_\s]?\d*)$",
    re.I,
)


def is_generic_folder_name(name: str) -> bool:
    n = name.strip()
    if len(n) <= 1:
        return True
    return bool(_GENERIC_FOLDER.match(n.strip()))


def iter_engine_app_folders(engine: Path) -> list[Path]:
    if not engine.is_dir():
        return []
    out: list[Path] = []
    for p in engine.iterdir():
        if not p.is_dir():
            continue
        if p.name.startswith("."):
            continue
        if p.name in {"__pycache__", "node_modules"}:
            continue
        out.append(p)

    primary = DELICIOUS_CATERING_HARBOR_DIR.casefold()

    def sort_key(pa: Path) -> tuple[int, str]:
        if pa.name.casefold() == primary:
            return (0, pa.name.lower())
        return (1, pa.name.lower())

    out.sort(key=sort_key)
    return out


def folder_on_github(folder: Path) -> bool:
    cfg = folder / ".git" / "config"
    if not cfg.is_file():
        return False
    try:
        text = cfg.read_text(encoding="utf-8", errors="ignore").lower()
        return "github.com" in text
    except OSError:
        return False


def folder_live_on_web(folder: Path) -> bool:
    for name in (
        "vercel.json",
        "netlify.toml",
        "wrangler.toml",
        "fly.toml",
        "render.yaml",
        "azure-static-web-apps.json",
    ):
        if (folder / name).is_file():
            return True
    return False


def start_coder_ship_timeline(folder_name: str, folder_path: str) -> None:
    st.session_state.coder_ship_t0 = time.monotonic()
    st.session_state.coder_ship_label = harbor_primary_display_name(folder_name)
    st.session_state.coder_ship_path = folder_path


def log_harbor_ready_to_ship(folder_name: str, folder_path: str) -> None:
    append_switchboard_log(
        f'OpenClaw agent: SYNC_TO_GITHUB folder="{folder_name}" path="{folder_path}" '
        f"source=harbor_master_ready_to_ship",
        resource=HARBOR_LOG_RESOURCE,
    )
    start_coder_ship_timeline(folder_name, folder_path)


def queue_harbor_rename(old_name: str, old_path: str, state_key: str) -> None:
    new_name = (st.session_state.get(state_key) or "").strip()
    if not new_name:
        append_switchboard_log(
            "OpenClaw Coder: RENAME_FOLDER rejected — empty new_name (fill Rename field)",
            resource=HARBOR_LOG_RESOURCE,
        )
        return
    append_switchboard_log(
        f'OpenClaw Coder: RENAME_FOLDER old_name="{old_name}" old_path="{old_path}" '
        f'new_name="{new_name}" update_internal_refs=true',
        resource=HARBOR_LOG_RESOURCE,
    )


def fetch_openclaw_hint(settings: dict | None = None) -> str:
    base = openclaw_base_url(settings)
    try:
        req = urllib.request.Request(
            f"{base}/",
            headers={"User-Agent": "NBS-Masterpiece-OPS/1.0"},
            method="GET",
        )
        with urllib.request.urlopen(req, timeout=2) as resp:
            _ = resp.read(512)
        return "HTTP OK"
    except urllib.error.HTTPError as e:
        return f"HTTP {e.code}"
    except (urllib.error.URLError, TimeoutError, OSError):
        return "no HTTP"


def build_hot_links(settings: dict) -> list[dict]:
    v = settings.get("vercel") or {}

    def url(key: str, fallback: str) -> str:
        return (v.get(key) or "").strip() or fallback

    return [
        {
            "App": "Delicious Catering & Events",
            "Vercel": url("wendy_deploy_url", "https://delicious-catering.vercel.app"),
            "Hostinger": "pending",
            "Migration Priority": "URGENT",
            "Notes": f"Vercel project ID (settings): {v.get('wendy_project_id') or '—'}",
        },
        {
            "App": "ISO — Tools (primary)",
            "Vercel": url("iso_tools_deploy_url", "https://iso-tools-REPLACE-ME.vercel.app"),
            "Hostinger": "pending",
            "Migration Priority": "HIGH",
            "Notes": f"Vercel ID: {v.get('iso_tools_project_id') or '—'}",
        },
        {
            "App": "ISO — Agent / compliance runner",
            "Vercel": url("iso_agent_deploy_url", "https://iso-agent-compliance-REPLACE-ME.vercel.app"),
            "Hostinger": "pending",
            "Migration Priority": "HIGH",
            "Notes": f"Vercel ID: {v.get('iso_agent_project_id') or '—'}",
        },
        {
            "App": "ISO — Documentation / pack generator",
            "Vercel": url("iso_docs_deploy_url", "https://iso-docs-pack-REPLACE-ME.vercel.app"),
            "Hostinger": "pending",
            "Migration Priority": "MEDIUM",
            "Notes": f"Vercel ID: {v.get('iso_docs_project_id') or '—'}",
        },
        {
            "App": "North Business static",
            "Vercel": url("north_static_deploy_url", "https://north-business-static-REPLACE-ME.vercel.app"),
            "Hostinger": "planned",
            "Migration Priority": "MEDIUM",
            "Notes": f"Vercel ID: {v.get('north_static_project_id') or '—'}",
        },
        {
            "App": "Internal ops (Streamlit)",
            "Vercel": "",
            "Hostinger": "N/A",
            "Migration Priority": "N/A",
            "Notes": "Runs on Victus — not a Vercel target",
        },
    ]


def cpu_mem_snapshot() -> tuple[float, dict]:
    cpu = psutil.cpu_percent(interval=0.12)
    vm = psutil.virtual_memory()
    return cpu, {
        "total_gb": round(vm.total / (1024**3), 2),
        "used_gb": round(vm.used / (1024**3), 2),
        "available_gb": round(vm.available / (1024**3), 2),
        "percent": vm.percent,
    }


_INTEL_MD_IGNORE = frozenset(
    {"node_modules", ".git", "dist", "build", ".next", "coverage"},
)
_MAX_INTEL_PREVIEW = 42000


def switchboard_dir_writable(settings: dict | None = None) -> bool:
    log_p = resolve_switchboard_log_path(settings)
    try:
        log_p.parent.mkdir(parents=True, exist_ok=True)
        return os.access(log_p.parent, os.W_OK)
    except OSError:
        return False


def vibe_pulse_active() -> bool:
    return time.monotonic() < float(st.session_state.get("vibe_intent_pulse_until") or 0.0)


def trigger_vibe_intent_pulse(seconds: float = 2.85) -> None:
    st.session_state["vibe_intent_pulse_until"] = time.monotonic() + seconds


def concierge_deploy_reachable(settings: dict, timeout: float = 2.25) -> bool:
    v = settings.get("vercel") or {}
    raw = (v.get("wendy_deploy_url") or "").strip() or "https://delicious-catering.vercel.app"
    if not raw.startswith("http"):
        return False
    try:
        req = urllib.request.Request(
            raw,
            headers={"User-Agent": "NBS-Masterpiece-OPS/1.3"},
            method="GET",
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            code = resp.getcode()
            _discard = resp.read(320)
            _ = _discard  # bounded read for slow pages
            return bool(200 <= int(code) < 500)
    except urllib.error.HTTPError as e:
        return 200 <= e.code < 500
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return False


def iter_delicious_intel_docs(workspace_root: Path, limit: int = 14) -> list[Path]:
    root = workspace_root
    if not root.is_dir():
        return []
    out: list[Path] = []
    for p in root.rglob("*.md"):
        try:
            rel = p.relative_to(root)
        except ValueError:
            continue
        if any(part in _INTEL_MD_IGNORE for part in rel.parts):
            continue
        try:
            if not p.is_file():
                continue
            out.append(p)
        except OSError:
            continue
    try:
        out.sort(key=lambda x: x.stat().st_mtime, reverse=True)
    except OSError:
        pass
    return out[:limit]


def render_intel_feed(settings: dict) -> None:
    root_intel = resolve_primary_operational_path(settings)
    paths = iter_delicious_intel_docs(root_intel)
    if not paths:
        st.info(
            "Intelligence lane idle — add Delicious Vault dossiers (markdown) to the operational workspace "
            "or set **System Settings → Paths → Primary operational workspace**."
        )
        return
    st.caption("Markdown dossiers newest-first — expand panels to inspect copy.")
    for i, fp in enumerate(paths):
        rel = fp.relative_to(root_intel)
        label = f"{fp.name} — {rel.as_posix()}"
        try:
            txt = fp.read_text(encoding="utf-8", errors="replace")
        except OSError:
            txt = "(unreadable file)"
        clipped = txt[:_MAX_INTEL_PREVIEW]
        if len(txt) > _MAX_INTEL_PREVIEW:
            clipped += "\n\n… (truncated)"
        with st.expander(label, expanded=i < 2):
            try:
                st.caption(f"Updated · {datetime.fromtimestamp(fp.stat().st_mtime)}")
            except OSError:
                st.caption("Updated · (unknown)")
            st.code(clipped, language="markdown")


def render_hive_personality_peek(settings: dict) -> None:
    """Streamlit mirror of React hive dossiers (`agent-hive/personalities`)."""
    personas = [
        ("dash", "DASH — Commander"),
        ("harbor_master", "Harbor Master"),
        ("legal_eagle", "Legal Eagle"),
        ("scout", "Scout"),
        ("coder", "Coder"),
        ("see", "See"),
        ("billbot", "BillBot"),
        ("concierge", "NBS Concierge"),
    ]
    base = resolve_nbs_engine_root(settings) / "agent-hive" / "personalities"

    with st.expander("Hive personality dossiers (.md)", expanded=False):
        choice = st.selectbox(
            "Load markdown",
            [key for key, _ in personas],
            format_func=lambda slug: dict(personas)[slug],
            label_visibility="collapsed",
        )
        path = base / f"{choice}.md"
        if not path.is_file():
            st.caption(str(path.resolve()))
            st.warning("Markdown missing — add `.md` under `agent-hive/personalities/`.")
            return
        try:
            body = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            body = "(unreadable file)"
        st.code(body[:12000], language="markdown")


def inject_hc_css() -> None:
    st.markdown(
        """
        <style>
          .block-container { padding-top: 1rem; padding-bottom: 2rem; max-width: 100%; }
          h1 { letter-spacing: 0.04em; color: #00e5c8 !important; text-shadow: 0 0 12px rgba(0,229,200,0.35); }
          h2, h3 { color: #7cf4ff !important; }
          div[data-testid="stVerticalBlock"] > div { background-color: #0f0f0f; border: 1px solid #2a2a2a;
            border-radius: 10px; padding: 0.75rem 1rem; margin-bottom: 0.5rem; }
          hr { border-color: #333; }
          .stMarkdown strong { color: #ffe066; }
          .openclaw-pill {
            font-size: 1.35rem;
            font-weight: 700;
            padding: 0.65rem 1.1rem;
            border-radius: 10px;
            display: inline-block;
            margin: 0.35rem 0 0.5rem 0;
            letter-spacing: 0.03em;
          }
          .openclaw-pulse {
            color: #00ff99;
            background: rgba(0, 255, 153, 0.14);
            border: 2px solid #00ff99;
            animation: openclaw-breathe 1.35s ease-in-out infinite;
          }
          @keyframes openclaw-breathe {
            0%, 100% {
              opacity: 1;
              box-shadow: 0 0 0 0 rgba(0, 255, 153, 0.5);
            }
            50% {
              opacity: 0.88;
              box-shadow: 0 0 20px 6px rgba(0, 255, 153, 0.25);
            }
          }
          .openclaw-offline {
            color: #ff5566;
            background: rgba(255, 85, 102, 0.14);
            border: 2px solid #ff5566;
          }
          .harbor-light-row {
            display: flex;
            align-items: center;
            gap: 0.35rem;
            font-size: 0.95rem;
          }
          .harbor-dot {
            width: 0.65rem;
            height: 0.65rem;
            border-radius: 50%;
            display: inline-block;
            box-shadow: 0 0 8px currentColor;
          }
          .harbor-dot.on { color: #00ff99; background: #00ff99; }
          .harbor-dot.off { color: #ff5566; background: #ff5566; opacity: 0.85; }
          .harbor-app-name, .coder-status-line { font-weight: 600; color: #e8f8ff; }
          .coder-panel {
            border-left: 3px solid #7cf4ff;
            padding-left: 0.75rem;
            margin: 0.5rem 0;
          }
          .mission-vertical-delicious {
            border-left: 5px solid #fbbf24;
            padding: 0.65rem 0.9rem;
            margin: 0.25rem 0 0.9rem 0;
            background: rgba(251,191,36,0.07);
            border-radius: 0 8px 8px 0;
          }
          .mission-vertical-delicious-title {
            font-size: clamp(1rem, 1.85vw, 1.35rem);
            font-weight: 800;
            letter-spacing: 0.045em;
            color: #fff8e7;
          }
          .mission-vertical-delicious-sub {
            font-size: clamp(0.72rem, 1.05vw, 0.82rem);
            font-weight: 600;
            color: rgba(255,249,237,0.78);
            margin-top: 0.35rem;
            letter-spacing: 0.04em;
          }
          .intel-scroll-shell {
            max-height: clamp(260px, 42vh, 520px);
            overflow-y: auto;
            overflow-x: hidden;
            border: 1px solid #282828;
            border-radius: 10px;
            padding: 0.45rem 0.65rem;
            margin: 0.35rem 0 0.6rem 0;
            background: #0d0d0d;
          }
          .ops-agent-rail {
            display: flex;
            flex-wrap: nowrap;
            flex-direction: column;
            gap: 0.46rem;
            margin: 0.45rem 0 0.9rem 0;
          }
          .ops-led-card {
            flex: 0 0 auto;
            border: 1px solid #2a2a2a;
            border-radius: 10px;
            padding: 0.55rem 0.85rem;
            background: #101010;
            display: flex;
            align-items: center;
            gap: 0.6rem;
          }
          .ops-led-bulb {
            width: 17px;
            height: 17px;
            border-radius: 999px;
            flex-shrink: 0;
          }
          .ops-led-bulb.idle {
            background: #34d399;
            box-shadow: 0 0 16px rgba(52, 211, 153, 0.85);
          }
          .ops-led-bulb.proc {
            background: #fbbf24;
            box-shadow: 0 0 16px rgba(251, 191, 36, 0.8);
            animation: ops-led-amber 1.08s ease-in-out infinite;
          }
          .ops-led-bulb.err {
            background: #7f1d1d;
            opacity: 0.52;
            box-shadow: 0 0 8px rgba(248, 113, 113, 0.3);
          }
          .ops-led-bulb.blue {
            background: #38bdf8;
            box-shadow: 0 0 16px rgba(56,189,248,0.82);
            animation: scout-led 2.05s ease-in-out infinite;
          }
          .ops-led-bulb.blue-busy {
            animation: scout-busy 0.92s ease-in-out infinite !important;
            box-shadow: 0 0 18px rgba(125,211,252,0.95);
          }
          @keyframes scout-led {
            0%, 100% { transform: scale(1); opacity: 0.78; filter: brightness(1); }
            50% { transform: scale(1.05); opacity: 1; filter: brightness(1.06); }
          }
          @keyframes scout-busy {
            0%, 100% { transform: scale(1); opacity: 0.85; filter: brightness(1.05); }
            50% { transform: scale(1.09); opacity: 1; filter: brightness(1.12); }
          }
          @keyframes ops-led-amber {
            0%, 100% { transform: scale(1); opacity: 0.82; }
            50% { transform: scale(1.06); opacity: 1; }
          }
          .ops-led-title {
            font-weight: 800;
            font-size: clamp(0.66rem, 1.02vw, 0.8rem);
            letter-spacing: 0.34em;
            color: #eaf9ff;
            text-transform: uppercase;
          }
          .ops-led-sub {
            font-size: clamp(0.56rem, 0.92vw, 0.67rem);
            letter-spacing: 0.09em;
            color: #9fbfcf;
            margin-top: 0.14rem;
            line-height: 1.28;
          }
        </style>
        """,
        unsafe_allow_html=True,
    )


def init_session() -> None:
    if "app_settings" not in st.session_state:
        st.session_state.app_settings = load_settings_disk()
    if "premium_license_key" not in st.session_state:
        st.session_state.premium_license_key = ""
    if "hive_chat" not in st.session_state:
        st.session_state.hive_chat = [
            {
                "role": "dash",
                "text": "Dash online — Agent Hive nominal. OpenClaw gateway check pending on first refresh.",
            }
        ]
    if "vibe_history" not in st.session_state:
        st.session_state.vibe_history = []
    if "logged_boot" not in st.session_state:
        st.session_state.logged_boot = False
    st.session_state.setdefault("vibe_intent_pulse_until", 0.0)


@st.fragment(run_every=2.0)
def agent_status_led_rail_fragment(settings: dict) -> None:
    harbor_live = delicious_catering_mission_live(settings)
    gw = openclaw_reachable(settings=settings)
    sb = switchboard_dir_writable(settings)
    pulse = vibe_pulse_active()
    concierge_ok = concierge_deploy_reachable(settings) if harbor_live else False

    if pulse:
        dash_v = "proc" if (gw and sb) else "err"
        harbor_v = "proc" if harbor_live else "err"
        conc_v = "proc" if harbor_live else "err"
        work_v = "proc" if harbor_live else "err"
        scout_pulse = harbor_live and pulse
    else:
        dash_v = "idle" if (gw and sb) else "err"
        harbor_v = "idle" if harbor_live else "err"
        if harbor_live:
            conc_v = "idle" if concierge_ok else "err"
            work_v = "idle"
            scout_pulse = harbor_live
        else:
            conc_v = "err"
            work_v = "err"
            scout_pulse = False

    def bulb(state: str) -> str:
        if state == "idle":
            return "idle"
        if state == "proc":
            return "proc"
        return "err"

    dash_label = (
        "Active · Idle" if dash_v == "idle" else "Processing vibe intent…" if dash_v == "proc" else "Disconnected / Switchboard blocked"
    )
    harbor_label = (
        "Delicious Catering & Events workspace reachable"
        if harbor_v != "err"
        else "Path fault — Harbor cannot resolve primary ops lane"
    )
    concierge_label = (
        "Concierge lane nominal"
        if conc_v == "idle"
        else "Processing concierge intent…"
        if conc_v == "proc"
        else "Deploy lane offline / gated"
    )
    legal_label = "Ownership & Partnership ledger pulse"
    scout_label = "$5 Brave lane · Headless/Ollama first"
    workcell_label = "Coder · SEE · BillBot · NBS_Concierge (idle)"

    dash_title = "DASH"
    harbor_title = "Harbor Master"
    legal_title = "Legal Eagle"
    scout_title = "Scout"
    work_title = "Workcell"
    conc_title = "Catering‑Concierge"

    def scout_markup() -> str:
        if not harbor_live:
            css = bulb("err")
            sub = scout_label + " · Lane gated"
        elif scout_pulse:
            css = "blue blue-busy"
            sub = scout_label + " · Active pulse"
        else:
            css = "blue"
            sub = scout_label
        return (
            '<div class="ops-led-card">'
            f'<span class="ops-led-bulb {css}"></span>'
            f'<div><div class="ops-led-title">{scout_title}</div>'
            f'<div class="ops-led-sub">{sub}</div></div></div>'
        )

    scout_html = scout_markup()

    parts = "".join(
        [
            '<div class="ops-led-card">'
            f'<span class="ops-led-bulb {bulb(dash_v)}"></span>'
            f'<div><div class="ops-led-title">{dash_title}</div>'
            f'<div class="ops-led-sub">{dash_label}</div></div></div>',
            '<div class="ops-led-card">'
            f'<span class="ops-led-bulb {bulb(harbor_v)}"></span>'
            f'<div><div class="ops-led-title">{harbor_title}</div>'
            f'<div class="ops-led-sub">{harbor_label}</div></div></div>',
            '<div class="ops-led-card">'
            '<span class="ops-led-bulb proc"></span>'
            f'<div><div class="ops-led-title">{legal_title}</div>'
            f'<div class="ops-led-sub">{legal_label}</div></div></div>',
            scout_html,
            '<div class="ops-led-card">'
            f'<span class="ops-led-bulb {bulb(work_v)}"></span>'
            f'<div><div class="ops-led-title">{work_title}</div>'
            f'<div class="ops-led-sub">{workcell_label}</div></div></div>',
            '<div class="ops-led-card">'
            f'<span class="ops-led-bulb {bulb(conc_v)}"></span>'
            f'<div><div class="ops-led-title">{conc_title}</div>'
            f'<div class="ops-led-sub">{concierge_label}</div></div></div>',
        ]
    )

    st.markdown(
        '<div class="ops-agent-rail">' + parts + "</div>",
        unsafe_allow_html=True,
    )


@st.fragment(run_every=10)
def openclaw_heartbeat_fragment() -> None:
    settings = get_settings()
    host, port = openclaw_host_port(settings)
    st.markdown(f"**OpenClaw heartbeat** · TCP `{host}:{port}` · refresh **10s**")

    online = openclaw_reachable(settings=settings)
    record_openclaw_heartbeat_state(online)

    if online:
        st.markdown(
            '<div class="openclaw-pill openclaw-pulse">● OPENCLAW ONLINE</div>',
            unsafe_allow_html=True,
        )
        st.caption(f"HTTP probe: {fetch_openclaw_hint(settings)}")
    else:
        st.markdown(
            '<div class="openclaw-pill openclaw-offline">● ENGINE OFFLINE</div>',
            unsafe_allow_html=True,
        )

        def _wake_click() -> None:
            still_down = not openclaw_reachable(settings=get_settings())
            append_switchboard_log(
                "OpenClaw: Attempt to Wake Agents — manual probe "
                f"({'still OFFLINE' if still_down else 'now ONLINE'})",
                resource=HEARTBEAT_LOG_RESOURCE,
            )

        st.button(
            "Attempt to Wake Agents",
            type="primary",
            use_container_width=True,
            key="openclaw_wake_agents",
            on_click=_wake_click,
            help="Instant TCP re-check; start the OpenClaw gateway on this host if it stays offline.",
        )
        st.caption("Wake = immediate re-probe + audit log. Start the gateway service on Victus if the port stays closed.")

    st.markdown("**OpenClaw agents**")
    agents = [
        {"name": "OpenClaw Gateway", "role": f"TCP {port}", "state": "reachable" if online else "down"},
        {"name": "Coder Agent", "role": "Git / GitHub handoff", "state": "see Hive status"},
        {"name": "ISO Tools web", "role": "Vercel → Hostinger", "state": "migration watch"},
    ]
    st.dataframe(agents, use_container_width=True, hide_index=True)


@st.fragment(run_every=1)
def coder_agent_status_fragment() -> None:
    st.markdown("**Coder Agent Action**")
    t0 = st.session_state.get("coder_ship_t0")
    if t0 is None:
        st.markdown(
            '<div class="coder-panel"><span class="coder-status-line">Coder: Idle</span> — '
            "awaiting <strong>Ready to Ship</strong> from Harbor Master.</div>",
            unsafe_allow_html=True,
        )
        return

    elapsed = time.monotonic() - t0
    label = st.session_state.get("coder_ship_label") or "—"

    if elapsed < 3.0:
        st.warning(f"**Coder: Initializing Git…** — `{label}`")
    elif elapsed < 7.0:
        st.info(f"**Coder: Pushing to GitHub…** — `{label}`")
    else:
        st.success(f"**Coder: Handoff logged** — `{label}` (OpenClaw may continue worker-side).")

    if elapsed >= 11.0:
        st.session_state.coder_ship_t0 = None
        st.session_state.coder_ship_label = None
        st.session_state.coder_ship_path = None


def premium_features_sidebar() -> None:
    with st.sidebar:
        st.subheader("Premium Features")
        st.caption("Lemon Squeezy · Pro unlock for Menu Scraper (validation next).")
        st.text_input(
            "License Key",
            key="premium_license_key",
            type="password",
            placeholder="Paste your license key",
            help="Stored in session only until you add persistent + server validation.",
        )
        has_key = pro_license_key_entered()
        buy_url = str((get_settings().get("commerce") or {}).get("lemon_squeezy_buy_pro_url") or "").strip()

        if not has_key:
            if buy_url:
                st.link_button("Buy Pro License", buy_url, use_container_width=True)
            else:
                st.info(
                    "Add your **Lemon Squeezy checkout URL** under **System Settings → Commerce** "
                    "to show the purchase button."
                )
        else:
            st.success("Pro license on file. Menu Scraper logic will unlock after key validation is wired.")


def main() -> None:
    st.set_page_config(
        page_title="NBS MASTERPIECE OPS",
        page_icon="◆",
        layout="wide",
        initial_sidebar_state="collapsed",
    )
    inject_hc_css()
    init_session()
    premium_features_sidebar()

    if not st.session_state.logged_boot:
        append_switchboard_log("MASTERPIECE OPS dashboard session start")
        st.session_state.logged_boot = True

    st.title("NBS MASTERPIECE OPS")
    st.caption("Dash · GM · Mission control for Bill’s LG TV · Local-first · High contrast")

    settings = get_settings()
    agent_status_led_rail_fragment(settings)

    left, mid, right = st.columns([1.05, 1.62, 0.93], gap="medium")

    with left:
        st.subheader("AGENT HIVE")
        if delicious_catering_mission_live(settings):
            st.markdown(
                '<div class="mission-vertical-delicious">'
                '<div class="mission-vertical-delicious-title">Delicious Catering &amp; Events</div>'
                '<div class="mission-vertical-delicious-sub">ACTIVE PRIMARY OPS · Delicious Vault lane</div></div>',
                unsafe_allow_html=True,
            )
        render_hive_personality_peek(settings)
        openclaw_heartbeat_fragment()
        st.divider()
        coder_agent_status_fragment()
        st.divider()
        st.markdown("**Dash status channel** — quick reads for the wall.")

        for msg in st.session_state.hive_chat[-12:]:
            with st.chat_message("assistant" if msg["role"] == "dash" else "user"):
                st.write(msg["text"])

    with mid:
        st.subheader("INTELLIGENCE FEED · DELICIOUS DOSSIERS")
        render_intel_feed(settings)
        st.divider()
        st.subheader("VIBE COMMANDS · HOT LINK STACK")

        st.markdown("**Vibe commands** — queue for downstream automation (copy/paste friendly).")
        cmd = st.text_area("Vibe command", height=96, placeholder="e.g. /vibe audit iso-migration dry-run")
        c1, c2 = st.columns(2)
        with c1:
            if st.button("Log command", type="primary", use_container_width=True):
                if cmd.strip():
                    st.session_state.vibe_history.insert(
                        0, {"ts": _now_stamp(), "cmd": cmd.strip()}
                    )
                    append_switchboard_log(f"Vibe command: {cmd.strip()[:200]}")
                    trigger_vibe_intent_pulse()
                    st.rerun()
        with c2:
            if st.button("Clear queue", use_container_width=True):
                st.session_state.vibe_history = []
                st.rerun()

        if st.session_state.vibe_history:
            st.markdown("Recent")
            for item in st.session_state.vibe_history[:8]:
                st.code(f"{item['ts']} — {item['cmd']}", language=None)

        st.divider()
        st.subheader("HARBOR MASTER")
        engine_root = resolve_nbs_engine_root(settings)
        st.caption(
            f"Vibe-coded apps — scanning `{engine_root}` · GitHub = `.git/config` · "
            "Web = deploy markers · Generic folder names unlock **Rename** (Coder updates refs)"
        )
        if not engine_root.is_dir():
            st.error(
                f"NBS Engine path not found: `{engine_root}`. Open **System Settings** and set **paths.nbs_engine_root**, or deploy `config/settings.example.json` → `settings.local.json`."
            )
        else:
            app_folders = iter_engine_app_folders(engine_root)
            if not app_folders:
                st.warning("No app folders found at this level (hidden and `__pycache__` skipped).")
            else:
                for idx, folder in enumerate(app_folders):
                    gh = folder_on_github(folder)
                    web = folder_live_on_web(folder)
                    safe = "".join(c if (c.isalnum() or c in "-_") else "_" for c in folder.name)[:48]
                    rename_key = f"harbor_rename_{idx}_{safe}"
                    generic = is_generic_folder_name(folder.name)

                    cname, cgh, cweb, cbtn = st.columns([2.0, 1.05, 1.05, 1.2])
                    with cname:
                        wall_name = harbor_primary_display_name(folder.name)
                        st.markdown(
                            f'<span class="harbor-app-name">{wall_name}</span>',
                            unsafe_allow_html=True,
                        )
                        st.caption(str(folder.resolve()))
                    with cgh:
                        gh_on = "on" if gh else "off"
                        st.markdown(
                            f'<div class="harbor-light-row"><span class="harbor-dot {gh_on}"></span> On GitHub</div>',
                            unsafe_allow_html=True,
                        )
                    with cweb:
                        web_on = "on" if web else "off"
                        st.markdown(
                            f'<div class="harbor-light-row"><span class="harbor-dot {web_on}"></span> Live on Web</div>',
                            unsafe_allow_html=True,
                        )
                    with cbtn:
                        st.button(
                            "Ready to Ship",
                            key=f"harbor_rts_{idx}_{safe}",
                            use_container_width=True,
                            on_click=log_harbor_ready_to_ship,
                            kwargs={
                                "folder_name": folder.name,
                                "folder_path": str(folder.resolve()),
                            },
                        )

                    if generic:
                        st.markdown("**Rename** — *generic folder name; Coder will rename on disk + internal refs*")
                        st.text_input(
                            "New folder name",
                            placeholder="e.g. iso-registrar-dashboard",
                            key=rename_key,
                            label_visibility="collapsed",
                        )
                        st.button(
                            "Queue rename (OpenClaw Coder)",
                            key=f"harbor_rename_btn_{idx}_{safe}",
                            use_container_width=True,
                            on_click=queue_harbor_rename,
                            kwargs={
                                "old_name": folder.name,
                                "old_path": str(folder.resolve()),
                                "state_key": rename_key,
                            },
                        )

                    if idx < len(app_folders) - 1:
                        st.divider()

        st.divider()
        st.subheader("HOT LINKS")
        st.markdown("**Vercel deploy URLs & Hostinger migration** — *IDs live in **System Settings***")
        if "hot_links_snapshot" not in st.session_state:
            st.session_state.hot_links_snapshot = build_hot_links(settings)
        edited_links = st.data_editor(
            st.session_state.hot_links_snapshot,
            use_container_width=True,
            hide_index=True,
            num_rows="dynamic",
            column_config={
                "Vercel": st.column_config.TextColumn("Vercel / URL (https://…)"),
                "Migration Priority": st.column_config.SelectColumn(
                    "Migration Priority",
                    options=["URGENT", "HIGH", "MEDIUM", "LOW", "N/A"],
                ),
            },
        )
        if edited_links is not None:
            st.session_state.hot_links_snapshot = edited_links

    with right:
        tab_ops, tab_stg = st.tabs(["OPS & TELEMETRY", "SYSTEM SETTINGS"])

        with tab_ops:
            st.subheader("DELICIOUS CATERING & EVENTS")
            st.markdown(
                """
                **Production & hospitality lane** — Delicious Catering & Events ops stack.

                - **Digital presence** — site + guest-facing itineraries.
                - **Memoir** — drafts, print-ready exports, backup rhythm.
                - **Delicious Vault** — menu schema, plating notes, photographic assets (internal references).
                """
            )
            wl = settings.get("wendy_links") or {}
            memoir_u = (wl.get("memoir_url") or "").strip()
            recipe_u = (wl.get("recipe_vault_url") or "").strip()
            g1, g2 = st.columns(2)
            with g1:
                if memoir_u:
                    st.link_button("Open Memoir", memoir_u, use_container_width=True)
                else:
                    st.caption("Memoir URL — set in **System Settings**")
            with g2:
                if recipe_u:
                    st.link_button("Open Delicious Vault", recipe_u, use_container_width=True)
                else:
                    st.caption("Delicious Vault URL — assign under **System Settings**.")
            st.caption("No personal URLs are baked into the shipped repo — only `settings.local.json` on your machine.")

            st.divider()
            st.subheader("SYSTEM — VICTUS")
            cpu, mem = cpu_mem_snapshot()

            m1, m2, m3 = st.columns(3)
            with m1:
                st.metric("CPU %", f"{cpu:.1f}")
            with m2:
                st.metric("RAM used", f"{mem['used_gb']} / {mem['total_gb']} GB")
            with m3:
                st.metric("RAM %", f"{mem['percent']:.1f}")

            st.progress(min(mem["percent"] / 100.0, 1.0))
            st.caption(
                f"Available RAM: **{mem['available_gb']} GB** · polled via psutil (Victus-class)."
            )

            if st.button("Refresh telemetry", use_container_width=True):
                st.rerun()

        with tab_stg:
            st.subheader("SYSTEM SETTINGS")
            st.markdown(
                "Operator data for **you** only. Clone buyers get `config/settings.example.json` — "
                "they copy to `settings.local.json` (gitignored) and fill their own paths."
            )
            ps = settings.get("paths") or {}
            oc = settings.get("openclaw") or {}
            vc = settings.get("vercel") or {}
            wl_in = settings.get("wendy_links") or {}
            cm = settings.get("commerce") or {}

            with st.form("system_settings_form"):
                st.markdown("**Paths**")
                nbs_root_in = st.text_input(
                    "NBS Engine root (blank = auto: parent of this app)",
                    value=str(ps.get("nbs_engine_root") or ""),
                    placeholder=r"C:\path\to\NBS_Engine",
                )
                sb_log_in = st.text_input(
                    "Switchboard `agent_logs.json` (blank = default sibling `nbs-switchboard`)",
                    value=str(ps.get("switchboard_agent_log") or ""),
                )
                primary_ops_in = st.text_input(
                    "Primary operational workspace (blank → `{engine}/delicious-catering`)",
                    value=str(ps.get("primary_operational_root") or ""),
                    placeholder=r"C:\Users\...\NBS_Engine\delicious-catering",
                )
                st.markdown("**OpenClaw gateway**")
                och = st.text_input("Host", value=str(oc.get("host") or "127.0.0.1"))
                try:
                    ocp_val = int(oc.get("port") or 18789)
                except (TypeError, ValueError):
                    ocp_val = 18789
                ocp = st.number_input("Port", min_value=1, max_value=65535, value=ocp_val)

                st.markdown("**Vercel — project IDs** *(paste from Vercel dashboard)*")
                v_wendy_id = st.text_input(
                    "DCE primary Vercel project ID",
                    value=str(vc.get("wendy_project_id") or ""),
                )
                v_iso_id = st.text_input("ISO Tools — project ID", value=str(vc.get("iso_tools_project_id") or ""))
                v_isoa_id = st.text_input("ISO Agent — project ID", value=str(vc.get("iso_agent_project_id") or ""))
                v_isod_id = st.text_input("ISO Docs — project ID", value=str(vc.get("iso_docs_project_id") or ""))
                v_nb_id = st.text_input("North static — project ID", value=str(vc.get("north_static_project_id") or ""))

                st.markdown("**Vercel — deploy URLs**")
                v_wendy_u = st.text_input(
                    "DCE primary deploy URL",
                    value=str(vc.get("wendy_deploy_url") or ""),
                )
                v_iso_u = st.text_input("ISO Tools deploy URL", value=str(vc.get("iso_tools_deploy_url") or ""))
                v_isoa_u = st.text_input("ISO Agent deploy URL", value=str(vc.get("iso_agent_deploy_url") or ""))
                v_isod_u = st.text_input("ISO Docs deploy URL", value=str(vc.get("iso_docs_deploy_url") or ""))
                v_nb_u = st.text_input("North static deploy URL", value=str(vc.get("north_static_deploy_url") or ""))

                st.markdown("**DCE links · Ops tab**")
                w_mem = st.text_input("Memoir URL", value=str(wl_in.get("memoir_url") or ""))
                w_rec = st.text_input(
                    "Delicious Vault URL",
                    value=str(wl_in.get("recipe_vault_url") or ""),
                    help="Saved in settings as recipe_vault_url for backward compatibility.",
                )

                st.markdown("**Commerce (Lemon Squeezy)**")
                ls_buy = st.text_input(
                    "Buy Pro — checkout / store URL",
                    value=str(cm.get("lemon_squeezy_buy_pro_url") or ""),
                    placeholder="https://your-store.lemonsqueezy.com/checkout/buy/…",
                    help="Used for the sidebar **Buy Pro License** button when no key is entered.",
                )

                submitted = st.form_submit_button("Save System Settings", type="primary", use_container_width=True)

            if submitted:
                new_settings = deep_merge(
                    settings,
                    {
                        "paths": {
                            "nbs_engine_root": nbs_root_in.strip(),
                            "switchboard_agent_log": sb_log_in.strip(),
                            "primary_operational_root": primary_ops_in.strip(),
                        },
                        "openclaw": {"host": och.strip() or "127.0.0.1", "port": int(ocp)},
                        "vercel": {
                            "wendy_project_id": v_wendy_id.strip(),
                            "wendy_deploy_url": v_wendy_u.strip(),
                            "iso_tools_project_id": v_iso_id.strip(),
                            "iso_tools_deploy_url": v_iso_u.strip(),
                            "iso_agent_project_id": v_isoa_id.strip(),
                            "iso_agent_deploy_url": v_isoa_u.strip(),
                            "iso_docs_project_id": v_isod_id.strip(),
                            "iso_docs_deploy_url": v_isod_u.strip(),
                            "north_static_project_id": v_nb_id.strip(),
                            "north_static_deploy_url": v_nb_u.strip(),
                        },
                        "wendy_links": {"memoir_url": w_mem.strip(), "recipe_vault_url": w_rec.strip()},
                        "commerce": {"lemon_squeezy_buy_pro_url": ls_buy.strip()},
                    },
                )
                save_settings_local(new_settings)
                st.session_state.app_settings = new_settings
                st.session_state.pop("hot_links_snapshot", None)
                st.success("Saved to `config/settings.local.json`. Hot Links will reload from settings on next run.")
                st.rerun()

    docked_global = st.chat_input(
        "Global command · Dash · Switchboard — ⌘K in React OPS focuses the mirrored dock"
    )
    if docked_global:
        gtext = docked_global.strip()
        if gtext:
            st.session_state.hive_chat.append({"role": "dash", "text": gtext})
            append_switchboard_log(
                f"Global command (Streamlit): {gtext[:260]}",
                resource="NBS_MASTERPIECE_OPS/global-command",
                command_lane="streamlit_chat_input",
                raw_command=gtext[:800],
                target_agents=["*"],
                source_surface="NBS_MASTERPIECE_OPS_streamlit_global_command",
            )
            st.rerun()


if __name__ == "__main__":
    main()
