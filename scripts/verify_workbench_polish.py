"""Run the desktop demo against a running build, using a fresh browser profile.

    python scripts/verify_workbench_polish.py --url http://127.0.0.1:4193 --browser chrome
"""

import argparse
import re
import time
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def verify_reference_actions(page):
    materials = page.locator(".reference-materials")
    source = materials.locator('[data-category="品牌策略"] .material-preview-button').first
    material_id = source.get_attribute("data-material-id")
    title = source.get_attribute("title")
    rows = materials.locator(".reference-material-row")
    heights = rows.evaluate_all("(rows) => rows.map(row => row.getBoundingClientRect().height)")
    assert len(set(heights)) == 1, "带标签和无标签的素材应当等高"
    source.hover()
    source.focus()
    expect(source.locator(".material-line-content")).to_have_css("white-space", "nowrap")
    for tagged in rows.filter(has=page.locator(".material-expiry")).all():
        badge = tagged.locator(".material-expiry")
        label = badge.inner_text()
        assert label in ("已过期", "即将过期"), label
        icon = tagged.locator(".material-format-icon").bounding_box()
        tag = badge.bounding_box()
        heading = tagged.locator(".material-row-title").bounding_box()
        assert icon["x"] + icon["width"] <= tag["x"] + 1
        assert tag["x"] + tag["width"] <= heading["x"] + 1
        assert abs((tag["y"] + tag["height"]/2) - (heading["y"] + heading["height"]/2)) <= 1
        if label == "已过期":
            expect(tagged.locator(".material-row-title")).to_have_css("color", "rgb(98, 109, 117)")
    source.click()
    dialog = page.get_by_role("dialog", name=title)
    expect(dialog).to_be_visible()
    dialog.get_by_role("button", name="关闭", exact=True).first.click()
    expect(source).to_be_focused()

    target = materials.locator('[data-category="未分类"]')
    target_header = target.get_by_role("button", name="未分类", exact=True)
    if target_header.get_attribute("aria-expanded") == "true":
        target_header.click()
    source.drag_to(target_header)
    material_selector = f'button[data-material-id="{material_id}"]'
    expect(target.locator(material_selector)).to_be_visible()
    row = target.locator(".reference-material-row").filter(has=page.locator(material_selector))
    row.get_by_role("button", name=f"移除引用：{title}", exact=True).click()
    expect(materials.locator(material_selector)).to_have_count(0)


def verify_action(button, height=None):
    expect(button).to_be_visible()
    role = button.get_attribute("data-action")
    rect = button.bounding_box()
    expected_height = height or {"primary": 36, "quiet": 30}.get(role, 34)
    assert rect["height"] == expected_height and rect["width"] >= 24, (button.inner_text(), rect)
    expect(button.locator("canvas, .next-step-orb, .next-step-star, .next-step-rim")).to_have_count(0)
    style = button.evaluate("""el => {
        const css = getComputedStyle(el);
        return [parseFloat(css.borderTopLeftRadius), css.color, css.backgroundImage, css.backgroundClip, css.boxShadow];
    }""")
    assert style[0] >= expected_height / 2, style
    if role == "primary":
        assert style[1] == "rgb(16, 56, 79)" and style[2].count("radial-gradient") >= 3, style
        assert "0, 188, 255, 0.14" in style[2] and "137, 211, 41, 0.12" in style[2], style
        assert style[3].endswith("border-box") and "3px 7px 13px" in style[4], style
    if role == "review":
        assert style[1] == "rgb(37, 80, 106)" and "255, 255, 255, 0.1)" in style[2], style
    return rect


def verify_next_step(button):
    in_review_dock = button.evaluate("el => !!el.closest('.ppt-design-actions')")
    size = verify_action(button, height=36 if in_review_dock else None)
    arrow = button.locator(".next-step-arrow").bounding_box()
    label = button.locator(".next-step-label").bounding_box()
    assert label["x"] + label["width"] <= arrow["x"] + 1
    assert arrow["x"] + arrow["width"] <= size["x"] + size["width"]
    assert not button.inner_text().strip().startswith("下一步")
    return size


