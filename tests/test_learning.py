import json
from datetime import UTC, date, datetime, timedelta

import httpx
import pytest
from fastapi.testclient import TestClient

from api import main, store


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DB", tmp_path / "study.db")
    with TestClient(main.app) as c:
        yield c


def call(c, path, **data):
    result = c.post("/api/" + path, json=data)
    assert result.is_success, result.text
    return result.json()


def state(c):
    return c.get("/api/state").json()


def answer(c, **options):
    b = dict(id=1, language="python", mode="function", seconds=70, code="my attempt")
    return call(c, "judge", **(b | options))


@pytest.fixture
def fast(monkeypatch):
    def judge(p, lang, mode, code, cases):
        return dict(
            status="AC" if code != "wrong" else "WA",
            passed=int(code != "wrong"),
            total=1,
            runtime=20,
            details=[],
            error="",
        )

    monkeypatch.setattr("judge.judge", judge)


def test_catalog_and_examples(client):
    items = state(client)["problems"]
    assert len(items) == len({p["id"] for p in items}) == len({p["slug"] for p in items}) == 244
    assert [sum(key in p["lists"] for p in items) for key in store.LISTS] == [
        75,
        100,
        135,
        169,
        100,
        150,
    ]
    for n, title in [(1, "两数之和"), (3, "无重复字符的最长子串"), (206, "反转链表")]:
        assert store.problem(n)["title"] == title
    for p in items:
        d = main.detail(p["id"])
        assert d["examples"] and d["description"] and d["solutions"] and d["hints"]
        assert len(d["solutions"]) >= 2 and len(d["hints"]) >= 4
        assert all(s["name"] and s["explanation"] and s["code"] and s["time"] and s["space"]
                   for s in d["solutions"])
        assert all(any(s.get(key) for s in d["solutions"]) for key in ("java", "cpp"))
        assert len(d["starters"]) == 3
        assert all(s["function"] and s["acm"] for s in d["starters"].values())
    assert client.get("/api/problem/99999").status_code == 404


def test_independence_regrade_and_spacing(client, fast, monkeypatch):
    start = date(2026, 1, 10)

    def set_day(offset):
        day = start + timedelta(days=offset)
        monkeypatch.setattr(store, "today", lambda: day.isoformat())
        monkeypatch.setattr(store, "now", lambda: datetime.combine(day, datetime.min.time(), tzinfo=UTC))

    set_day(0)
    assert answer(client, cases=[dict(args=[[2, 7], 9])])["status"] == "AC"
    assert not state(client)["attempts"]
    x = answer(client, hinted=True)
    assert call(client, "rate", seq=x["seq"], rating=4)["level"] == 2
    assert x["due"] == "2026-01-11"
    set_day(1)
    assert state(client)["tasks"][0]["kind"] == "review"
    y = answer(client, mode="acm")
    assert call(client, "rate", seq=y["seq"], rating=4)["streak"] == 1
    assert call(client, "rate", seq=y["seq"], rating=3)["streak"] == 1
    answer(client)
    assert state(client)["progress"]["1"]["streak"] == 1
    assert client.post("/api/rate", json=dict(seq=x["seq"], rating=2)).status_code == 409
    set_day(4)
    answer(client)
    set_day(8)
    r = call(client, "recall", id=1, kind="template", seconds=60, text="dict()", rating=4)
    assert r["level"] != 5
    set_day(10)
    answer(client)
    assert state(client)["progress"]["1"]["level"] == 5
    answer(client, code="wrong")
    p = state(client)["progress"]["1"]
    assert p["level"] == 1 and p["solved"] and p["mistake"]


def test_switch_deck_only_changes_plan(client, fast):
    answer(client)
    call(client, "lesson", topic=0, seconds=1800)
    before = state(client)
    for deck in ("面试经典 150", "Hot 100", "Grind 75"):
        plan = call(client, "deck", deck=deck)
        current = state(client)
        assert plan == {"deck": deck, "tasks": current["tasks"]}
        assert current == before | {
            "settings": before["settings"] | {"deck": deck},
            "tasks": plan["tasks"],
        }
        ids = {p["id"] for p in current["problems"] if deck in p["lists"]}
        fresh = [t["id"] for t in plan["tasks"] if t["kind"] == "new"]
        assert fresh and set(fresh) <= ids
    assert client.post("/api/deck", json={"deck": "不存在"}).status_code == 422
    assert state(client) == current


