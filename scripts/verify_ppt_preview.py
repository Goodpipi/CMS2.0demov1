"""Exercise the generated slide preview in an isolated desktop browser."""

import argparse
import json
import re
import time
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from verify_workbench_polish import verify_next_step, verify_action


def reach(page, locator):
    deadline = time.monotonic() + 18
    while not locator.is_visible() and time.monotonic() < deadline:
        confirm = page.locator(".confirm-modal:visible").get_by_role("button", name=re.compile("继续"))
        if confirm.count():
            confirm.click()
        else:
            page.wait_for_timeout(70)
    expect(locator).to_be_visible()


def open_preview(page, url):
    page.goto(url)
    page.locator(".login-account-card, .home-inspire-action").first.wait_for()
    account = page.locator(".login-account-card:visible")
    if account.count():
        account.first.click()
    page.get_by_text("肾内科专家周周谈演示幻灯", exact=True).first.click()
    nav = page.locator(".content-flow-nav")
    nav.get_by_role("button", name=re.compile("故事线")).click()
    page.get_by_role("button", name="生成页面脚本", exact=True).click()
    cards = page.locator(".ppt-page-card")
    reach(page, cards.first)
    page.locator(".ppt-script-layout").get_by_role("button", name=re.compile(r"^生成\s*PPT$")).click()
    reach(page, page.locator(".creator-ppt-slide-canvas"))
    return page.locator(".creator-ppt-thumbnails > button").filter(has=page.locator(".creator-ppt-thumbnail-frame"))


def geometry(page):
    return page.evaluate("""() => {
      const rect = s => {
        const el = document.querySelector(s);
        if (!el) return null;
        const {x,y,width,height} = el.getBoundingClientRect();
        return [x,y,width,height].map(Math.round);
      };
      const canvas = '.creator-ppt-slide-canvas';
      return {
        viewport:[innerWidth,innerHeight], documentWidth:document.documentElement.scrollWidth,
        panel:rect('.ppt-design-fit-panel'), rail:rect('.creator-ppt-thumbnails'),
        thumb:rect('.creator-ppt-thumbnails button.active .creator-ppt-thumbnail-frame'),
        stage:rect('.creator-ppt-stage'), canvas:rect(canvas),
        slide:rect(canvas+' .selectable-svg-host svg') || rect(canvas+' img'),
        dock:rect('.ppt-design-actions'), workspace:rect('.creator-ppt-workspace')
      };
    }""")


def screenshot(page, output, name):
    if output:
        output.mkdir(exist_ok=True, parents=True)
        page.mouse.move(5, 75)
        toast = page.locator(".toast")
        if toast.count():
            expect(toast).to_have_css("opacity", "0", timeout=8000)
        page.screenshot(path=output / f"ppt-preview-{name}.png", animations="disabled")

def settle(page):
    page.evaluate("""() => new Promise(resolve => {
        let previous = '', since = performance.now();
        function sample(t) {
            const rect = document.querySelector('.creator-ppt-slide-canvas').getBoundingClientRect();
            const size = [rect.x, rect.y, rect.width, rect.height].map(Math.round).join(',');
            if (size !== previous) { previous = size; since = t; }
            if (t - since > 120) resolve();
            else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
    })""")