def verify_page_sources(page, card):
    card.get_by_role("button", name="第 1 页更多操作").click()
    page.get_by_role("menuitem", name="手动编辑").click()
    add_source = card.get_by_role("button", name="+ 添加参考文献")
    add_source.click()
    add_source.click()
    source = "会议流程示意图制作说明，第 2 页"
    card.get_by_role("textbox", name="参考文献 2", exact=True).fill(source)
    with page.expect_file_chooser() as chooser:
        card.get_by_role("button", name="添加引用图片", exact=False).click()
    chooser.value.set_files({
        "name": "agenda.svg",
        "mimeType": "image/svg+xml",
        "buffer": b'<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><circle cx="20" cy="20" r="12"/></svg>',
    })
    caption = "会议流程示意图"
    card.get_by_role("textbox", name="图片说明 2").fill(caption)
    card.get_by_role("combobox", name="图片 2 角标").select_option("2")
    card.get_by_role("button", name="完成", exact=True).click()

    def check_sources():
        images, references = card.locator(".ppt-page-sources > .ppt-page-field").all()
        image_box, ref_box = images.bounding_box(), references.bounding_box()
        assert ref_box["y"] >= image_box["y"] + image_box["height"] - 1
        figure = card.locator("figure").filter(has_text=caption)
        expect(figure.get_by_role("img", name=caption)).to_be_visible()
        expect(figure.locator("figcaption")).to_have_text(caption)
        badge = figure.locator("button.outline-cite")
        expect(badge).to_have_text("1")
        badge.click()
        dialog = page.get_by_role("dialog", name="引用来源")
        expect(dialog).to_contain_text(source)
        page.keyboard.press("Escape")
        expect(dialog).to_have_count(0)
        expect(card.locator(".ppt-page-static-list.is-numbered")).to_contain_text(source)

    check_sources()
    for exit_label in ("完成", "取消"):
        card.get_by_role("button", name="第 1 页更多操作").click()
        page.get_by_role("menuitem", name="AI 编辑", exact=True).click()
        expect(card.get_by_role("textbox", name="页面核心内容修改要求")).to_be_visible()
        expect(card.locator(".ppt-page-sources")).to_have_count(0)
        expect(page.locator(".ppt-page-card").nth(3).locator(".ppt-page-sources")).to_be_visible()
        card.get_by_role("button", name=exit_label, exact=True).click()
        check_sources()
    page.get_by_role("button", name="重新生成页面脚本", exact=True).click()
    check_sources()


