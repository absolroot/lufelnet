"""Run against a full Jekyll build: python scripts/build/test-pull-calc-browser.py <build-dir>."""

import argparse
from datetime import datetime, timezone
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except ConnectionError:
            pass  # Reloading or closing a page can cancel pending image loads.


def open_planner(context, origin, language="kr", date=(2026, 12, 6), route_schedule=None):
    page = context.new_page()
    page.clock.set_fixed_time(datetime(*date, 3, tzinfo=timezone.utc))
    page.route("**/*", lambda request: request.continue_()
               if request.request.url.startswith((origin, "https://cdn.jsdelivr.net/npm/chart.js@4.4.1/"))
               else request.abort())
    if route_schedule is not None:
        page.route("**/apps/schedule/data.js?*", route_schedule)
    page.add_init_script(
        """localStorage.setItem('lufel_allowlist_notice_v1', String(Date.now() + 1000000000));"""
    )
    page.goto(f"{origin}/{language}/pull-calc/", wait_until="domcontentloaded")
    page.wait_for_function("window.pullSimulator?.scheduleReleases.length > 0")
    return page


def row(page, banner_id):
    return page.locator(f'[data-order-banner="{banner_id}"]')


def order(page):
    return page.locator("[data-order-banner]:has(.char-card:not(.released))").evaluate_all(
        "(rows) => rows.map(row => row.dataset.orderBanner)"
    )


def date_for(page, banner_id):
    return row(page, banner_id).locator("time").get_attribute("datetime")


def stored_moves(page):
    return page.evaluate("JSON.parse(localStorage.getItem('pullCalc_scheduleMoves'))?.global || []")


def drag_points(page, source, anchor, after=False):
    portrait = row(page, source).locator(".planner-order-portrait").first
    target = row(page, anchor).locator(".char-card").first
    portrait.scroll_into_view_if_needed()
    target.scroll_into_view_if_needed()
    page.locator('.timeline-viewport').evaluate(
        "element => element.scrollIntoView({block: 'center', inline: 'nearest', behavior: 'instant'})"
    )
    handle = portrait.bounding_box()
    destination = target.bounding_box()
    return (
        (handle["x"] + handle["width"] / 2, handle["y"] + handle["height"] / 2),
        (destination["x"] + destination["width"] * (0.75 if after else 0.25),
         handle["y"] + handle["height"] / 2)
    )


def test_desktop(context, origin):
    page = open_planner(context, origin)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    for banner in ("narumi", "aigis"):
        page.locator(f'.char-card[data-banner-id="{banner}"]').click()
    expect(page.locator("#planCount")).to_have_text("(2)")
    avatar_link = row(page, "aigis").locator(".char-avatar-link")
    avatar_link.evaluate("link => link.addEventListener('click', event => event.preventDefault(), { once: true })")
    avatar_link.click()
    expect(page.locator("#planCount")).to_have_text("(2)")

    expect(page.locator("#plannerOrderEditor")).to_have_count(0)
    first_date = date_for(page, "narumi")
    default = order(page)
    timeline = page.locator(".timeline-viewport")
    timeline.evaluate("(element) => { element.scrollLeft = 180; }")
    start, end = drag_points(page, "aigis", "narumi")
    previous_scroll = timeline.evaluate("(element) => element.scrollLeft")
    assert previous_scroll > 0
    page.mouse.move(*start)
    page.mouse.down()
    page.mouse.move(*end, steps=12)
    expect(row(page, "narumi")).to_have_class(re.compile(r"\bplanner-order-drop-before\b"))
    expect(page.locator(".planner-order-preview img.char-avatar")).to_be_visible()
    assert stored_moves(page) == []
    page.mouse.up()
    expect(page.locator("#plannerOrderStatus")).to_contain_text("반영")
    assert date_for(page, "aigis") == first_date
    assert timeline.evaluate("(element) => element.scrollLeft") == previous_scroll
    assert order(page).index("aigis") < order(page).index("narumi")
    assert page.evaluate(
        "pullSimulator.balanceHistory.filter(point => point.isTarget).map(point => point.charNames[0])"
    ) == ["아이기스", "나루미"]
    page.wait_for_function("pullSimulator.chart?.data.datasets[0].data.length === 3")

    before = stored_moves(page)
    expect(row(page, "global-1-5-anniversary-unit").locator("[data-order-step]")).to_have_count(0)
    start, end = drag_points(page, "aigis", "global-1-5-anniversary-unit")
    page.mouse.move(*start)
    page.mouse.down()
    page.mouse.move(*end, steps=10)
    page.mouse.up()
    assert stored_moves(page) == before

    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("window.pullSimulator?.targets.length === 2")
    assert date_for(page, "aigis") == first_date
    down = row(page, "aigis").get_by_role("button", name="아이기스 뒤 순서로 이동")
    down.focus()
    down.press("Enter")
    assert order(page).index("narumi") < order(page).index("aigis")
    expect(page.locator(":focus")).to_have_attribute("data-order-step", "plannerOrderNext")
    page.locator("#inputScheduleScenario").select_option("3weeks")
    assert order(page).index("narumi") < order(page).index("aigis")
    page.get_by_role("button", name="기본 일정으로 되돌리기").click()
    assert order(page) == default
    assert stored_moves(page) == []
    expect(page.locator("#planCount")).to_have_text("(2)")
    assert not errors, errors
    page.close()
    print("PASS: desktop mouse drop, fixed-date rejection, chart, reload, keyboard, interval, reset")