def check_layout(page, tools, screenshots):
    notes = tools.get_by_role("button", name="讲者备注", exact=True)
    risk = tools.get_by_role("button", name="合规问题", exact=True)
    region = page.locator("#creator-ppt-inspector")
    for width, height in ((1440, 900), (1366, 768), (1024, 768), (1280, 640)):
        page.set_viewport_size({"width": width, "height": height})
        settle(page)
        closed = geometry(page)
        assert closed["documentWidth"] == width
        assert closed["rail"][2] < 112 and closed["thumb"][2] < 104, closed
        assert abs(closed["slide"][2] / closed["slide"][3] - 16/9) < 0.022, closed
        assert closed["dock"][1] + closed["dock"][3] <= height + 1, closed
        dock = page.locator(".ppt-design-actions")
        buttons = dock.get_by_role("button").all()
        assert len(buttons) == 2
        x0, y0, w, h = closed["dock"]
        team, veeva = [verify_next_step(button) for button in buttons]
        for rect in (team, veeva):
            assert rect["x"] >= x0 - 1 and rect["x"] + rect["width"] <= x0 + w + 1, (closed, rect)
            assert rect["y"] >= y0 - 1 and rect["y"] + rect["height"] <= y0 + h + 1, (closed, rect)
        assert team["x"] + team["width"] <= veeva["x"] + 1 or team["y"] + team["height"] <= veeva["y"] + 1
        assert tools.evaluate("""toolbar => Array.from(toolbar.querySelectorAll('button')).every(button => {
            const r = button.getBoundingClientRect();
            const center = document.elementFromPoint(r.x+r.width/2, r.y+r.height/2);
            return r.width >= 24 && r.height >= 24 && button.contains(center);
        })"""), f"Toolbar button clipped or obscured at {width}x{height}"
        rows = tools.get_by_role("button").evaluate_all("buttons => buttons.map(b => Math.round(b.getBoundingClientRect().y))")
        assert max(rows) - min(rows) <= 1, (width, rows)
        expect(region).to_be_hidden()
        notes.click()
        expect(region.get_by_role("textbox")).to_be_visible()
        expect(notes).to_have_attribute("aria-expanded", "true")
        settle(page)
        opened = geometry(page)
        assert opened["slide"][2] < closed["slide"][2] - 4, (closed, opened)
        assert opened["slide"][2] > 2 * opened["rail"][2], opened
        assert region.bounding_box()["y"] >= opened["slide"][1] + opened["slide"][3] - 1
        risk.click()
        expect(risk).to_have_attribute("aria-expanded", "true")
        expect(notes).to_have_attribute("aria-expanded", "false")
        expect(region.get_by_role("textbox")).to_have_count(0)
        expect(region.get_by_role("article", name="合规说明").first).to_be_visible()
        expect(region.get_by_role("button", name="合规检查", exact=True)).to_have_count(0)
        if screenshots and width == 1440:
            screenshot(page, screenshots, "compliance")
        risk.click()
        expect(region).to_be_hidden()
        settle(page)
        restored = geometry(page)
        assert abs(restored["slide"][2] - closed["slide"][2]) <= 1, (closed, restored)
        if screenshots and width == 1366:
            screenshot(page, screenshots, "laptop")
        print(f"{width}x{height}: closed={closed['slide']}, open={opened['slide']}, rail={closed['rail'][2]}", flush=True)
    # CSS viewport sizes of zoomed-in, short desktop windows.
    for width, height in ((853, 512), (720, 450)):
        page.set_viewport_size({"width": width, "height": height})
        settle(page)
        closed = geometry(page)
        notes.click()
        expect(region.get_by_role("textbox")).to_be_in_viewport(ratio=0.95)
        opened = geometry(page)
        assert opened["documentWidth"] == width
        assert 150 <= opened["slide"][3] < closed["slide"][3], opened
        for action in page.locator(".ppt-design-actions").get_by_role("button").all():
            action.click(trial=True)
        region.get_by_role("button", name="收起面板").click()
        expect(notes).to_be_focused()
        expect(notes).to_be_in_viewport()
    page.set_viewport_size({"width": 1440, "height": 900})


