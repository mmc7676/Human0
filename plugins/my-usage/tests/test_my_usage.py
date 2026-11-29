"""Tests for skills/my-usage/scripts/my_usage.py.

Run from the plugin folder: python3 -m unittest discover -s tests -v
Expected numbers below were worked out by hand from the synthetic sample in
skills/my-usage/samples/projects, not copied from the script's output.
"""
import ast
import contextlib
import csv
import io
import json
import os
import shutil
import sys
import tempfile
import unittest
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SKILL = os.path.join(ROOT, "skills", "my-usage")
SCRIPT = os.path.join(SKILL, "scripts", "my_usage.py")
SAMPLES = os.path.join(SKILL, "samples", "projects")
sys.path.insert(0, os.path.dirname(SCRIPT))
import my_usage as su  # noqa: E402

MARK = "SAMPLE-CONTENT-DO-NOT-LEAK"
# request -> (input, output, cache write, cache read)
EXPECTED = {
    "msg_s1_a|req_s1_a": (12, 410, 9000, 0),       # streamed twice; the larger output wins
    "msg_s1_b|req_s1_b": (3, 620, 1500, 9000),
    "msg_s1_c|req_s1_c": (5, 300, 800, 10500),     # 2026-11-03T20:15-08:00 = 2026-11-04T04:15Z
    "msg_s1_sub1|req_s1_sub1": (2000, 150, 0, 0),
    "msg_s1_sub2|req_s1_sub2": (400, 90, 0, 2000),
    "msg_s2_a|req_s2_a": (7, 220, 4000, 0),
    "msg_s2_b|req_s2_b": (4, 180, 300, 4000),
    "msg_s3_a|req_s3_a": (1, 50, 0, 4300),
}
TOTAL = sum(sum(v) for v in EXPECTED.values())  # 49,852


