#!/usr/bin/env python3
"""my-usage: a local ledger of Claude subscription usage.

It reads two sources and nothing else:

1. Claude Code session files on this machine
   (<config dir>/projects/<project>/<session>.jsonl and
   <config dir>/projects/<project>/<session>/subagents/*.jsonl, where
   <config dir> is $CLAUDE_CONFIG_DIR or ~/.claude). It opens no other folder
   there, such as memory/ or tool-results/. It parses each line and keeps
   only, from assistant entries: timestamp, sessionId, isSidechain,
   message.id, requestId, message.model and the four token counts in
   message.usage, plus the project folder name. Message text, tool calls and
   tool results are discarded in memory and never kept, printed or written.
2. Plan usage-meter readings that the user types in: the percent used of the
   session and weekly limits shown by Claude's usage bars or Claude Code's
   /usage screen. Those limits are shared by Claude and Claude Code.

Standard library only. It opens no network connection.

Usage:
  my_usage.py scan    [--projects DIR ...] [--home DIR]
  my_usage.py reading --where {claude-app,claude-code} [--session-pct N]
                       [--weekly-pct N] [--extra-label TEXT --extra-pct N]
                       [--session-resets TEXT] [--weekly-resets TEXT]
                       [--at ISO-TIME] [--home DIR]
  my_usage.py report  [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--tz ZONE]
                       [--json] [--html FILE] [--home DIR]
  my_usage.py demo    [--html FILE]
  my_usage.py paths   [--home DIR]
"""

import argparse
import csv
import hashlib
import html
import json
import math
import os
import re
import shutil
import sys
import tempfile
from collections import OrderedDict
from datetime import datetime, timedelta, timezone

VERSION = "1.0.0"

SKILL_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAMPLES_DIR = os.path.join(SKILL_DIR, "samples")

LEDGER_FIELDS = [
    "key", "ts_utc", "session_id", "project", "agent", "model",
    "input_tokens", "output_tokens", "cache_write_tokens", "cache_read_tokens",
]
TOKEN_FIELDS = ["input_tokens", "output_tokens", "cache_write_tokens", "cache_read_tokens"]
# message.usage key in the session file -> ledger column
USAGE_KEYS = OrderedDict([
    ("input_tokens", "input_tokens"),
    ("output_tokens", "output_tokens"),
    ("cache_creation_input_tokens", "cache_write_tokens"),
    ("cache_read_input_tokens", "cache_read_tokens"),
])
READING_FIELDS = [
    "reading_id", "read_at_utc", "recorded_at_utc", "where",
    "session_pct", "weekly_pct", "extra_label", "extra_pct",
    "session_resets", "weekly_resets",
]
WHERE_CHOICES = ("claude-app", "claude-code")

SCOPE_LINES = [
    "Measured: Claude Code requests from session files on this machine "
    "(token counts per request). Claude Code keeps these files for 30 days "
    "by default; the ledger keeps every request it has seen.",
    "Readings: plan usage-meter percentages you typed in. The plan's limits "
    "are shared by Claude (web, desktop, mobile, Claude Duet) and Claude Code, "
    "so a reading covers all of them together.",
    "Not measured per request: Claude app chats, Claude Duet and Claude Code "
    "sessions that ran in the cloud. They have no session files here; they "
    "show up only in the readings.",
    "Not covered: Claude Platform API (Console) usage and other accounts.",
    "Tokens are never converted into plan percentages: Anthropic does not "
    "publish the plan limits as token counts.",
]


class UsageError(Exception):
    """A user-facing error: bad arguments or values."""


# ----------------------------------------------------------------------------
# small helpers

_TS_RE = re.compile(
    r"^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?"
    r"(Z|[+-]\d{2}:?\d{2})?$"
)


def parse_ts(value):
    """Parse an ISO-8601 time into an aware UTC datetime, or None."""
    if not isinstance(value, str):
        return None
    m = _TS_RE.match(value.strip())
    if not m:
        return None
    y, mo, d, h, mi, s, tz = m.groups()
    try:
        dt = datetime(int(y), int(mo), int(d), int(h), int(mi), int(s))
    except ValueError:
        return None
    if tz in (None, "Z"):
        offset = timedelta(0)
    else:
        sign = 1 if tz[0] == "+" else -1
        digits = tz[1:].replace(":", "")
        offset = sign * timedelta(hours=int(digits[:2]), minutes=int(digits[2:]))
    return (dt - offset).replace(tzinfo=timezone.utc)