def test_mobile(context, origin):
    page = open_planner(context, origin, language="en")
    expect(row(page, "narumi").locator(".char-card")).to_have_attribute("aria-label", "Spoiler hidden")

    session = context.new_cdp_session(page)

    def touch(event, points):
        session.send("Input.dispatchTouchEvent", {
            "type": event, "touchPoints": [{"x": x, "y": y} for x, y in points]
        })

    start, end = drag_points(page, "koromaru", "narumi")
    touch("touchStart", [start])
    touch("touchMove", [end])
    expect(page.locator(".planner-order-preview.planner-spoiler")).to_have_count(1)
    touch("touchCancel", [])
    assert stored_moves(page) == []
    assert not page.locator(".planner-order-dragging").count()
    assert not page.locator(".planner-order-preview").count()
    expect(row(page, "koromaru").locator(".char-card")).to_have_class(re.compile(r"\bplanner-spoiler\b"))

    page.locator("#pullSpoilerToggle").check()
    expect(row(page, "narumi").locator(".char-card")).not_to_have_class(re.compile(r"\bplanner-spoiler\b"))
    start, end = drag_points(page, "koromaru", "narumi")

    touch("touchStart", [start])
    for i in range(1, 9):
        touch("touchMove", [(start[0] + i * (end[0] - start[0]) / 8,
                             start[1] + i * (end[1] - start[1]) / 8)])
    touch("touchEnd", [])
    expect(page.locator("#plannerOrderStatus")).to_have_text("Updated the predicted schedule.")
    assert order(page).index("koromaru") < order(page).index("narumi")
    expect(page.locator("#planCount")).to_have_text("(0)")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.close()
    print("PASS: mobile touch cancel and drag, spoiler toggle, responsive width")


def test_schedule_updates(context, origin):
    def banner(key, version, name, date=None):
        data = {"plannerBannerId": key, "version": version, "characters": [name]}
        if date:
            data["date"] = date
        return data

    a = banner("a", "5.1", "나루미")
    b = banner("b", "5.2", "아이기스")
    c = banner("c", "5.3", "코로마루")
    d = banner("d", "5.4", "안·댄싱 스타")
    schedule = {
        "intervalRules": {"beforeV4": 14, "afterV4": 21},
        "manualReleases": [{**banner("start", "5.0", "준페이", "2026-12-01"), "days": 14}],
        "autoGenerateCharacters": [c, b, a, d]
    }

    def supply(route):
        route.fulfill(content_type="application/javascript; charset=utf-8",
                      body="window.ReleaseScheduleData = " + json.dumps(schedule) + ";")

    page = open_planner(context, origin, route_schedule=supply)
    page.locator('.char-card[data-banner-id="a"]').click()
    page.locator('.char-card[data-banner-id="c"]').click()
    page.evaluate("""() => {
        const goal = pullSimulator.targets.find(target => target.bannerId === 'a');
        Object.assign(goal, { characterTarget: 'A3', weaponTarget: 'R2', extraEmber: 321 });
        pullSimulator.saveData();
    }""")
    start, end = drag_points(page, "a", "c")
    page.mouse.move(*start)
    page.mouse.down()
    page.mouse.move(*end, steps=10)
    page.mouse.up()
    assert order(page) == ["a", "c", "b", "d"]

    schedule["autoGenerateCharacters"] = [c, banner("x", "5.1.1", "렌·댄싱 스타"), b, a, d]
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("window.pullSimulator?.targets.length === 2")
    assert order(page) == ["a", "c", "x", "b", "d"]
    expect(page.locator('.char-card.selected[data-banner-id="x"]')).to_have_count(0)

    schedule["autoGenerateCharacters"] = [
        banner("c", "5.1", "코로마루", "2026-12-15"),
        banner("a", "5.2", "나루미"),
        banner("x", "5.2.1", "렌·댄싱 스타"), b, d
    ]
    page.clock.set_fixed_time(datetime(2026, 12, 16, 3, tzinfo=timezone.utc))
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("window.pullSimulator?.targets.length === 1")
    expect(page.locator(".planner-order-warning")).to_contain_text("나루미")
    assert order(page)[0] == "a"
    assert date_for(page, "a") == "2026-12-29"
    assert page.evaluate("""() => {
        const [goal] = pullSimulator.targets;
        return [goal.name, goal.characterTarget, goal.weaponTarget, goal.extraEmber];
    }""") == ["나루미", "A3", "R2", 321]
    archived = page.locator("#plannerInactiveGoals")
    archived.locator("summary").click()
    expect(archived).to_contain_text("코로마루")
    expect(archived).to_contain_text("이미 시작된 배너")
    archived.get_by_role("button", name="코로마루 목표 삭제").click()
    expect(archived).to_be_hidden()
    assert page.evaluate("JSON.parse(localStorage.getItem('pullCalc_targets')).length") == 1
    page.close()
    print("PASS: persisted drag, inserted mid-schedule banner, newly fixed release, inactive goal recovery and removal")