class Base(unittest.TestCase):
    def setUp(self):
        self.home = tempfile.mkdtemp(prefix="my-usage-test-")

    def tearDown(self):
        shutil.rmtree(self.home, ignore_errors=True)

    def run_cli(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = su.main(list(args))
        return code, out.getvalue(), err.getvalue()

    def ledger(self):
        with open(su.ledger_path(self.home), newline="") as f:
            return list(csv.DictReader(f))


class ScanTests(Base):
    def test_scan_rows_and_dedupe(self):
        res = su.scan([SAMPLES], self.home)
        rows = {r["key"]: r for r in self.ledger()}
        self.assertEqual(set(rows), set(EXPECTED))
        for key, (i, o, cw, cr) in EXPECTED.items():
            r = rows[key]
            self.assertEqual((int(r["input_tokens"]), int(r["output_tokens"]),
                              int(r["cache_write_tokens"]), int(r["cache_read_tokens"])), (i, o, cw, cr), key)
        st = res["stats"]
        self.assertEqual(st["files"], 4)
        self.assertEqual(st["unreadable_lines"], 1)
        self.assertEqual(st["zero_usage_entries"], 1)
        self.assertEqual(st["entries_without_time"], 1)
        self.assertEqual(st["ledger_requests"], 8)
        self.assertEqual(rows["msg_s1_a|req_s1_a"]["ts_utc"], "2026-11-02T17:00:09Z")
        self.assertEqual(rows["msg_s1_c|req_s1_c"]["ts_utc"], "2026-11-04T04:15:00Z")

    def test_subagents_and_projects(self):
        su.scan([SAMPLES], self.home)
        rows = {r["key"]: r for r in self.ledger()}
        self.assertEqual(rows["msg_s1_sub1|req_s1_sub1"]["agent"], "subagent")
        self.assertEqual(rows["msg_s1_b|req_s1_b"]["agent"], "main")
        self.assertEqual(rows["msg_s3_a|req_s3_a"]["project"], "-Users-sample-notes")

    def test_rescan_is_idempotent_and_ledger_outlives_files(self):
        su.scan([SAMPLES], self.home)
        first = self.ledger()
        res = su.scan([SAMPLES], self.home)
        self.assertEqual(res["stats"]["new_requests"], 0)
        self.assertEqual(self.ledger(), first)
        # session files age out: the ledger keeps what it has seen
        empty = tempfile.mkdtemp()
        try:
            su.scan([empty], self.home)
            self.assertEqual(len(self.ledger()), 8)
        finally:
            shutil.rmtree(empty)

    def test_missing_folder_is_reported_not_fatal(self):
        missing = os.path.join(self.home, "no-such-projects")
        code, out, err = self.run_cli("scan", "--projects", missing, "--home", self.home)
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(out)["projects_dirs_found"], [])
        self.assertIn("No Claude Code session folder found", err)
        self.assertFalse(os.path.exists(su.ledger_path(self.home)))

    def test_only_session_transcripts_are_opened(self):
        root = os.path.join(self.home, "projects")
        shutil.copytree(SAMPLES, root)
        usage_line = json.dumps({"type": "assistant", "timestamp": "2026-11-05T10:00:00Z",
                                 "sessionId": "x", "requestId": "req_planted",
                                 "message": {"id": "msg_planted", "model": "m",
                                             "usage": {"input_tokens": 999, "output_tokens": 999}}})
        planted = [
            os.path.join(root, "-Users-sample-notes", "memory", "notes.jsonl"),
            os.path.join(root, "-Users-sample-notes", "22222222-aaaa-4bbb-8ccc-000000000002",
                         "tool-results", "out.jsonl"),
            os.path.join(root, "loose.jsonl"),
        ]
        for path in planted:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w") as f:
                f.write(usage_line + "\n")
        opened = sorted(os.path.relpath(p, root) for p in su.iter_session_files(root))
        self.assertEqual(len(opened), 4)
        self.assertTrue(all("memory" not in p and "tool-results" not in p for p in opened))
        res = su.scan([root], self.home)
        self.assertEqual(res["stats"]["files"], 4)
        self.assertNotIn("msg_planted|req_planted", {r["key"] for r in self.ledger()})

    def test_huge_or_infinite_counts_do_not_crash(self):
        self.assertEqual(su.as_count(float("inf")), 0)
        self.assertEqual(su.as_count(float("nan")), 0)
        self.assertEqual(su.as_count(-5), 0)
        self.assertEqual(su.as_count(12.0), 12)
        root = os.path.join(self.home, "projects", "-p")
        os.makedirs(root)
        with open(os.path.join(root, "s.jsonl"), "w") as f:
            f.write('{"type":"assistant","timestamp":"2026-11-05T10:00:00Z","sessionId":"s",'
                    '"requestId":"r","message":{"id":"m","model":"x","usage":{"input_tokens":1e400,'
                    '"output_tokens":7}}}\n')
        res = su.scan([os.path.join(self.home, "projects")], self.home)
        self.assertEqual(res["stats"]["ledger_requests"], 1)
        self.assertEqual(self.ledger()[0]["input_tokens"], "0")


class PrivacyTests(Base):
    def test_no_content_reaches_any_output(self):
        su.scan([SAMPLES], self.home)
        su.add_reading(self.home, "claude-app", 10, 20)
        html_path = os.path.join(self.home, "r.html")
        outputs = [self.run_cli("report", "--home", self.home, "--tz", "UTC")[1],
                   self.run_cli("report", "--home", self.home, "--json")[1],
                   self.run_cli("report", "--home", self.home, "--html", html_path)[1]]
        for name in os.listdir(self.home):
            p = os.path.join(self.home, name)
            if os.path.isfile(p):
                with open(p, encoding="utf-8") as f:
                    outputs.append(f.read())
        for text in outputs:
            self.assertNotIn(MARK, text)
            self.assertNotIn("echo ", text)
        self.assertEqual(su.LEDGER_FIELDS, ["key", "ts_utc", "session_id", "project", "agent", "model",
                                            "input_tokens", "output_tokens", "cache_write_tokens", "cache_read_tokens"])

    def test_script_has_no_network_code(self):
        with open(SCRIPT, encoding="utf-8") as f:
            tree = ast.parse(f.read())
        imported = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                imported.update(a.name.split(".")[0] for a in node.names)
            elif isinstance(node, ast.ImportFrom):
                imported.add((node.module or "").split(".")[0])
        for banned in ("socket", "urllib", "http", "ssl", "requests", "ftplib", "smtplib", "subprocess", "asyncio"):
            self.assertNotIn(banned, imported)

    def test_dashboard_loads_nothing_external(self):
        su.scan([SAMPLES], self.home)
        page = su.report_html(su.build_report(self.home, tz="UTC"))
        for needle in ("http://", "https://", "<script", "@import", "<link"):
            self.assertNotIn(needle, page)
        self.assertNotIn("<img", page)  # the script loads no bundled image


