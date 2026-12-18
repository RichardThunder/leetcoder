"""End-to-end checks with an isolated DB. Install playwright and Chromium before running."""

import os
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import httpx
from playwright.sync_api import expect, sync_playwright


def check_route(page, base):
    page.goto(base + "/#/route")
    selector = page.get_by_label("切换训练题单")
    expect(selector).to_have_value("Grind 100")
    page.locator(".route-row").nth(1).click()
    rows = page.locator(".route-card").nth(1).locator(".problem-row")
    expect(rows).to_have_count(7)
    page.evaluate("""() => {
        window.kept = ['.sidebar', '.topbar', '.page', '.deck select', '.route-info']
            .map(s => document.querySelector(s))
    }""")
    calls = []
    held = []

    def record(request):
        if "/api/" in request.url:
            calls.append(request.url.split("/api/")[1])

    page.on("request", record)
    page.route("**/api/deck", lambda route: held.append(route), times=1)
    with page.expect_request("**/api/deck"):
        selector.select_option("面试经典 150")
    # Keep the first request in flight. All route data should update locally.
    expect(rows).to_have_count(12)
    assert page.locator(".route-row .bar > div").first.evaluate("el => el.style.width") == "7%"
    expect(page.locator(".pagehead")).to_contain_text("/ 150 题")
    expect(page.locator(".route-row").first).to_contain_text("1 / 15 题")
    assert held[0].request.post_data_json == {"deck": "面试经典 150"}
    selector.select_option("Grind 75")
    expect(rows).to_have_count(5)
    selector.select_option("Hot 100")
    expect(rows).to_have_count(8)
    held[0].continue_()
    expect(page.locator(".deck")).to_have_attribute("aria-busy", "false")
    expect(selector).to_have_value("Hot 100")
    assert httpx.get(base + "/api/state").json()["settings"]["deck"] == "Hot 100"

    page.route("**/api/deck", lambda route: route.abort(), times=1)
    selector.select_option("Grind 169")
    expect(page.locator(".toast[role=alert]")).to_contain_text("保存失败")
    expect(selector).to_have_value("Hot 100")
    expect(rows).to_have_count(8)

    selector.select_option("面试经典 150")
    expect(page.locator(".deck")).to_have_attribute("aria-busy", "false")
    expect(rows).to_have_count(12)
    assert page.evaluate("window.kept.every(node => node.isConnected)")
    assert calls == ["deck"] * 4, calls
    page.remove_listener("request", record)
    page.reload()
    expect(selector).to_have_value("面试经典 150")
    expect(page.locator(".pagehead")).to_contain_text("1 / 150 题")


def check(base):
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={"width": 1366, "height": 900})
        page.set_default_timeout(20000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)

        def button(name):
            return page.get_by_role("button", name=name, exact=True)

        def click(name):
            button(name).first.click()

        def paste(code):
            page.locator(".monaco-editor .view-lines").first.click()
            page.keyboard.press("Control+a")
            page.context.grant_permissions(["clipboard-write", "clipboard-read"])
            page.evaluate("(value)=>navigator.clipboard.writeText(value)", code)
            page.keyboard.press("Control+v")

        def visit(route):
            page.goto(base + "/#/" + route)

        visit("home")
        expect(page.locator(".tasks")).to_contain_text("1. 两数之和")
        page.keyboard.press("Control+k")
        for value in ["3", "#3", "LC 3"]:
            page.locator(".modal input").fill(value)
            expect(page.locator(".results .problem-row")).to_have_count(1)
            expect(page.locator(".results")).to_contain_text("无重复字符的最长子串")
        page.keyboard.press("Escape")
        click("开始训练")
        expect(page.locator(".page")).to_contain_text("逐步推演")
        visit("solve/1")
        expect(page.locator("h1")).to_contain_text("1. 两数之和")
        code = """class Solution:
    def twoSum(self, nums, target):
        d = {}
        for i,x in enumerate(nums):
            if target-x in d: return [d[target-x],i]
            d[x] = i"""
        paste(code)
        page.wait_for_timeout(1100)
        page.reload()
        expect(page.locator(".view-lines").first).to_contain_text("enumerate")
        click("运行")
        expect(page.locator(".console-body h2")).to_have_text("通过")
        click("提交")
        expect(page.locator(".console-body")).to_contain_text("下次复习")
        click("顺利完成")
        click("历史")
        expect(page.locator(".pane-scroll")).to_contain_text("AC")
        page.locator(".editor-head select").last.select_option("acm")
        expect(page.locator(".pane-scroll")).to_contain_text("ACM 输入输出格式")
        page.reload()
        expect(page.locator(".editor-head select").last).to_have_value("acm")
        paste(
            "n,t=map(int,input().split())\na=list(map(int,input().split()))\nd={}\nfor i,x in enumerate(a):\n    if t-x in d:\n        print(d[t-x],i)\n        break\n    d[x]=i"
        )
        click("提交")
        expect(page.locator(".console-body")).to_contain_text("下次复习")
        page.locator(".editor-head select").last.select_option("function")
        expect(page.locator(".view-lines").first).to_contain_text("target-x")
        click("题解")
        expect(page.locator(".pane-scroll")).to_contain_text("解法对照")
        visit("review")
        page.locator(".tabs button").nth(1).click()
        click("思路回忆")
        click("查看参考解法")
        click("比较困难")
        expect(page.locator(".modal")).to_have_count(0)
        check_route(page, base)
        visit("home")
        page.locator(".deck select").select_option("Grind 135")
        expect(page.locator(".legend")).to_contain_text("134")
        visit("exams")
        page.get_by_text("笔试模拟", exact=True).click()
        click("开始模拟")
        expect(page.locator(".editor-head select").last).to_be_disabled()
        expect(button("题解")).to_have_count(0)
        click("交卷")
        click("确认")
        expect(page.locator(".history-line")).to_contain_text("0 分")
        visit("stats")
        expect(page.locator(".metrics")).to_contain_text("100%")
        for width in [390, 1100]:
            page.set_viewport_size({"width": width, "height": 850})
            for name in ["library", "settings", "review", "route", "home", "solve/1", "academy/3"]:
                visit(name)
                page.wait_for_timeout(400)
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), (
                    name,
                    width,
                )
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    assert (root / "web/dist/index.html").exists(), "Build the frontend first"
    with tempfile.TemporaryDirectory() as temp:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        base = f"http://127.0.0.1:{port}"
        process = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "uvicorn",
                "api.main:app",
                "--port",
                str(port),
                "--log-level",
                "warning",
            ],
            cwd=root,
            env=os.environ | {"LEETCODER_DB": temp + "/test.db"},
        )
        try:
            for _ in range(60):
                try:
                    if httpx.get(base + "/api/state").is_success:
                        break
                except httpx.ConnectError:
                    time.sleep(0.15)
            check(base)
            print("Browser checks passed")
        finally:
            process.terminate()
            process.wait()