def fmt_ts(dt):
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def as_count(value):
    """A token count: a non-negative integer, else 0."""
    if isinstance(value, bool):
        return 0
    if isinstance(value, int):
        return value if value >= 0 else 0
    if isinstance(value, float) and math.isfinite(value) and value >= 0:
        return int(value)
    return 0


def as_text(value, limit=200):
    if not isinstance(value, str):
        return ""
    value = "".join(ch for ch in value if ch.isprintable())
    return value[:limit]


def home_dir(arg):
    if arg:
        return os.path.abspath(os.path.expanduser(arg))
    env = os.environ.get("MY_USAGE_HOME")
    if env:
        return os.path.abspath(os.path.expanduser(env))
    return os.path.join(os.path.expanduser("~"), ".my-usage")


def default_projects_dirs():
    config = os.environ.get("CLAUDE_CONFIG_DIR") or os.path.join(os.path.expanduser("~"), ".claude")
    return [os.path.join(os.path.abspath(os.path.expanduser(config)), "projects")]


def ledger_path(home):
    return os.path.join(home, "ledger.csv")


def readings_path(home):
    return os.path.join(home, "readings.csv")


def write_csv_atomic(path, fields, rows):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=".tmp-", dir=os.path.dirname(path))
    try:
        with os.fdopen(fd, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=fields)
            w.writeheader()
            for r in rows:
                w.writerow({k: r.get(k, "") for k in fields})
        os.replace(tmp, path)
    except BaseException:
        if os.path.exists(tmp):
            os.unlink(tmp)
        raise


def read_csv(path):
    if not os.path.exists(path):
        return []
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


# ----------------------------------------------------------------------------
# scan: Claude Code session files -> ledger rows


def _rank(row):
    return (int(row["output_tokens"]), sum(int(row[k]) for k in TOKEN_FIELDS))


def scan_file(path, root, stats):
    """Yield ledger rows from one session file. Reads only the allowed fields."""
    rel = os.path.relpath(path, root)
    parts = rel.split(os.sep)
    project = parts[0] if len(parts) > 1 else ""
    in_subagent_dir = "subagents" in parts[:-1]
    stem = os.path.splitext(parts[-1])[0]
    with open(path, encoding="utf-8", errors="replace") as f:
        for lineno, line in enumerate(f, 1):
            line = line.strip()
            if not line:
                continue
            stats["lines"] += 1
            try:
                obj = json.loads(line)
            except ValueError:
                stats["unreadable_lines"] += 1
                continue
            if not isinstance(obj, dict) or obj.get("type") != "assistant":
                continue
            msg = obj.get("message")
            if not isinstance(msg, dict):
                continue
            usage = msg.get("usage")
            if not isinstance(usage, dict):
                continue
            counts = {col: as_count(usage.get(src)) for src, col in USAGE_KEYS.items()}
            if not any(counts.values()):
                stats["zero_usage_entries"] += 1
                continue
            ts = parse_ts(obj.get("timestamp"))
            if ts is None:
                stats["entries_without_time"] += 1
                continue
            msg_id = as_text(msg.get("id"), 120)
            req_id = as_text(obj.get("requestId"), 120)
            if msg_id or req_id:
                key = "%s|%s" % (msg_id, req_id)
            else:
                key = "line:" + hashlib.sha256(("%s:%d" % (rel, lineno)).encode()).hexdigest()[:24]
            agent = "subagent" if (obj.get("isSidechain") is True or in_subagent_dir) else "main"
            row = {
                "key": key,
                "ts_utc": fmt_ts(ts),
                "session_id": as_text(obj.get("sessionId"), 120) or stem,
                "project": as_text(project, 200),
                "agent": agent,
                "model": as_text(msg.get("model"), 120) or "unknown",
            }
            row.update({k: str(v) for k, v in counts.items()})
            stats["usage_entries"] += 1
            yield row


def _listdir(path):
    try:
        return sorted(os.listdir(path))
    except OSError:
        return []


def _real_dir(path):
    return os.path.isdir(path) and not os.path.islink(path)