def check_tools(page, thumbs, tools):
    manual_edit = tools.get_by_role("button", name="手动编辑", exact=True)
    expect(manual_edit).to_have_attribute("data-icon-only", "true")
    expect(manual_edit).to_have_attribute("data-accent", "true")
    expect(manual_edit).to_have_css("width", "32px")
    expect(manual_edit).to_have_css("height", "32px")
    manual_edit.hover()
    expect(page.get_by_role("tooltip", name="手动编辑当前页")).to_be_visible()
    notes = tools.get_by_role("button", name="讲者备注", exact=True)
    region = page.locator("#creator-ppt-inspector")
    notes.click()
    field = region.get_by_role("textbox")
    mark = "验证本页备注随页保存"
    field.fill(mark)
    thumbs.nth(4).click()
    if not field.is_visible():
        notes.click()
    expect(field).not_to_have_value(mark)
    thumbs.nth(3).click()
    if not field.is_visible():
        notes.click()
    expect(field).to_have_value(mark)
    notes.click()
    risk = tools.get_by_role("button", name="合规问题", exact=True)
    document_tools = page.get_by_role("group", name="整份 PPT 操作")
    submit = document_tools.get_by_role("button", name="合规检查", exact=True)
    expect(submit).to_be_enabled()
    expect(submit).to_have_text("合规检查")
    risk.click()
    expect(region.get_by_role("article", name="合规说明").first).to_be_visible()
    clean_page = thumbs.nth(2)
    expect(clean_page).not_to_have_attribute("aria-label", re.compile("含合规问题"))
    clean_page.click()
    expect(risk).to_have_count(0)
    expect(region).to_be_hidden()
    expect(submit).to_be_enabled()
    submit.click()
    expect(page.locator(".toast")).to_contain_text("已提交合规检查")
    expect(submit).to_have_text("合规检查")
    expect(clean_page).to_have_attribute("aria-current", "page")
    notes.click()
    original_notes = field.input_value()
    field.fill(original_notes + " 越低越好")
    expect(risk).to_be_visible()
    field.fill(original_notes)
    expect(risk).to_have_count(0)
    expect(field).to_be_visible()
    notes.click()
    thumbs.nth(3).click()
    expect(risk).to_have_attribute("aria-expanded", "false")
    expect(region).to_be_hidden()
    expect(submit).to_be_enabled()

    history = tools.get_by_role("button", name="历史版本")
    history.focus()
    page.keyboard.press("ArrowDown")
    menu = page.get_by_role("menu", name="PPT 版本时间轴")
    current = menu.get_by_role("menuitemradio", checked=True)
    expect(current).to_be_focused()
    choices = menu.get_by_role("menuitemradio")
    expect(choices.first).to_be_visible()
    if choices.count() > 1:
        original = choices.evaluate_all("""buttons => buttons.findIndex(b => b.getAttribute('aria-checked') === 'true')""")
        historical = 1 if original == 0 else 0
        choices.nth(historical).click()
        expect(tools.get_by_role("button", name="手动编辑", exact=True)).to_have_count(0)
        expect(submit).to_be_disabled()
        dock = page.locator(".ppt-design-actions")
        for button in dock.get_by_role("button").all():
            expect(button).to_be_disabled()
            assert not button.evaluate("b => b.getAnimations({subtree:true}).some(a => a.playState === 'running')")
        tools.get_by_role("button", name="讲者备注", exact=True).click()
        expect(region.get_by_role("textbox")).not_to_be_editable()
        tools.get_by_role("button", name="讲者备注", exact=True).click()
        history.click()
        expect(menu.get_by_role("menuitemradio").nth(historical)).to_have_attribute("aria-checked", "true")
        menu.get_by_role("menuitemradio").nth(original).click()
    else:
        page.keyboard.press("Escape")
    expect(menu).to_have_count(0)
    tools.get_by_role("button", name="手动编辑", exact=True).click()
    expect(page.locator(".visual-editor-artboard")).to_be_visible()
    page.get_by_role("button", name="保存精调并返回", exact=True).click()
    reach(page, tools)
    tools.get_by_role("button", name="切换PPT模板").click()
    picker = page.locator(".ppt-more-template-modal")
    verify_action(picker.get_by_role("button", name="取消", exact=True))
    template = picker.locator("button.ppt-template-card:not(.selected)").filter(has_not=page.locator(".ppt-template-preview-none")).first
    template_name = template.locator("strong").inner_text()
    template.click()
    verify_action(picker.get_by_role("button", name="切换并重新生成", exact=True))
    picker.get_by_role("button", name="切换并重新生成").click()
    expect(page.locator(".wpanel.chat")).to_contain_text(f"已按「{template_name}」模板生成 PPT", timeout=20000)
    with page.expect_file_chooser() as chooser:
        tools.get_by_role("button", name="导入本地版本").click()
    assert ".pptx" in chooser.value.element.get_attribute("accept")
    local_ppt = next((Path(__file__).resolve().parents[1] / "public" / "demo-assets").glob("*.pptx"))
    chooser.value.set_files(local_ppt)
    expect(page.locator(".toast")).to_contain_text(local_ppt.name)
    thumbs.first.click()
    expect(thumbs.first).to_have_attribute("aria-label", re.compile(re.escape(local_ppt.stem)))
    downloads = []
    page.on("download", lambda item: downloads.append(item))
    tools.get_by_role("button", name="导出全部页面图片").click()
    count = thumbs.count()
    deadline = time.monotonic() + 10
    while len(downloads) < count and time.monotonic() < deadline:
        page.wait_for_timeout(100)
    assert len(downloads) == count
    for item in downloads:
        header = Path(item.path()).read_bytes()[:256]
        extension = Path(item.suggested_filename).suffix.lower()
        if b"<svg" in header:
            assert extension == ".svg", f"{item.suggested_filename} contains SVG"
        elif header.startswith(b"\x89PNG\r\n\x1a\n"):
            assert extension == ".png"
        elif header.startswith(b"\xff\xd8\xff"):
            assert extension in (".jpg", ".jpeg")
        else:
            raise AssertionError(f"Unexpected image format: {item.suggested_filename}")