class ReadingTests(Base):
    def test_valid_reading(self):
        now = datetime(2026, 11, 29, 21, 0, tzinfo=timezone.utc)
        row = su.add_reading(self.home, "claude-app", "42", "67.5", "Weekly model limit", "12",
                             "in 2 hr", "Mon 9 AM", at="2026-11-29T12:30:00-08:00", now=now)
        self.assertEqual(row["read_at_utc"], "2026-11-29T20:30:00Z")
        self.assertEqual((row["session_pct"], row["weekly_pct"], row["extra_pct"]), ("42", "67.5", "12"))

    def test_rejects_bad_values(self):
        bad = [
            dict(where="claude-app", session_pct=101),
            dict(where="claude-app", weekly_pct=-1),
            dict(where="claude-app", session_pct="lots"),
            dict(where="claude-app"),
            dict(where="somewhere", session_pct=5),
            dict(where="claude-app", extra_pct=5),
            dict(where="claude-app", session_pct=5, at="yesterday"),
            dict(where="claude-app", session_pct=5, at="2999-01-01T00:00:00Z"),
        ]
        for kwargs in bad:
            with self.assertRaises(su.UsageError, msg=str(kwargs)):
                su.add_reading(self.home, **kwargs)
        self.assertFalse(os.path.exists(su.readings_path(self.home)))

    def test_cli_error_exit_code(self):
        code, _, err = self.run_cli("reading", "--where", "claude-app", "--session-pct", "150", "--home", self.home)
        self.assertEqual(code, 2)
        self.assertIn("0 to 100", err)