def iter_session_files(root):
    """Claude Code session transcripts only: <project>/<session>.jsonl and
    <project>/<session>/subagents/*.jsonl. Other folders, such as a project's
    memory/ or a session's tool-results/, are never opened."""
    for project in _listdir(root):
        pdir = os.path.join(root, project)
        if not _real_dir(pdir):
            continue
        for name in _listdir(pdir):
            path = os.path.join(pdir, name)
            if name.endswith(".jsonl") and os.path.isfile(path):
                yield path
            elif _real_dir(path):
                sub = os.path.join(path, "subagents")
                if not _real_dir(sub):
                    continue
                for fn in _listdir(sub):
                    spath = os.path.join(sub, fn)
                    if fn.endswith(".jsonl") and os.path.isfile(spath):
                        yield spath


def scan(projects_dirs, home):
    stats = OrderedDict((k, 0) for k in (
        "files", "lines", "usage_entries", "unreadable_lines",
        "zero_usage_entries", "entries_without_time",
        "new_requests", "updated_requests", "ledger_requests"))
    found_dirs = []
    rows = OrderedDict()
    for root in projects_dirs:
        if not os.path.isdir(root):
            continue
        found_dirs.append(root)
        for path in iter_session_files(root):
            stats["files"] += 1
            for row in scan_file(path, root, stats):
                old = rows.get(row["key"])
                if old is None or _rank(row) > _rank(old):
                    rows[row["key"]] = row
    path = ledger_path(home)
    ledger = OrderedDict((r["key"], r) for r in read_csv(path))
    for key, row in rows.items():
        old = ledger.get(key)
        if old is None:
            ledger[key] = row
            stats["new_requests"] += 1
        elif _rank(row) > _rank(old):
            ledger[key] = row
            stats["updated_requests"] += 1
    ordered = sorted(ledger.values(), key=lambda r: (r["ts_utc"], r["key"]))
    if ordered or os.path.exists(path):
        write_csv_atomic(path, LEDGER_FIELDS, ordered)
    stats["ledger_requests"] = len(ordered)
    return {"projects_dirs_checked": list(projects_dirs), "projects_dirs_found": found_dirs,
            "ledger": path, "stats": stats}


# ----------------------------------------------------------------------------
# readings: plan usage-meter values the user typed in


def _pct(name, value):
    if value is None:
        return ""
    try:
        v = float(value)
    except (TypeError, ValueError):
        raise UsageError("%s must be a number from 0 to 100" % name)
    if not (0 <= v <= 100) or v != v:
        raise UsageError("%s must be a number from 0 to 100, got %s" % (name, value))
    return ("%.1f" % v).rstrip("0").rstrip(".")


def add_reading(home, where, session_pct=None, weekly_pct=None, extra_label=None,
                extra_pct=None, session_resets=None, weekly_resets=None, at=None, now=None):
    if where not in WHERE_CHOICES:
        raise UsageError("--where must be one of: %s" % ", ".join(WHERE_CHOICES))
    row = {
        "where": where,
        "session_pct": _pct("--session-pct", session_pct),
        "weekly_pct": _pct("--weekly-pct", weekly_pct),
        "extra_label": as_text(extra_label or "", 60),
        "extra_pct": _pct("--extra-pct", extra_pct),
        "session_resets": as_text(session_resets or "", 60),
        "weekly_resets": as_text(weekly_resets or "", 60),
    }
    if not (row["session_pct"] or row["weekly_pct"] or row["extra_pct"]):
        raise UsageError("give at least one of --session-pct, --weekly-pct or --extra-pct")
    if row["extra_pct"] and not row["extra_label"]:
        raise UsageError("--extra-pct needs --extra-label (for example the model the limit is for)")
    now = now or datetime.now(timezone.utc)
    if at:
        read_at = parse_ts(at)
        if read_at is None:
            raise UsageError("--at must be an ISO time such as 2026-11-29T13:05:00-08:00")
        if read_at > now + timedelta(minutes=5):
            raise UsageError("--at is in the future")
    else:
        read_at = now
    row["read_at_utc"] = fmt_ts(read_at)
    row["recorded_at_utc"] = fmt_ts(now)
    path = readings_path(home)
    rows = read_csv(path)
    row["reading_id"] = "r%04d" % (len(rows) + 1)
    rows.append(row)
    rows.sort(key=lambda r: (r["read_at_utc"], r["reading_id"]))
    write_csv_atomic(path, READING_FIELDS, rows)
    return row