def verify(browser, url, screenshots):
    page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    def record_response(response):
        if response.status >= 400:
            errors.append(f"{response.status} {response.url}")
    page.on("response", record_response)

    def button(label):
        return page.get_by_role("button", name=label, exact=True)

    def check_card_fill(card):
        fill, image = card.evaluate("el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).backgroundImage]")
        colors = re.findall(r"rgba?\(([^)]+)\)", fill + " " + image)
        assert colors and all(len(c.split(",")) == 4 and float(c.split(",")[-1]) <= 0.10 for c in colors), (fill, image)

    def stage(label):
        current = page.locator(".content-flow-nav [aria-current=step]")
        expect(current).to_have_count(1)
        expect(current).to_contain_text(label)

    def screenshot(name):
        if screenshots:
            screenshots.mkdir(parents=True, exist_ok=True)
            page.mouse.move(8, 90)
            toast = page.locator(".toast")
            if toast.count():
                expect(toast).to_have_css("opacity", "0", timeout=8000)
            page.screenshot(path=screenshots / f"after-{name}.png", animations="disabled")

    def continue_to(target):
        deadline = time.monotonic() + 25
        while not target.is_visible() and time.monotonic() < deadline:
            dialog = page.locator(".confirm-modal:visible")
            if dialog.count():
                dialog.get_by_role("button", name="继续", exact=False).click()
            else:
                page.wait_for_timeout(100)
        expect(target).to_be_visible()

    page.goto(url)
    page.locator(".login-account-card, .home-inspire-action.art-promo").first.wait_for()
    accounts = page.locator(".login-account-card:visible")
    if accounts.count():
        check_card_fill(accounts.first)
        accounts.first.click()
    home_card = page.locator(".home-inspire-action.art-promo").first
    home_card.hover()
    check_card_fill(home_card)
    page.locator(".home-inspire-action.art-promo .home-series-poster-entry").filter(
        has_text="医学与推广内容"
    ).first.click()
    verify_action(page.get_by_role("dialog").get_by_role("button", name="返回首页"))
    expect(button("确认产品")).to_be_disabled()
    page.get_by_text("优思明", exact=True).click()
    verify_action(button("确认产品"))
    button("确认产品").press("Enter")
    stage("创建任务")
    chat = page.locator(".wpanel.chat")
    chat_tabs = chat.get_by_role("tablist", name="对话、任务与批注")
    expect(chat_tabs.get_by_role("tab")).to_have_count(1)
    assert chat_tabs.get_by_role("tab", name="对话").bounding_box()["width"] >= chat.bounding_box()["width"] - 36
    start = page.locator(".content-flow-task-card")
    for card in page.locator(".workspace > .wpanel:visible, .content-flow-task-card, .promo-scenario-card, .ppt-start-route").all():
        check_card_fill(card)
    initial_sheet = start.bounding_box()

    def verify_sheet(sheet):
        check_card_fill(sheet)
        rect = sheet.bounding_box()
        assert all(abs(rect[k] - initial_sheet[k]) <= 1 for k in ("x", "y", "width", "height")), (initial_sheet, rect)
        actions = sheet.locator("..").locator(":scope > .stage-dock")
        if actions.count():
            assert actions.bounding_box()["y"] >= rect["y"] + rect["height"]
    brief_path = start.get_by_role("region", name="从0到1生成PPT", exact=True)
    templates = brief_path.get_by_role("group", name="会议模板").get_by_role("button")
    expect(templates).to_have_count(6)
    for card in templates.all():
        expect(card).to_be_visible()
    expect(start.get_by_role("button", name="打开 CMS 文件")).to_have_count(0)
    with page.expect_file_chooser() as chooser:
        start.get_by_role("button", name="打开已有文件", exact=True).click()
    chooser.value.set_files([])
    stage("创建任务")
    screenshot("start")
    verify_reference_actions(page)

    write_brief = brief_path.get_by_role("button", name="从空白提案开始", exact=True)
    write_brief.click()
    stage("任务提案")
    brief = page.locator(".content-brief-panel")
    verify_sheet(brief)
    sheet_styles = brief.evaluate("""el => {
        const css = getComputedStyle(el);
        return [css.backgroundImage, css.backgroundColor, css.boxShadow, css.borderRadius];
    }""")
    verify_action(brief.get_by_role("button", name="上传任务提案"))
    expect(brief.get_by_role("button", name="填入示例")).to_have_count(0)
    short_fields = brief.locator(".brief-short-row").bounding_box()
    goal_box = brief.get_by_role("textbox", name="内容目标").bounding_box()
    message_box = brief.get_by_role("textbox", name="核心信息").bounding_box()
    assert message_box["y"] >= goal_box["y"] + goal_box["height"], "核心信息应在内容目标下方"
    for box in (goal_box, message_box):
        assert abs(box["x"] - short_fields["x"]) < 1
        assert abs(box["width"] - short_fields["width"]) < 1
    assert abs(goal_box["height"] - message_box["height"]) < 1
    screenshot("brief")
    next_step = button("生成故事线")
    verify_next_step(next_step)
    next_step.focus()
    page.keyboard.press("Enter")
    expect(page.locator(".content-brief-panel [aria-invalid=true]")).to_have_count(5)
    objective = "帮助受众在交流后辨认需要核对的信息"
    page.locator('.content-brief-panel [name="goal"]').fill(objective)
    brief.get_by_label("受众").select_option(index=1)
    brief.get_by_label("场景").fill("科室会")
    brief.get_by_label("篇幅").fill("12 页")
    brief.get_by_label("核心信息").fill("逐项核对会议资料和引用来源")
    expect(page.locator('.content-brief-panel [name="goal"]')).to_have_value(objective)
    next_step.click()
    stage("故事线")
    story = page.locator(".storyline-panel")
    verify_sheet(story)
    editor = story.get_by_role("textbox", name="编辑故事线")
    expect(editor).to_be_editable()
    writing_area = story.locator(".storyline-stage")
    for prop, value in zip(("background-image", "background-color", "box-shadow", "border-radius"), sheet_styles):
        expect(story).to_have_css(prop, value)
    assert sheet_styles[2] != "none"
    for layer in (writing_area, editor):
        expect(layer).to_have_css("box-shadow", "none")
        expect(layer).to_have_css("background-image", "none")
        expect(layer).to_have_css("background-color", "rgba(0, 0, 0, 0)")
    assert abs(editor.bounding_box()["height"] - writing_area.bounding_box()["height"]) <= 2
    assert "第一章｜问题界定" in editor.input_value()
    expect(story.get_by_role("button", name="编辑故事线")).to_have_count(0)
    compliance = story.locator(".topic-insight-title-row").get_by_role("button", name="合规检查", exact=True)
    verify_action(compliance)
    compliance.focus()
    page.keyboard.press("Tab")
    expect(editor).to_be_focused()
    expect(editor).to_have_css("outline-style", "none")
    expect(editor).to_have_css("background-image", re.compile(r"linear-gradient"))
    expect(editor).to_have_css("background-position", re.compile(r"50% 100%"))
    original = editor.input_value()
    draft = original + "\n会后讨论"
    regenerate = story.get_by_role("button", name="重新生成故事线", exact=True)
    expect(regenerate).to_have_text("")
    editor.fill(draft)
    regenerate.hover()
    expect(page.get_by_role("tooltip", name="重新生成", exact=True)).to_be_visible()
    regenerate.click()
    expect(editor).to_have_value(original)
    expect(page.locator(".toast")).to_contain_text("已重新生成故事线")
    editor.fill(draft)
    assert editor.evaluate("""el => {
        el.scrollTop = el.scrollHeight;
        return el.scrollTop > 0 && !el.closest('.storyline-panel').scrollTop && !el.closest('.detail').scrollTop;
    }""")
    compliance.click()
    expect(editor).to_have_value(draft)
    expect(page.locator(".toast")).to_contain_text("已提交合规检查")
    screenshot("storyline")

    next_step = button("生成页面脚本")
    verify_next_step(next_step)
    next_step.click()
    cards = page.locator(".ppt-page-card")
    continue_to(cards.first)
    stage("页面脚本")
    expect(cards).to_have_count(12)
    check_card_fill(cards.first)
    expect(cards.first).to_contain_text("慢性肾脏病患者全程管理与早期干预")
    expect(cards.first.get_by_role("img", name="CKD 学术会议主视觉参考")).to_be_visible()
    expect(cards.nth(3)).to_contain_text("SGLT2 inhibitors and kidney outcomes")
    for label in ("引用图片", "参考文献"):
        expect(cards.get_by_text(label, exact=True)).to_have_count(12)
    for empty in ("暂无引用图片", "暂无参考文献"):
        expect(cards.get_by_text(empty, exact=True).first).to_be_visible()
    for sources in cards.locator(".ppt-page-sources").all():
        images, references = sources.locator(".ppt-page-field").all()
        img_box, ref_box = images.bounding_box(), references.bounding_box()
        assert ref_box["y"] >= img_box["y"] + img_box["height"]
    header = page.locator(".ppt-script-head")
    citation_hint = "循证引用仅来自参考文献。"
    expect(header).not_to_contain_text(re.compile(r"演示样稿 · |受众：|场景：|共\s*\d+\s*页"))
    expect(header.get_by_text(citation_hint, exact=True)).to_be_visible()
    expect(page.get_by_text(citation_hint, exact=True)).to_have_count(1)
    regenerate_script = header.get_by_role("button", name="重新生成页面脚本", exact=True)
    expect(regenerate_script).to_have_text("")
    regenerate_script.focus()
    expect(page.get_by_role("tooltip", name="重新生成", exact=True)).to_be_visible()
    header.get_by_role("button", name="合规检查", exact=True).click()
    indicators = cards.get_by_role("img", name="含不合规观点", exact=True)
    expect(indicators.first).to_be_visible()
    expect(cards.first.get_by_role("img", name="含不合规观点")).to_have_count(0)
    expect(indicators.first.locator("svg.lucide-shield-alert")).to_have_count(1)
    indicators.first.hover()
    tip = page.get_by_role("tooltip", name="含不合规观点")
    expect(tip).to_be_visible()
    header.hover()
    expect(tip).to_have_count(0)
    indicators.first.focus()
    expect(tip).to_be_visible()
    page.keyboard.press("Escape")
    expect(tip).to_have_count(0)
    titles = header.get_by_role("switch", name="只看标题")
    titles.click()
    expect(page.locator(".ppt-page-card.is-collapsed")).to_have_count(12)
    for label in ("引用图片", "参考文献"):
        expect(cards.get_by_text(label, exact=True)).to_have_count(0)
    cards.first.get_by_role("button", name="展开第 1 页", exact=False).click()
    expect(titles).to_be_checked()
    expect(page.locator(".ppt-page-card.is-collapsed")).to_have_count(11)
    titles.click()
    expect(page.locator(".ppt-page-card.is-collapsed")).to_have_count(0)
    for label in ("引用图片", "参考文献"):
        expect(cards.first.get_by_text(label, exact=True)).to_be_visible()
    card = cards.first
    verify_page_sources(page, card)
    card.get_by_role("button", name="第 1 页更多操作").click()
    menu = page.get_by_role("menu", name="第 1 页更多操作")
    expect(menu.get_by_role("separator")).to_have_count(3)
    menu.get_by_role("menuitem", name="添加视觉需求").click()
    visual = card.get_by_role("textbox", name="视觉需求")
    expect(visual).to_be_focused()
    visual.fill("用一张横向时间轴展示会议议程")
    card.get_by_role("button", name="保存", exact=True).click()
    expect(card).to_contain_text("用一张横向时间轴展示会议议程")
    screenshot("script")

    generate = page.locator(".ppt-script-layout").get_by_role("button", name="生成PPT", exact=True)
    verify_next_step(generate)
    templates = page.locator(".ppt-script-layout .ppt-template-section").bounding_box()
    assert generate.bounding_box()["y"] >= templates["y"] + templates["height"]
    generate.click()
    canvas = page.locator(".creator-ppt-slide-canvas")
    continue_to(canvas)
    stage("生成PPT")
    verify_sheet(page.locator(".ppt-deck-view"))
    chat_tab = chat_tabs.get_by_role("tab", name="对话")
    tasks_tab = chat_tabs.get_by_role("tab", name="当前版本任务")
    assert abs(chat_tab.bounding_box()["width"] - tasks_tab.bounding_box()["width"]) < 1
    chat_tab.focus()
    page.keyboard.press("ArrowRight")
    expect(tasks_tab).to_be_focused()
    task_panel = chat.get_by_role("tabpanel", name="当前版本任务")
    task_panel.get_by_role("button", name="任务状态筛选").click()
    page.get_by_role("menuitemradio", name="已完成", exact=False).click()
    expect(task_panel.get_by_role("button", name="任务状态筛选：已完成")).to_be_visible()
    chat_tab.click()
    expect(page.locator(".ppt-preview-toolbar")).not_to_contain_text("房颤卒中预防：从风险识别到剂量管理")
    expect(page.get_by_role("button", name="第 32 页，三个处方情境", exact=False)).to_be_visible()
    screenshot("ppt")

    verify_next_step(button("提交团队意见收集"))
    verify_next_step(button("提交 Veeva Vault 审批"))
    button("提交团队意见收集").click()
    select_all = page.locator(".team-assignee-option input").first
    continue_to(select_all)
    select_all.check()
    page.locator('input[type="datetime-local"]:visible').fill("2026-12-20T16:00")
    screenshot("invite")
    button("发送邀请").click()
    stage("意见收集")
    progress = page.get_by_role("region", name="意见收集进度")
    verify_sheet(progress)
    expect(progress).to_contain_text("0 / 2")
    screenshot("team")
    next_step = button("提交 Veeva Vault 审批")
    verify_next_step(next_step)
    next_step.click()
    package = page.locator(".submission-package")
    expect(package).to_be_visible()
    verify_sheet(package)
    stage("Veeva")
    expect(package).to_contain_text("优思明")
    expect(package).to_contain_text("0 / 2")
    screenshot("veeva")
    button("确认提交").click()
    expect(package).to_contain_text("已完成演示提交")
    with page.expect_download() as download:
        button("下载审计报告").click()
    report = Path(download.value.path()).read_text(encoding="utf-8-sig")
    assert all(value in report for value in ("优思明", "已完成演示提交", "0 / 2")), report
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True)
    parser.add_argument("--browser", choices=("chrome", "msedge", "firefox", "webkit"), default="chrome")
    parser.add_argument("--screenshots", type=Path, help="Optional directory for screenshots")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        if args.browser in ("chrome", "msedge"):
            browser = playwright.chromium.launch(channel=args.browser)
        else:
            browser = getattr(playwright, args.browser).launch()
        verify(browser, args.url, args.screenshots)
        print(f"{args.browser} {browser.version}: seven desktop stages and audit download passed.")
        browser.close()
