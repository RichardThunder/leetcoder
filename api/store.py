"""Local study records. A write transaction includes the attempt and its FSRS update."""

import json
import math
import os
import sqlite3
from contextlib import contextmanager
from datetime import UTC, date, datetime, timedelta
from functools import lru_cache
from pathlib import Path

from fastapi import HTTPException
from fsrs import Card, Rating, Scheduler

ROOT = Path(__file__).resolve().parents[1]
DB = Path(os.getenv("LEETCODER_DB", ROOT / "data/study.db"))
SCHEDULER = Scheduler(enable_fuzzing=False, maximum_interval=90)
LISTS = ["Grind 75", "Grind 100", "Grind 135", "Grind 169", "Hot 100", "面试经典 150"]
LIMIT = {"Easy": 15, "Medium": 30, "Hard": 45}
DEFAULT = dict(
    deck="Grind 100",
    goal=180,
    daily=3,
    language="python",
    mode="function",
    deadline="",
    theme="dark",
    notify=False,
    reminder="09:00",
    model="",
    url="",
    key="",
)
SCHEMA = """
create table if not exists settings (id integer primary key, value text);
create table if not exists progress (id integer primary key, value text);
create table if not exists drafts (id integer, language text, mode text, exam integer, code text,
  seconds integer, hinted integer, tries integer, primary key(id,language,mode,exam));
create table if not exists attempts (seq integer primary key, id integer, day text, at text,
  exam integer, language text, mode text, status text, passed integer, total integer, seconds integer,
  hinted integer, code text, snapshot text, rating integer, tag text, result text);
create index if not exists by_problem on attempts(id,seq);
create table if not exists activity (day text, id integer, kind text, seconds integer, primary key(day,id,kind));
create table if not exists exams (id integer primary key, value text);
create table if not exists coaching (hash text primary key, reply text);
"""
TABLES = ("settings", "progress", "drafts", "attempts", "activity", "exams", "coaching")


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def today():
    return date.today().isoformat()


def now():
    return datetime.now(UTC)


@contextmanager
def db(write=False):
    DB.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(DB, timeout=12)
    con.row_factory = sqlite3.Row
    try:
        if write:
            con.execute("BEGIN IMMEDIATE")
        yield con
        con.commit()
    finally:
        con.close()


def initialize():
    with db() as c:
        c.execute("pragma journal_mode=wal")
        c.executescript(SCHEMA)
        c.execute("insert or ignore into settings values (1,?)", (dump(dict(DEFAULT, start=today())),))
    DB.chmod(0o600)


@lru_cache
def problems():
    return {p["id"]: p for p in json.loads((ROOT / "content/problems.json").read_text())}


def problem(pid):
    if pid not in problems():
        raise HTTPException(404, "题目不存在")
    return problems()[pid]


def meta(p):
    return {k: p[k] for k in ("id", "title", "en", "slug", "topic", "difficulty", "lists")}


def get(c, table, key, default=None):
    row = c.execute(f"select value from {table} where id=?", (key,)).fetchone()
    return json.loads(row[0]) if row else (default or {})


def put(c, table, key, value):
    c.execute(f"insert or replace into {table} values(?,?)", (key, dump(value)))


def settings(c):
    return DEFAULT | get(c, "settings", 1)


def progress(c):
    return {row[0]: json.loads(row[1]) for row in c.execute("select * from progress")}


def activity(c, pid, kind, seconds):
    if seconds > 0:
        c.execute(
            """insert into activity values (?,?,?,?) on conflict(day,id,kind)
                     do update set seconds=seconds+excluded.seconds""",
            (today(), pid, kind, seconds),
        )