# ----------------------------------------------------------------------------
# report


def get_zone(name):
    if not name:
        return datetime.now().astimezone().tzinfo, "this machine's time zone"
    if name.upper() == "UTC":
        return timezone.utc, "UTC"
    try:
        from zoneinfo import ZoneInfo  # Python 3.9+
        return ZoneInfo(name), name
    except Exception:
        raise UsageError("unknown time zone %r (use an IANA name such as America/Los_Angeles, or UTC)" % name)


def _parse_day(value, flag):
    if not value:
        return None
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except ValueError:
        raise UsageError("%s must look like 2026-11-29" % flag)


def _blank():
    d = OrderedDict((k, 0) for k in TOKEN_FIELDS)
    d["total_tokens"] = 0
    d["requests"] = 0
    return d


def _add(acc, row):
    for k in TOKEN_FIELDS:
        acc[k] += int(row[k])
    acc["total_tokens"] += sum(int(row[k]) for k in TOKEN_FIELDS)
    acc["requests"] += 1


def build_report(home, since=None, until=None, tz=None):
    zone, zone_label = get_zone(tz)
    d0 = _parse_day(since, "--since")
    d1 = _parse_day(until, "--until")
    if d0 and d1 and d0 > d1:
        raise UsageError("--since is after --until")
    raw = read_csv(ledger_path(home))
    keys_seen = set()
    duplicates = 0
    rows = []
    for r in raw:
        if r.get("key") in keys_seen:
            duplicates += 1
            continue
        keys_seen.add(r.get("key"))
        ts = parse_ts(r.get("ts_utc"))
        if ts is None:
            continue
        day = ts.astimezone(zone).date()
        if (d0 and day < d0) or (d1 and day > d1):
            continue
        r = dict(r)
        r["_day"] = day.isoformat()
        r["_ts"] = ts
        rows.append(r)

    totals = _blank()
    by_day, by_model, by_project, by_agent, by_session = {}, {}, {}, {}, {}
    for r in rows:
        _add(totals, r)
        for table, key in ((by_day, r["_day"]), (by_model, r["model"]),
                           (by_project, r["project"] or "(none)"), (by_agent, r["agent"])):
            _add(table.setdefault(key, _blank()), r)
        s = by_session.setdefault(r["session_id"], _blank())
        _add(s, r)
        s.setdefault("project", r["project"] or "(none)")
        s["first"] = min(s.get("first", r["_ts"]), r["_ts"])
        s["last"] = max(s.get("last", r["_ts"]), r["_ts"])
        s.setdefault("models", set()).add(r["model"])

    def ordered(table, by_key=False):
        items = sorted(table.items(), key=(lambda kv: kv[0]) if by_key else (lambda kv: (-kv[1]["total_tokens"], kv[0])))
        return [OrderedDict([("name", k)] + list(v.items())) for k, v in items]

    top_sessions = []
    for sid, s in sorted(by_session.items(), key=lambda kv: (-kv[1]["total_tokens"], kv[0]))[:10]:
        top_sessions.append(OrderedDict([
            ("session_id", sid), ("project", s["project"]),
            ("first", fmt_ts(s["first"])), ("last", fmt_ts(s["last"])),
            ("models", sorted(s["models"])), ("requests", s["requests"]),
            ("total_tokens", s["total_tokens"]), ("cache_read_tokens", s["cache_read_tokens"]),
            ("output_tokens", s["output_tokens"]),
        ]))

    readings = []
    for r in read_csv(readings_path(home)):
        ts = parse_ts(r.get("read_at_utc"))
        if ts is None:
            continue
        day = ts.astimezone(zone).date()
        if (d0 and day < d0) or (d1 and day > d1):
            continue
        readings.append(OrderedDict((k, r.get(k, "")) for k in READING_FIELDS))

    days = ordered(by_day, by_key=True)
    checks = OrderedDict()
    for name, table in (("by_day", by_day), ("by_model", by_model), ("by_project", by_project), ("by_agent", by_agent)):
        checks[name + "_sums_match"] = (
            sum(v["total_tokens"] for v in table.values()) == totals["total_tokens"]
            and sum(v["requests"] for v in table.values()) == totals["requests"])
    checks["duplicate_requests_in_ledger"] = duplicates
    checks["passed"] = all(v for k, v in checks.items() if k.endswith("_sums_match")) and duplicates == 0

    share = (totals["cache_read_tokens"] / totals["total_tokens"]) if totals["total_tokens"] else 0.0
    return OrderedDict([
        ("tool", "my-usage %s" % VERSION),
        ("generated_at_utc", fmt_ts(datetime.now(timezone.utc))),
        ("time_zone", zone_label),
        ("range", OrderedDict([("since", since or (days[0]["name"] if days else "")),
                               ("until", until or (days[-1]["name"] if days else ""))])),
        ("scope", SCOPE_LINES),
        ("claude_code_measured", OrderedDict([
            ("totals", totals),
            ("sessions", len(by_session)),
            ("cache_read_share", round(share, 4)),
            ("by_day", days),
            ("by_model", ordered(by_model)),
            ("by_project", ordered(by_project)),
            ("by_agent", ordered(by_agent)),
            ("top_sessions", top_sessions),
        ])),
        ("plan_meter_readings", readings),
        ("checks", checks),
    ])