def check_review_actions(page):
    dock = page.locator(".ppt-design-actions")
    team = dock.get_by_role("button", name="提交团队意见收集")
    veeva = dock.get_by_role("button", name=re.compile("Veeva"))
    expect(team).to_be_visible()
    expect(veeva).to_be_visible()
    assert team.bounding_box()["x"] < veeva.bounding_box()["x"]
    expect(team).to_have_attribute("data-action", "primary")
    expect(veeva).to_have_attribute("data-action", "secondary")
    team.click()
    reach(page, page.get_by_role("dialog", name="提交团队意见收集"))
    page.keyboard.press("Escape")
    veeva.click()
    reach(page, page.locator(".submission-package"))
    expect(page.locator(".submission-package")).to_contain_text("Veeva")
    check_record = page.locator(".submission-check").filter(has_text="合规检查记录").locator("dd")
    expect(check_record).to_contain_text("PPT生成")


def verify(browser, args):
    page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    page.set_default_timeout(6500)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    thumbs = open_preview(page, args.url)
    thumbs.nth(2).click()
    screenshot(page, args.screenshots, args.mode)
    if args.mode == "before":
        for width, height in ((1440,900), (1366,768), (1024,768)):
            page.set_viewport_size({"width": width, "height": height})
            settle(page)
            print(json.dumps(geometry(page), ensure_ascii=True), flush=True)
    else:
        thumbs.nth(2).focus()
        page.keyboard.press("ArrowDown")
        expect(thumbs.nth(3)).to_have_class(re.compile(r"\bactive\b"))
        tools = page.get_by_role("toolbar", name="PPT 工具栏")
        check_layout(page, tools, args.screenshots)
        check_tools(page, thumbs, tools)
        check_review_actions(page)
        print(f"{args.browser}: tools, panel switching, team review and direct Veeva passed.")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:4193")
    parser.add_argument("--browser", choices=("chrome", "msedge"), default="chrome")
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--mode", choices=("before", "after"), default="after")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel=args.browser)
        verify(browser, args)
        browser.close()