def schedule(c, attempt, rating):
    """Recompute from the pre-attempt snapshot so changing a rating never reviews twice."""
    a = dict(attempt)
    prev = json.loads(a["snapshot"])
    current = get(c, "progress", a["id"])
    full = a["mode"] in ("function", "acm")
    passed = a["status"] == "AC"
    dt = datetime.fromisoformat(a["at"])
    day = a["day"]
    assisted = bool(a["hinted"])
    if full and not passed:
        rating = 1
    if assisted:
        rating = min(2, rating)
    card = Card.from_json(prev["card"]) if "card" in prev else Card()
    card, _ = SCHEDULER.review_card(card, Rating(rating), review_datetime=dt)
    gap = max(1, (card.due - dt).days)
    if (
        not prev.get("card")
        or rating < 3
        or (full and a["seconds"] > LIMIT[problem(a["id"])["difficulty"]] * 60)
    ):
        gap = 1
    elif not full:
        gap = min(3, gap)
    else:
        gap = min(gap, [1, 3, 7, 14, 30, 60, 90][min(prev.get("streak", 0), 6)])
    # A same-day resubmission cannot count as another successful spaced repetition.
    streak = prev.get("streak", 0)
    level = prev.get("level", 0)
    current["goodDay"] = prev.get("goodDay")
    current["shortReviews"] = 0 if full else prev.get("shortReviews", 0) + 1
    current["lastStatus"] = a["status"]
    if rating == 1:
        streak, level = 0, 1
    elif full:
        if assisted:
            level, streak = 2, 0
        elif rating == 2 or a["seconds"] > LIMIT[problem(a["id"])["difficulty"]] * 60:
            level, streak = 3, 0
        else:
            streak += int(prev.get("goodDay") != day)
            level = 5 if streak >= 3 else 4
            current["goodDay"] = day
    elif rating == 2:
        level = min(3, level)
    if full and passed:
        current["solved"] = True
    due = date.fromisoformat(day) + timedelta(days=gap)
    card.due = dt + timedelta(days=gap)
    current.update(
        level=level,
        streak=streak,
        due=due.isoformat(),
        card=card.to_json(),
        last=day,
        lastSeq=a["seq"],
        rating=rating,
    )
    put(c, "progress", a["id"], current)
    c.execute("update attempts set rating=? where seq=?", (rating, a["seq"]))
    return current


def record(c, pid, language, mode, exam, code, seconds, hinted, result, rating, tag=""):
    day = today()
    state = get(c, "progress", pid)
    state.setdefault("first", day)
    snap = {k: state[k] for k in ("card", "level", "streak", "goodDay", "shortReviews") if k in state}
    # Keep only one diagnostic per attempt. Large custom / stress inputs never enter the DB.
    details = result.get("details", [])
    bad = next((d for d in details if d.get("status") != "AC"), {})
    diagnostic = {k: str(v)[:1800] for k, v in bad.items()} | {"error": result.get("error", "")[:3000]}
    seq = c.execute(
        """insert into attempts(id,day,at,exam,language,mode,status,passed,total,
         seconds,hinted,code,snapshot,rating,tag,result) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (
            pid,
            day,
            now().isoformat(),
            exam,
            language,
            mode,
            result["status"],
            result["passed"],
            result["total"],
            seconds,
            hinted,
            code,
            dump(snap),
            rating,
            tag,
            dump(diagnostic),
        ),
    ).lastrowid
    if tag:
        state["mistake"] = tag
    put(c, "progress", pid, state)
    row = c.execute("select * from attempts where seq=?", (seq,)).fetchone()
    return seq, schedule(c, row, rating)


def daily_tasks(s, states, pool, completed, spent=0, skipped=()):
    day = today()
    scope = [p for p in pool if s["deck"] in p["lists"]]
    ordered = sorted(scope, key=lambda p: (p["topic"], LIMIT[p["difficulty"]]))
    due = sorted(
        [p for p in pool if states.get(p["id"], {}).get("due", "9999") <= day],
        key=lambda p: (states[p["id"]]["due"], states[p["id"]]["level"]),
    )
    minutes = max(0, s["goal"] - spent // 60)
    tasks = []
    for p in due:
        if minutes <= 0:
            break
        state = states[p["id"]]
        # Lightweight recall must eventually alternate with a full timed re-solve.
        level = state["level"] if state.get("shortReviews", 0) < 1 else 0
        kind, cost = (
            ("recall", 2)
            if level == 5
            else ("template", 5)
            if level == 4
            else ("review", LIMIT[p["difficulty"]])
        )
        if cost > minutes and tasks:
            break
        tasks.append(dict(kind=kind, id=p["id"], minutes=cost))
        minutes -= cost
    fresh = [
        p for p in ordered if not states.get(p["id"], {}).get("first") and p["topic"] not in skipped
    ]
    target = s["daily"]
    if s["deadline"]:
        days = max(1, (date.fromisoformat(s["deadline"]) - date.today()).days + 1)
        target = min(20, max(target, math.ceil(len(fresh) / days)))
    new_today = sum(states.get(p["id"], {}).get("first") == day for p in scope)
    lessons = set(completed)
    for p in fresh[: max(0, target - new_today)]:
        if minutes <= 0:
            break
        topic = p["topic"]
        cost = LIMIT[p["difficulty"]]
        if topic not in lessons:
            if minutes < 15 and tasks:
                break
            tasks.append(dict(kind="lesson", id=topic, minutes=15))
            minutes -= 15
            lessons.add(topic)
        if minutes < cost and (due or any(t["kind"] == "new" for t in tasks)):
            break
        tasks.append(dict(kind="new", id=p["id"], minutes=cost))
        minutes -= cost
    return tasks