def _n(v):
    return "{:,}".format(int(v))


def report_text(rep):
    m = rep["claude_code_measured"]
    t = m["totals"]
    out = []
    out.append("my-usage %s report, %s to %s (%s)" % (
        VERSION, rep["range"]["since"] or "-", rep["range"]["until"] or "-", rep["time_zone"]))
    out.append("")
    out.append("Scope")
    out.extend("- " + s for s in rep["scope"])
    out.append("")
    out.append("Claude Code, measured on this machine")
    if not t["requests"]:
        out.append("- No Claude Code requests in the ledger for this range.")
    else:
        out.append("- %s requests in %s sessions, %s tokens in all." % (_n(t["requests"]), _n(m["sessions"]), _n(t["total_tokens"])))
        out.append("")
        out.append("| Kind | Tokens | Share |")
        out.append("|---|---:|---:|")
        for k, label in (("input_tokens", "Input"), ("output_tokens", "Output"),
                         ("cache_write_tokens", "Cache write"), ("cache_read_tokens", "Cache read")):
            out.append("| %s | %s | %.1f%% |" % (label, _n(t[k]), 100.0 * t[k] / t["total_tokens"]))
        for title, key, limit in (("By model", "by_model", 10), ("By project folder", "by_project", 10),
                                  ("Main session vs subagents", "by_agent", 5), ("By day", "by_day", 62)):
            out.append("")
            out.append(title)
            out.append("")
            out.append("| Name | Requests | Total tokens | Output | Cache read |")
            out.append("|---|---:|---:|---:|---:|")
            for r in m[key][:limit]:
                out.append("| %s | %s | %s | %s | %s |" % (
                    r["name"].replace("|", "/"), _n(r["requests"]), _n(r["total_tokens"]),
                    _n(r["output_tokens"]), _n(r["cache_read_tokens"])))
        out.append("")
        out.append("Top sessions")
        out.append("")
        out.append("| Session | Project folder | Last active (UTC) | Requests | Total tokens |")
        out.append("|---|---|---|---:|---:|")
        for s in m["top_sessions"]:
            out.append("| %s | %s | %s | %s | %s |" % (
                s["session_id"][:8], s["project"].replace("|", "/"), s["last"], _n(s["requests"]), _n(s["total_tokens"])))
    out.append("")
    out.append("Plan usage-meter readings (shared by Claude, Claude Duet and Claude Code)")
    if not rep["plan_meter_readings"]:
        out.append("- None recorded for this range.")
    else:
        out.append("")
        out.append("| Read at (UTC) | Where | Session % | Weekly % | Other limit | Resets |")
        out.append("|---|---|---:|---:|---|---|")
        for r in rep["plan_meter_readings"]:
            other = ("%s %s%%" % (r["extra_label"], r["extra_pct"])) if r["extra_pct"] else ""
            resets = "; ".join(x for x in (r["session_resets"] and "session " + r["session_resets"],
                                            r["weekly_resets"] and "weekly " + r["weekly_resets"]) if x)
            out.append("| %s | %s | %s | %s | %s | %s |" % (
                r["read_at_utc"], r["where"], r["session_pct"] or "-", r["weekly_pct"] or "-",
                other.replace("|", "/") or "-", resets.replace("|", "/") or "-"))
    c = rep["checks"]
    out.append("")
    out.append("Checks: %s (view sums match totals: %s; duplicate requests in ledger: %d)" % (
        "passed" if c["passed"] else "FAILED",
        "yes" if all(v for k, v in c.items() if k.endswith("_sums_match")) else "no",
        c["duplicate_requests_in_ledger"]))
    return "\n".join(out)