def test_settings_backup_and_drafts(client, fast):
    s = state(client)["settings"]
    call(client, "settings", **s, key="do-not-export")
    for language, mode in [("cpp", "acm"), ("java", "function")]:
        call(client, "draft", id=1, mode=mode, language=language, code="hello", seconds=9, delta=9)
    assert state(client)["activity"][0]["seconds"] == 18
    assert len(client.get("/api/problem/1").json()["drafts"]) == 2
    call(client, "mark", id=1, key="notes", value="remember")
    call(client, "lesson", topic=0, seconds=30)
    answer(client)
    backup = client.get("/api/backup").json()
    assert "do-not-export" not in json.dumps(backup)
    call(client, "mark", id=1, key="notes", value="changed")
    call(client, "restore", **backup)
    assert state(client)["progress"]["1"]["notes"] == "remember"
    assert state(client)["settings"]["hasKey"]
    assert list(store.DB.parent.glob("before-restore-*"))
    backup["tables"]["settings"] = []
    assert client.post("/api/restore", json=backup).status_code == 422
    assert state(client)["progress"]["1"]["notes"] == "remember"
    assert (
        client.post("/api/settings", json=s, headers={"origin": "https://unrelated.example"}).status_code
        == 403
    )


def test_exam_isolation_and_timeout(client, fast):
    e = call(client, "exam", kind="笔试模拟", count=3, minutes=90, topic=0)
    pid = e["ids"][0]
    assert not client.get(f"/api/problem/{pid}?exam={e['id']}").json()["solutions"]
    body = dict(id=pid, mode="function", exam=e["id"], language="python", seconds=20, code="...")
    assert client.post("/api/judge", json=body).status_code == 409
    body["mode"] = "acm"
    call(client, "judge", **body)
    assert not client.get(f"/api/problem/{pid}").json()["drafts"]
    with store.db(True) as c:
        store.put(c, "exams", e["id"], e | {"ends": 1})
    assert state(client)["exams"][0]["ended"]
    assert client.post("/api/judge", json=body).status_code == 409


def test_coach_cache(client, monkeypatch):
    s = state(client)["settings"] | dict(model="mock", url="http://localhost:11000/v1")
    call(client, "settings", **s)
    calls = []

    class Fake:
        def __init__(self, **kw):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *a):
            pass

        def post(self, url, **kwargs):
            calls.append(url)
            return httpx.Response(
                200,
                request=httpx.Request("POST", url),
                json={"choices": [{"message": {"content": "先查补数"}}]},
            )

    monkeypatch.setattr(httpx, "Client", Fake)
    q = dict(id=1, language="python", question="hint")
    assert call(client, "coach", **q)["answer"] == "先查补数"
    assert call(client, "coach", **q)["cached"]
    assert calls == ["http://localhost:11000/v1/chat/completions"]


def test_testout_is_reversible_and_id_preserved(client, fast):
    e = call(client, "exam", kind="专题测试", count=2, minutes=45, topic=0)
    for pid in e["ids"]:
        answer(client, id=pid, exam=e["id"])
    call(client, "exam/update", id=e["id"], end=True)
    s = state(client)
    assert "0" in s["skipped"]
    assert s["tasks"][0]["kind"] == "lesson" and s["tasks"][0]["id"] == 1
    call(client, "resume", topic=0)
    assert state(client)["skipped"] == {}
    assert store.problem(state(client)["tasks"][0]["id"])["topic"] == 0


def test_time_budget_and_light_review():
    pool = [store.meta(x) for x in store.problems().values()]
    states = {1: dict(first="2025-01-01", due="2025-01-02", level=4, shortReviews=0)}
    assert store.daily_tasks(store.DEFAULT, states, pool, [])[0]["kind"] == "template"
    states[1]["shortReviews"] = 1
    assert store.daily_tasks(store.DEFAULT, states, pool, [])[0]["kind"] == "review"
    assert not store.daily_tasks(store.DEFAULT, states, pool, [], spent=180 * 60)


def test_interview_requires_explanation(client, fast):
    e = call(client, "exam", kind="技术面试", count=1, minutes=45, topic=0)
    body = dict(id=e["ids"][0], mode="function", exam=e["id"], language="python", seconds=20, code="...")
    assert client.post("/api/judge", json=body).status_code == 409
    call(client, "exam/update", id=e["id"], pid=body["id"], note="Invariant, time and space")
    assert call(client, "judge", **body)["status"] == "AC"