def test_sea_weapon_banners(context, origin):
    page = open_planner(context, origin, language="en", date=(2026, 12, 10))
    page.on("dialog", lambda dialog: dialog.accept())
    for sea in (False, True):
        page.locator("#inputSeaServer").set_checked(sea)
        page.locator("#pullSpoilerToggle").check()
        expect(page.locator("#targetedWeaponPityGroup")).to_be_visible()
        page.locator("#inputTargetedWeaponPity").fill("30")
        page.locator("#inputTargetedWeaponPity").press("Tab")
        page.locator('.char-card[data-banner-id="global-1-5-anniversary-unit"]').click()
        page.locator('[data-type="weapon"] .target-dropdown-btn').click()
        page.locator('#pull-weapon-target-0 [data-value="R0"]').click()
        banner = page.locator(".plan-weapon-banner")
        expect(banner).to_have_value("chance")
        banner.select_option("targeted")
        expect(banner).to_have_value("targeted")
        assert page.evaluate("pullSimulator.calculateTargetCosts()[0].weaponCost") == 6500
        page.reload(wait_until="domcontentloaded")
        expect(page.locator(".plan-weapon-banner")).to_have_value("targeted")
        expect(page.locator("#inputTargetedWeaponPity")).to_have_value("30")
        assert page.evaluate("pullSimulator.isSeaServer") == sea
    page.close()
    print("PASS: EN/JP and SEA targeted weapon selection, pity, cost and reload")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("build_dir", type=Path)
    args = parser.parse_args()
    directory = args.build_dir.resolve(strict=True)
    html = (directory / "kr/pull-calc/index.html").read_text(encoding="utf-8")
    for asset in ("apps/pull-calc/pull-calc-schedule.js", "apps/pull-calc/pull-calc.js",
                  "apps/pull-calc/pull-calc.css", "apps/schedule/data.js"):
        content = (directory / asset).read_text(encoding="utf-8")
        digest = sha256(content.encode("utf-8")).hexdigest()[:16]
        assert re.search(re.escape(f"/{asset}?h={digest}") + r'["&]', html), asset

    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(directory))) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        origin = f"http://127.0.0.1:{server.server_port}"
        try:
            with sync_playwright() as runtime:
                browser = runtime.chromium.launch()
                desktop = browser.new_context(viewport={"width": 1280, "height": 900}, ignore_https_errors=True)
                test_desktop(desktop, origin)
                desktop.close()
                mobile = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True,
                                             is_mobile=True, ignore_https_errors=True)
                test_mobile(mobile, origin)
                mobile.close()
                update = browser.new_context(viewport={"width": 1280, "height": 900}, ignore_https_errors=True)
                test_schedule_updates(update, origin)
                update.close()
                weapon = browser.new_context(viewport={"width": 1280, "height": 900}, ignore_https_errors=True)
                test_sea_weapon_banners(weapon, origin)
                weapon.close()
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