# ----------------------------------------------------------------------------
# HTML dashboard: one self-contained file, no scripts, no external requests

_CSS = """
:root{--bg:#fff;--ink:#14161c;--ink2:#5a6072;--line:#dde1ea;--zone:#f3f5f9;--strip:#2d3138;
--c1:#2a6fdb;--c2:#e8743b;--c3:#19a979;--c4:#a8acb8}
@media (prefers-color-scheme:dark){:root{--bg:#0f1115;--ink:#eceef3;--ink2:#a2a8b8;--line:#2a2f3a;
--zone:#171a21;--strip:#2d3138;--c1:#4a8ff0;--c2:#f08a55;--c3:#2fc191;--c4:#6c7282}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);
font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.strip{background:var(--strip);color:#fff;display:flex;gap:12px;align-items:center;padding:12px 18px}
.strip img{width:44px;height:44px;border-radius:8px;background:#fff}
.strip h1{margin:0;font-size:19px}.strip p{margin:0;font-size:12px;opacity:.85}
main{max-width:1040px;margin:0 auto;padding:16px}section{margin:0 0 22px}
h2{font-size:15px;margin:0 0 8px}.zone{background:var(--zone);border:1px solid var(--line);border-radius:10px;padding:10px 14px}
.zone ul{margin:4px 0 0;padding-left:18px}.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.tile{border:1px solid var(--line);border-radius:8px;padding:8px 12px}.tile b{display:block;font-size:22px}
.tile span{font-size:12px;color:var(--ink2)}table{border-collapse:collapse;width:100%;font-size:13px}
th,td{border-bottom:1px solid var(--line);padding:5px 8px;text-align:left}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
.legend{display:flex;gap:14px;font-size:12px;color:var(--ink2);margin-bottom:6px}.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px}
svg text{fill:var(--ink2);font-size:10px}.note{color:var(--ink2);font-size:12px}.bad{color:#c0392b;font-weight:600}
"""

_COLORS = (("input_tokens", "Input", "var(--c1)"), ("output_tokens", "Output", "var(--c2)"),
           ("cache_write_tokens", "Cache write", "var(--c3)"), ("cache_read_tokens", "Cache read", "var(--c4)"))