class ReportTests(Base):
    def setUp(self):
        super().setUp()
        su.scan([SAMPLES], self.home)

    def test_totals_and_views(self):
        rep = su.build_report(self.home, tz="UTC")
        m = rep["claude_code_measured"]
        self.assertEqual(m["totals"]["total_tokens"], TOTAL)
        self.assertEqual(TOTAL, 49852)
        self.assertEqual(m["totals"]["requests"], 8)
        self.assertEqual(m["sessions"], 3)
        self.assertEqual(m["totals"]["cache_read_tokens"], 29800)
        days = {d["name"]: d["total_tokens"] for d in m["by_day"]}
        self.assertEqual(days, {"2026-11-02": 25185, "2026-11-03": 8711, "2026-11-04": 15956})
        self.assertTrue(rep["checks"]["passed"])
        self.assertEqual(m["top_sessions"][0]["session_id"], "11111111-aaaa-4bbb-8ccc-000000000001")

    def test_time_zone_moves_days(self):
        rep = su.build_report(self.home, tz="America/Los_Angeles")
        days = {d["name"]: d["total_tokens"] for d in rep["claude_code_measured"]["by_day"]}
        # 2026-11-04T04:15Z is Nov 3 in Los Angeles; Nov 2 17:00Z is Nov 2 09:00 there
        self.assertEqual(days, {"2026-11-02": 25185, "2026-11-03": 8711 + 11605, "2026-11-04": 4351})

    def test_date_filter(self):
        rep = su.build_report(self.home, since="2026-11-03", until="2026-11-03", tz="UTC")
        t = rep["claude_code_measured"]["totals"]
        self.assertEqual((t["requests"], t["total_tokens"]), (2, 8711))
        with self.assertRaises(su.UsageError):
            su.build_report(self.home, since="2026-11-05", until="2026-11-01")
        with self.assertRaises(su.UsageError):
            su.build_report(self.home, since="Nov 5")

    def test_duplicate_rows_fail_the_check(self):
        path = su.ledger_path(self.home)
        with open(path, newline="") as f:
            rows = list(csv.DictReader(f))
        su.write_csv_atomic(path, su.LEDGER_FIELDS, rows + rows[:1])
        rep = su.build_report(self.home, tz="UTC")
        self.assertEqual(rep["checks"]["duplicate_requests_in_ledger"], 1)
        self.assertFalse(rep["checks"]["passed"])
        code, out, _ = self.run_cli("report", "--home", self.home, "--tz", "UTC")
        self.assertEqual(code, 1)
        self.assertIn("Checks: FAILED", out)

    def test_html_escapes_folder_names(self):
        evil = tempfile.mkdtemp()
        try:
            proj = os.path.join(evil, "<img src=x onerror=alert(1)>")
            os.makedirs(proj)
            with open(os.path.join(proj, "s.jsonl"), "w") as f:
                f.write(json.dumps({"type": "assistant", "timestamp": "2026-11-05T00:00:00Z", "sessionId": "s",
                                    "requestId": "r", "message": {"id": "m", "model": "<b>x</b>",
                                                                  "usage": {"input_tokens": 1, "output_tokens": 1}}}) + "\n")
            su.scan([evil], self.home)
            page = su.report_html(su.build_report(self.home, tz="UTC"))
            self.assertNotIn("<img src=x", page)
            self.assertNotIn("<b>x</b>", page)
            self.assertIn("&lt;img src=x onerror=alert(1)&gt;", page)
        finally:
            shutil.rmtree(evil)

    def test_empty_ledger_report(self):
        empty_home = tempfile.mkdtemp()
        try:
            code, out, _ = self.run_cli("report", "--home", empty_home, "--tz", "UTC")
            self.assertEqual(code, 0)
            self.assertIn("No Claude Code requests in the ledger", out)
            self.assertIn("Checks: passed", out)
        finally:
            shutil.rmtree(empty_home)

    def test_demo_runs_and_leaves_nothing_behind(self):
        tmp = tempfile.gettempdir()
        before = {n for n in os.listdir(tmp) if n.startswith("my-usage-demo-")}
        code, out, _ = self.run_cli("demo")
        self.assertEqual(code, 0)
        self.assertIn("8 requests in 3 sessions, 49,852 tokens in all.", out)
        self.assertIn("Checks: passed", out)
        after = {n for n in os.listdir(tmp) if n.startswith("my-usage-demo-")}
        self.assertEqual(after, before)

    def test_dashboard_does_not_load_bundled_files(self):
        with open(SCRIPT) as f:
            src = f.read()
        self.assertNotIn("assets", src)
        self.assertNotIn("base64", src)


class PackageTests(unittest.TestCase):
    def test_manifest_and_skill(self):
        with open(os.path.join(ROOT, ".claude-plugin", "plugin.json")) as f:
            manifest = json.load(f)
        self.assertEqual(manifest["name"], "my-usage")
        self.assertFalse(manifest["name"].startswith(("claude-", "anthropic-")))
        self.assertTrue(os.path.isfile(os.path.join(ROOT, manifest["icon"])))
        with open(os.path.join(SKILL, "SKILL.md"), encoding="utf-8") as f:
            text = f.read()
        front = text.split("---")[1]
        name = [l.split(":", 1)[1].strip() for l in front.splitlines() if l.startswith("name:")][0]
        desc = [l.split(":", 1)[1].strip() for l in front.splitlines() if l.startswith("description:")][0]
        self.assertEqual(name, "my-usage")
        self.assertNotIn("claude", name.lower())
        self.assertLessEqual(len(desc), 1024)
        self.assertNotIn("<", desc)

    def test_logo_is_the_original_file(self):
        import hashlib
        with open(os.path.join(SKILL, "assets", "human0-logo.jpg"), "rb") as f:
            self.assertEqual(hashlib.md5(f.read()).hexdigest(), "fa8c3749b13ccd609cb95d830eced336")


if __name__ == "__main__":
    unittest.main()