def _bars_svg(days):
    if not days:
        return '<p class="note">No Claude Code requests in this range.</p>'
    w, h, pad_l, pad_b, pad_t = 960, 220, 64, 26, 14
    plot_h = h - pad_b - pad_t
    peak = max(d["total_tokens"] for d in days) or 1
    slot = (w - pad_l) / float(len(days))
    bw = max(1.0, slot - 2)
    parts = ['<svg viewBox="0 0 %d %d" width="100%%" role="img" aria-label="Claude Code tokens per day">' % (w, h)]
    for frac in (0.5, 1.0):
        y = pad_t + plot_h * (1 - frac)
        parts.append('<line x1="%d" x2="%d" y1="%.1f" y2="%.1f" style="stroke:var(--line)"/>' % (pad_l, w, y, y))
        parts.append('<text x="%d" y="%.1f" text-anchor="end">%s</text>' % (pad_l - 6, y + 3, html.escape(_n(peak * frac))))
    for i, d in enumerate(days):
        x = pad_l + i * slot
        y = h - pad_b
        for key, label, color in _COLORS:
            seg = plot_h * d[key] / float(peak)
            if seg <= 0:
                continue
            y -= seg
            parts.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" style="fill:%s"><title>%s %s: %s</title></rect>' % (
                x, y, bw, seg, color, html.escape(d["name"]), label, _n(d[key])))
        if len(days) <= 16 or i % max(1, len(days) // 8) == 0:
            parts.append('<text x="%.1f" y="%d" text-anchor="middle">%s</text>' % (x + bw / 2, h - 8, html.escape(d["name"][5:])))
    parts.append("</svg>")
    return "".join(parts)


def _table(headers, rows):
    numeric = [bool(rows) and all(isinstance(r[i], int) for r in rows) for i in range(len(headers))]
    head = "".join('<th class="n">%s</th>' % html.escape(h) if numeric[i] else "<th>%s</th>" % html.escape(h)
                   for i, h in enumerate(headers))
    body = []
    for r in rows:
        cells = []
        for i, v in enumerate(r):
            if isinstance(v, int):
                cells.append('<td class="n">%s</td>' % _n(v))
            else:
                cells.append("<td>%s</td>" % html.escape(str(v)))
        body.append("<tr>%s</tr>" % "".join(cells))
    return "<table><thead><tr>%s</tr></thead><tbody>%s</tbody></table>" % (head, "".join(body))


def report_html(rep):
    m = rep["claude_code_measured"]
    t = m["totals"]
    e = html.escape
    tiles = [("Requests", _n(t["requests"])), ("Sessions", _n(m["sessions"])), ("Total tokens", _n(t["total_tokens"])),
             ("Output tokens", _n(t["output_tokens"])), ("Cache read share", "%.1f%%" % (100 * m["cache_read_share"]))]
    legend = "".join('<span><i style="background:%s"></i>%s</span>' % (c, e(l)) for _, l, c in _COLORS)
    readings = rep["plan_meter_readings"]
    c = rep["checks"]
    doc = [
        "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\">",
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
        "<title>My Usage report</title><style>%s</style></head><body>" % _CSS,
        "<div class=\"strip\"><div><h1>My Usage</h1><p>%s to %s, days in %s. Made by %s.</p></div></div>" % (
            e(rep["range"]["since"] or "-"), e(rep["range"]["until"] or "-"), e(rep["time_zone"]), e(rep["tool"])),
        "<main>",
        "<section class=\"zone\"><h2>What this covers</h2><ul>%s</ul></section>" % "".join("<li>%s</li>" % e(s) for s in rep["scope"]),
        "<section><h2>Claude Code, measured on this machine</h2><div class=\"tiles\">%s</div></section>" % "".join(
            "<div class=\"tile\"><b>%s</b><span>%s</span></div>" % (e(v), e(k)) for k, v in tiles),
        "<section><h2>Tokens per day</h2><div class=\"legend\">%s</div>%s</section>" % (legend, _bars_svg(m["by_day"])),
        "<section><h2>By model</h2>%s</section>" % _table(
            ["Model", "Requests", "Total tokens", "Output", "Cache read"],
            [[r["name"], r["requests"], r["total_tokens"], r["output_tokens"], r["cache_read_tokens"]] for r in m["by_model"]]),
        "<section><h2>By project folder</h2>%s</section>" % _table(
            ["Project folder", "Requests", "Total tokens", "Output", "Cache read"],
            [[r["name"], r["requests"], r["total_tokens"], r["output_tokens"], r["cache_read_tokens"]] for r in m["by_project"]]),
        "<section><h2>Main session vs subagents</h2>%s</section>" % _table(
            ["Agent", "Requests", "Total tokens", "Output", "Cache read"],
            [[r["name"], r["requests"], r["total_tokens"], r["output_tokens"], r["cache_read_tokens"]] for r in m["by_agent"]]),
        "<section><h2>Top sessions</h2>%s</section>" % _table(
            ["Session", "Project folder", "Last active (UTC)", "Requests", "Total tokens"],
            [[s["session_id"][:8], s["project"], s["last"], s["requests"], s["total_tokens"]] for s in m["top_sessions"]]),
        "<section><h2>Plan usage-meter readings</h2><p class=\"note\">Shared by Claude, Claude Duet and Claude Code. "
        "Only the values you typed in.</p>%s</section>" % (
            _table(["Read at (UTC)", "Where", "Session %", "Weekly %", "Other limit"],
                   [[r["read_at_utc"], r["where"], r["session_pct"] or "-", r["weekly_pct"] or "-",
                     ("%s %s%%" % (r["extra_label"], r["extra_pct"])) if r["extra_pct"] else "-"] for r in readings])
            if readings else "<p class=\"note\">None recorded for this range.</p>"),
        "<section class=\"note\">Checks: %s. Duplicate requests in ledger: %d.</section>" % (
            "passed" if c["passed"] else "<span class=\"bad\">FAILED</span>", c["duplicate_requests_in_ledger"]),
        "</main></body></html>",
    ]
    return "\n".join(doc)


# ----------------------------------------------------------------------------
# command line


def _write_html(path, rep):
    path = os.path.abspath(os.path.expanduser(path))
    d = os.path.dirname(path)
    if d:
        os.makedirs(d, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(report_html(rep))
    return path


def main(argv=None):
    p = argparse.ArgumentParser(prog="my_usage.py", description="Local ledger of Claude subscription usage.")
    p.add_argument("--version", action="version", version="my-usage %s" % VERSION)
    sub = p.add_subparsers(dest="cmd")

    ps = sub.add_parser("scan", help="add Claude Code requests from local session files to the ledger")
    ps.add_argument("--projects", action="append", help="a Claude Code projects folder (repeatable)")
    ps.add_argument("--home", help="ledger folder (default $MY_USAGE_HOME or ~/.my-usage)")

    pr = sub.add_parser("reading", help="record a plan usage-meter reading the user typed in")
    pr.add_argument("--where", required=True, choices=WHERE_CHOICES)
    pr.add_argument("--session-pct")
    pr.add_argument("--weekly-pct")
    pr.add_argument("--extra-label")
    pr.add_argument("--extra-pct")
    pr.add_argument("--session-resets")
    pr.add_argument("--weekly-resets")
    pr.add_argument("--at", help="when the bars were read, ISO time (default now)")
    pr.add_argument("--home")

    pp = sub.add_parser("report", help="summarize the ledger and readings")
    pp.add_argument("--since")
    pp.add_argument("--until")
    pp.add_argument("--tz")
    pp.add_argument("--json", action="store_true")
    pp.add_argument("--html")
    pp.add_argument("--home")

    pd = sub.add_parser("demo", help="run scan and report on the bundled synthetic sample")
    pd.add_argument("--html")

    pa = sub.add_parser("paths", help="show where the ledger and readings are kept")
    pa.add_argument("--home")

    a = p.parse_args(argv)
    try:
        if a.cmd == "scan":
            home = home_dir(a.home)
            dirs = [os.path.abspath(os.path.expanduser(x)) for x in (a.projects or default_projects_dirs())]
            res = scan(dirs, home)
            print(json.dumps(res, indent=2))
            if not res["projects_dirs_found"]:
                print("No Claude Code session folder found at: %s" % ", ".join(dirs), file=sys.stderr)
        elif a.cmd == "reading":
            row = add_reading(home_dir(a.home), a.where, a.session_pct, a.weekly_pct, a.extra_label,
                              a.extra_pct, a.session_resets, a.weekly_resets, a.at)
            print(json.dumps(row, indent=2))
        elif a.cmd == "report":
            rep = build_report(home_dir(a.home), a.since, a.until, a.tz)
            if a.html:
                print("Dashboard written: %s" % _write_html(a.html, rep), file=sys.stderr)
            print(json.dumps(rep, indent=2, default=str) if a.json else report_text(rep))
            if not rep["checks"]["passed"]:
                return 1
        elif a.cmd == "demo":
            home = tempfile.mkdtemp(prefix="my-usage-demo-")
            try:
                scan([os.path.join(SAMPLES_DIR, "projects")], home)
                add_reading(home, "claude-app", 34, 58, session_resets="in 3 hr", weekly_resets="Mon 9:00 AM",
                            at="2026-11-02T18:00:00Z")
                add_reading(home, "claude-code", 61, 63, at="2026-11-03T21:30:00Z")
                rep = build_report(home, tz="UTC")
            finally:
                shutil.rmtree(home, ignore_errors=True)
            if a.html:
                print("Dashboard written: %s" % _write_html(a.html, rep), file=sys.stderr)
            print(report_text(rep))
            print("\n(Demo data is synthetic. Its temporary ledger was deleted; your own ledger was not touched.)")
        elif a.cmd == "paths":
            home = home_dir(a.home)
            print(json.dumps({"ledger": ledger_path(home), "readings": readings_path(home),
                              "claude_code_projects": default_projects_dirs()}, indent=2))
        else:
            p.print_help()
            return 2
    except UsageError as err:
        print("my-usage: %s" % err, file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
