"""Pass the local test server URL as argv[1]. All poster API calls are intercepted."""
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


PRO = "qwen-image-3.0-pro"
BALANCED = "qwen-image-3.0"
FAST = "qwen-image-2.1-turbo"
CHAT = "qwen3.7-plus"
CREATE = "生成一张横版 16:9 自然摄影展海报，主题为松林 P716"
EDIT = "把图 1 的天空改为暖橙色 E419"
FOLLOW_UP = "把图 1 的标题改为山风 F397"
DISCUSS = "先讨论一下冬季摄影展的配色，暂时不要生成图片"
PROPOSAL = "建议用雾蓝和暖金表现雪夜灯光。"
PAIR = "按刚才的方案生成两张图片"
PAIR_PROMPT = "冬季摄影展海报，雾蓝和暖金表现雪夜灯光。"
COMBINE = "参考这两张图，生成一张横版 16:9 海报"
VARIATIONS = "参考这张图，生成 2 张不同风格的横版 16:9 海报"
CHAT_FAILURE = "生成一张方形海报 C813"
KITTENS = "生成两张小猫图片"
KITTEN_PROMPT = "一只毛茸茸的小猫趴在窗边晒太阳。"
DECISIONS = {
    CREATE: ("generate", 1, [], CREATE),
    EDIT: ("edit", 1, [1], EDIT),
    FOLLOW_UP: ("edit", 1, [1], FOLLOW_UP),
    DISCUSS: ("chat", 0, [], ""),
    PAIR: ("generate", 2, [], PAIR_PROMPT),
    COMBINE: ("generate", 1, [1, 2], COMBINE),
    VARIATIONS: ("generate", 2, [1], VARIATIONS),
    KITTENS: ("generate", 1, [], KITTEN_PROMPT),  # Explicit user count must override this undercount.
}
ASSETS = Path(__file__).resolve().parents[1] / "public" / "demo-assets" / "poster-studio"
# Give every generated card its own URL, even when reusing the local image fixtures.
FIXTURES = ("kv-2", "kv-3", "kv-4", "editable-poster", "kv-2", "kv-3", "kv-4", "kv-3", "kv-2", "kv-3", "kv-4")
IMAGES = {f"/api/posters/1edb45bc-0662-4101-90d2-0fda3a2df{i:03}.png": ASSETS / f"{name}.png"
          for i, name in enumerate(FIXTURES, start=12)}
ORIGINAL, EDITED, RETRIED, REGENERATED, FIRST, SECOND, SINGLE, VARIANT, RECOVERED, CAT_A, CAT_B = IMAGES
EXPAND_BASE = "/api/posters/1edb45bc-0662-4101-90d2-0fda3a2df023.png"
EXPANDED = "/api/posters/1edb45bc-0662-4101-90d2-0fda3a2df024.png"
IMAGES.update({EXPAND_BASE: IMAGES[CAT_B], EXPANDED: IMAGES[ORIGINAL]})
RESPONSES = (ORIGINAL, EDITED, None, RETRIED, REGENERATED, FIRST, SECOND, SINGLE, VARIANT, None, RECOVERED,
             CAT_A, CAT_B, EXPANDED)


def mock_api(page, url, calls, chats, uploads, before_first_chat=None):
    base = urlsplit(url)
    if base.hostname not in ("127.0.0.1", "localhost") or base.scheme != "http" or base.port == 5189:
        raise ValueError("Use the local test server")

    def handle(route):
        req = route.request
        dest = urlsplit(req.url)
        if (dest.scheme, dest.netloc) != (base.scheme, base.netloc):
            return route.abort()
        if dest.path in IMAGES:
            return route.fulfill(path=IMAGES[dest.path], content_type="image/png")
        if dest.path == "/api/posters/upload":
            if req.method != "POST" or req.headers.get("x-cms-local") != "1":
                return route.fulfill(status=403, json={"ok": False, "error": "Local request header required"})
            uploads.append((req.headers.get("content-type", ""), len(req.post_data_buffer or b"")))
            return route.fulfill(json={"ok": True, "imageUrl": EXPAND_BASE, "width": 1536, "height": 864})
        if dest.path in ("/api/portrait", "/api/portrait/chat"):
            if dest.path == "/api/portrait" and req.method == "GET":
                return route.fulfill(json={"ok": True, "configured": True, "model": PRO,
                                           "modelSelection": True, "chatModel": CHAT})
            if req.method != "POST" or req.headers.get("x-cms-local") != "1":
                return route.fulfill(status=403, json={"ok": False, "error": "Local request header required"})
            body = req.post_data_json
            if dest.path == "/api/portrait/chat":
                message = body.get("message")
                if message == CREATE and not chats and before_first_chat:
                    before_first_chat()
                if message == COMBINE and body["images"] == [FIRST, SECOND] and not any(
                        t["message"] == COMBINE for t in chats):
                    chats.append(body)
                    return route.fulfill(status=413, json={"ok": False, "code":"CHAT_PREVIEWS_REQUIRED",
                                                         "error":"请先使用预览图"})
                if message == COMBINE:
                    assert body["selectedCount"] == 2 and len(body["images"]) == 2
                    assert all(url.startswith("data:image/jpeg;base64,") for url in body["images"])
                    assert chats[-1]["message"] == COMBINE
                else:
                    chats.append(body)
                if message == CHAT_FAILURE:
                    return route.fulfill(status=502, json={"ok": False, "error": "对话服务暂不可用 C502"})
                if message not in DECISIONS:
                    return route.fulfill(status=400, json={"ok": False, "error": "Unexpected chat request"})
                action, count, indices, prompt = DECISIONS[message]
                return route.fulfill(json={"ok": True, "action": action, "count": count,
                                           "layout": "image" if message == KITTENS else "poster",
                                           "allowText": message != KITTENS,
                                           "taskTitle": "松林自然摄影展" if message == CREATE else "其他主题",
                                           "titles": ["窗边晒太阳的小猫"] if message == KITTENS else
                                                     ["雪夜灯光水彩", "雪夜灯光摄影"] if message == PAIR else [],
                                           "referenceIndices": indices, "prompt": prompt,
                                           "reply": PROPOSAL if action == "chat" else "收到，开始处理。"})
            calls.append(body)
            if body.get("model") not in (PRO, BALANCED, FAST):
                return route.fulfill(status=400, json={"ok": False, "error": "Unknown image model"})
            if len(calls) > len(RESPONSES):
                return route.fulfill(status=429, json={"ok": False, "error": "Unexpected extra request"})
            result = RESPONSES[len(calls) - 1]
            if result is None:
                return route.fulfill(status=502, json={"ok": False, "error": "测试服务暂不可用 T592"})
            return route.fulfill(json={"ok": True, "imageUrl": result, "model": body["model"],
                                       "width": 1024, "height": 576})
        if dest.path.startswith("/api/") or req.method not in ("GET", "HEAD"):
            return route.abort()
        return route.continue_()

    page.context.route("**/*", handle)


def open_poster(page, url, errors):
    page.set_default_timeout(10000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
        localStorage.setItem('acp_lang', 'zh');
        localStorage.setItem('cmsHomeLayoutVariant', 'studio');
        localStorage.setItem('cmsHomeDefaultLayout', 'studio');
    """)
    page.goto(url, wait_until="networkidle", timeout=60000)
    assert not errors, errors
    if page.locator(".login-account-card").count():
        page.locator(".login-account-card").first.click()
    expect(page.locator(".home-screen.active.is-promo")).to_be_visible()
    expect(page.get_by_role("button", name="方案三", exact=True)).to_have_count(0)
    page.locator('[data-gallery-card-id="image"]').hover()
    page.get_by_role("button", name="海报", exact=True).click()
    picker = page.locator(".product-picker-modal")
    picker.get_by_text("优思明", exact=True).click()
    picker.get_by_role("button", name="确认产品").click()


def run_disconnection(page, url):
    calls, chats, uploads, errors = [], [], [], []
    mock_api(page, url, calls, chats, uploads)
    fake_key = "sk-local-test-only-0000000000000000"
    configured = True
    posts = []

    def handle(route):
        nonlocal configured
        req = route.request
        path = urlsplit(req.url).path
        if req.method == "POST":
            posts.append(path)
            if path == "/api/portrait/chat":
                chats.append(req.post_data_json["message"])
                configured = None  # The service disappears during the first chat request.
                return route.abort("connectionrefused")
            if path == "/api/portrait/config" and configured is False:
                if req.headers.get("x-cms-local") != "1" or req.post_data_json != {"apiKey": fake_key}:
                    return route.fulfill(status=400, json={"ok": False, "error": "Unexpected configuration"})
                configured = True
            else:
                return route.fallback()
        elif req.method != "GET" or path != "/api/portrait":
            return route.fallback()
        if configured is None:
            return route.abort("connectionrefused")
        return route.fulfill(json={"ok": True, "configured": configured, "model": PRO,
                                   "modelSelection": True, "chatModel": CHAT})

    page.route("**/api/portrait**", handle)
    open_poster(page, url, errors)
    expect(page.locator(".poster-model")).to_have_text("极致")
    box = page.locator(".compose-input")
    box.fill(CREATE)
    box.press("Enter")
    dialog = page.locator("dialog.poster-connect")
    reconnect = dialog.get_by_role("button", name="重新连接", exact=True)
    key = dialog.locator("#poster-local-key")
    expect(dialog).to_contain_text("本机海报服务已断开")
    expect(reconnect).to_be_visible()
    expect(key).not_to_be_visible()
    expect(box).to_have_value(CREATE)

    with page.expect_event("requestfailed", predicate=lambda req: req.method == "GET" and
                           urlsplit(req.url).path == "/api/portrait"):
        reconnect.click()
    expect(reconnect).to_be_enabled()
    expect(dialog).to_be_visible()
    expect(key).not_to_be_visible()
    expect(box).to_have_value(CREATE)

    configured = False  # Restarting the service clears its in-memory configuration.
    with page.expect_response("**/api/portrait"):
        reconnect.click()
    expect(key).to_be_visible()
    key.fill(fake_key)
    with page.expect_response("**/api/portrait/config"):
        dialog.get_by_role("button", name="确认配置", exact=True).click()
    expect(dialog).not_to_be_visible()
    page.wait_for_load_state("networkidle")
    expect(box).to_have_value(CREATE)
    expect(page.locator(".poster-canvas-card")).to_have_count(0)
    assert configured and chats == [CREATE] and not calls and not uploads
    assert posts == ["/api/portrait/chat", "/api/portrait/config"], posts
    assert not errors, errors
    print("PASS: offline reconnect preserves the draft and reconfiguration never resends chat or generates an image")

    # A stale workspace may still show its 'configured' badge after the local process exits.
    page.locator(".poster-model").click()
    page.locator(".poster-model-settings").click()
    expect(key).to_be_visible()
    configured = None
    key.fill(fake_key)
    with page.expect_event("requestfailed", predicate=lambda req: urlsplit(req.url).path == "/api/portrait"):
        dialog.get_by_role("button", name="确认配置", exact=True).click()
    expect(dialog).to_contain_text("本机海报服务已断开")
    expect(key).not_to_be_visible()
    expect(reconnect).to_be_enabled()
    configured = True
    reconnect.click()
    expect(dialog).not_to_be_visible()
    expect(box).to_have_value(CREATE)
    assert posts == ["/api/portrait/chat", "/api/portrait/config"], posts
    assert not errors, errors
    print("PASS: re-entering a key while offline checks local health first, with no credential POST or generation")


def run(page, url):
    calls, chats, uploads, errors = [], [], [], []
    mock_api(page, url, calls, chats, uploads, before_first_chat=lambda: check_active_analysis())
    open_poster(page, url, errors)
    cards = page.locator(".poster-canvas-card")
    selected_cards = page.locator(".poster-canvas-card.is-selected")
    chat_images = page.locator(".chat-generated-image-hit img")
    activity = page.locator("details.poster-activity")

    model_button = page.locator(".poster-model")
    expect(model_button).to_have_text("极致")

    def choose(label, check_prices=False):
        model_button.click()
        items = page.get_by_role("menuitemradio")
        expect(items).to_have_count(3)
        current = model_button.inner_text().strip()
        expect(page.get_by_role("menuitemradio", name=re.compile(current))).to_be_checked()
        if check_prices:
            for tier, name, price in (("快速", "2.1 Turbo", "¥0.10"), ("均衡", "3.0", "¥0.18"),
                                      ("极致", "3.0 Pro", "1K ¥0.25")):
                item = page.get_by_role("menuitemradio", name=re.compile(tier))
                expect(item).to_contain_text(name)
                expect(item).to_contain_text(price)
            expect(page.locator(".poster-model-menu")).to_contain_text("2K ¥0.50")
            expect(page.locator(".poster-model-note")).to_contain_text("¥0.02")
        page.get_by_role("menuitemradio", name=re.compile(label)).click()
        expect(items.first).not_to_be_visible()
        expect(model_button).to_have_text(label)

    def send(text, images=None):
        box = page.locator(".compose-input")
        box.fill(text)
        with page.expect_request(re.compile(r"/api/portrait(?:/chat)?$")) as first, \
                page.expect_response("**/api/portrait/chat"):
            box.press("Enter")
        assert first.value.url.endswith("/api/portrait/chat")
        turn = chats[-1]
        assert turn["message"] == text and isinstance(turn["images"], list)
        if images is not None:
            assert turn["images"] == images, turn["images"]
        assert isinstance(turn["history"], list) and all(
            msg["role"] in ("user", "assistant") and isinstance(msg["content"], str) for msg in turn["history"]
        )
        return turn

    def check_image(index, path):
        image = cards.nth(index).locator("img")
        expect(image).to_have_attribute("src", path, timeout=10000)
        expect(chat_images.nth(index)).to_have_attribute("src", path)
        assert image.evaluate("async img => { await img.decode(); return [img.naturalWidth,img.naturalHeight] }") == [1024, 576]

    def check_activity(expected, *, opened=False):
        record = activity.last
        expect(record).to_be_visible()
        stages = record.locator(".poster-activity-steps > li")
        if not opened:
            expect(stages.first).to_be_hidden()
            record.locator("summary").click()
        expect(stages.locator(".poster-activity-step-label")).to_have_text([label for label, _ in expected])
        for index, (_, status) in enumerate(expected):
            expect(stages.nth(index)).to_have_attribute("data-status", status)
        return record

    def check_active_analysis():
        check_activity([("分析创作需求", "running")])

    send(CREATE, [])
    check_image(0, ORIGINAL)
    complete_image_steps = [
        ("准备出图参数", "done"), ("调用千问图像", "done"), ("载入本机图片", "done"),
    ]
    first_activity = check_activity([("分析创作需求", "done"), *complete_image_steps], opened=True)
    first_activity.locator("summary").click()
    expect(first_activity.locator(".poster-activity-steps")).to_be_hidden()
    print("PASS: one collapsible activity record updates from live analysis to completed image stages")
    expect(selected_cards).to_have_count(0)
    title = page.locator(".chat-title h3.workspace-panel-title-text")
    expect(title).to_have_text("优思明·松林自然摄影展")
    expect(cards).to_have_count(1)
    assert len(calls) == 1 and not calls[0]["images"] and calls[0]["model"] == PRO
    assert "海报" in calls[0]["prompt"]
    cards.first.dblclick()
    panel = page.locator(".poster-editor-panel")
    expect(panel.locator(".poster-editor-stage image")).to_have_attribute("href", ORIGINAL)
    panel.get_by_role("button", name="放大", exact=True).click()
    expect(panel.get_by_role("button", name="重置缩放")).to_have_text("125%")
    page.get_by_role("tab", name="画布", exact=True).click()
    cards.first.click()
    expect(cards.first).to_have_class(re.compile("is-selected"))
    with page.expect_download() as event:
        page.get_by_role("button", name="下载", exact=True).click()
    download = event.value
    assert download.suggested_filename.lower().endswith(".jpg")
    jpg = download.path().read_bytes()
    assert jpg.startswith(b"\xff\xd8") and jpg.endswith(b"\xff\xd9") and len(jpg) > 1000
    print("PASS: default Pro prompt, image preview, 125% zoom and JPEG download")

    choose("均衡", check_prices=True)
    send(EDIT, [ORIGINAL])
    check_image(1, EDITED)
    check_image(0, ORIGINAL)
    expect(selected_cards).to_have_count(1)
    expect(cards.first).to_have_class(re.compile("is-selected"))
    assert len(calls) == 2 and calls[1]["images"] == [ORIGINAL]
    assert calls[1]["model"] == BALANCED
    choose("快速")
    cards.nth(1).click()
    send(FOLLOW_UP, [EDITED])
    failed = cards.nth(2)
    retry = failed.get_by_role("button", name="重试", exact=True)
    expect(retry).to_be_visible()
    expect(failed.locator("img")).to_have_count(0)
    expect(chat_images).to_have_count(2)
    assert len(calls) == 3 and calls[2]["images"] == [EDITED]
    assert calls[2]["model"] == FAST
    failed_id = failed.get_attribute("data-poster-id")
    choose("极致")
    retry.click()
    check_image(2, RETRIED)
    expect(selected_cards).to_have_count(1)
    expect(cards.nth(1)).to_have_class(re.compile("is-selected"))
    expect(cards).to_have_count(3)
    expect(chat_images).to_have_count(3)
    expect(page.locator(".poster-io-item")).to_have_count(3)
    assert len(calls) == 4 and calls[3]["images"] == [EDITED]
    assert calls[3]["model"] == FAST and calls[3]["prompt"] == calls[2]["prompt"]
    assert failed_id and cards.nth(2).get_attribute("data-poster-id") == failed_id
    print("PASS: balanced edit, fast follow-up, 502 with no substitute, fast retry after switching to Pro")

    choose("均衡")
    cards.nth(2).click()
    page.get_by_role("button", name="重新生成", exact=True).click()
    check_image(3, REGENERATED)
    expect(selected_cards).to_have_count(1)
    expect(cards.nth(2)).to_have_class(re.compile("is-selected"))
    expect(cards).to_have_count(4)
    expect(chat_images).to_have_count(4)
    expect(page.locator(".poster-io-item")).to_have_count(4)
    for index, path in enumerate((ORIGINAL, EDITED, RETRIED)):
        check_image(index, path)
    assert len(calls) == 5 and calls[4]["model"] == BALANCED
    assert [turn["message"] for turn in chats] == [CREATE, EDIT, FOLLOW_UP]
    assert calls[4]["images"] == [EDITED] and calls[4]["prompt"] == calls[2]["prompt"]
    for body, expected in zip(calls, (CREATE, EDIT, FOLLOW_UP, FOLLOW_UP, FOLLOW_UP)):
        assert expected in body["prompt"], body["prompt"]
        assert (body["width"], body["height"]) == (1024, 576)
    assert not errors, errors
    print("PASS: regenerate uses the new model with the original edit prompt, reference and dimensions")

    send(DISCUSS)
    expect(page.get_by_text(PROPOSAL, exact=False)).to_be_visible()
    check_activity([("分析创作需求", "done")]).locator("summary").click()
    expect(cards).to_have_count(4)
    expect(chat_images).to_have_count(4)
    assert len(calls) == 5
    history = send(PAIR)["history"]
    assert any(m["role"] == "user" and DISCUSS in m["content"] for m in history)
    assert any(m["role"] == "assistant" and PROPOSAL in m["content"] for m in history)
    expect(cards).to_have_count(6)
    check_image(4, FIRST)
    check_image(5, SECOND)
    expect(selected_cards).to_have_count(1)
    expect(cards.nth(2)).to_have_class(re.compile("is-selected"))
    expect(chat_images.nth(4)).to_have_attribute("alt", "雪夜灯光水彩")
    expect(chat_images.nth(5)).to_have_attribute("alt", "雪夜灯光摄影")
    expect(chat_images).to_have_count(6)
    assert len(calls) == 7
    assert all((c["width"], c["height"], c["images"]) == (768, 1024, []) for c in calls[5:7])
    assert all(PAIR_PROMPT in c["prompt"] for c in calls[5:7])
    expect(title).to_have_text("优思明·松林自然摄影展")
    title.click()
    manual = page.locator(".chat-title .workspace-panel-title-input")
    manual.fill("我的摄影展方案")
    manual.press("Enter")
    print("PASS: first prompt names the task with the product, subsequent prompts leave it alone")
    print("PASS: chat only, then the previous proposal drives two separate images requested at 768 x 1024")

    fit = page.get_by_role("button", name="适应全部内容", exact=True)
    fit.click()
    cards.nth(4).click()
    cards.nth(5).click(modifiers=["Shift"])
    send(COMBINE, [FIRST, SECOND])
    check_image(6, SINGLE)
    expect(cards).to_have_count(7)
    expect(chat_images).to_have_count(7)
    assert len(calls) == 8 and calls[7]["images"] == [FIRST, SECOND]
    assert (calls[7]["width"], calls[7]["height"]) == (1024, 576)
    print("PASS: oversized batch uses previews only for chat and both originals for a single requested output")

    fit.click()
    cards.nth(6).click()
    send(VARIATIONS, [SINGLE])
    expect(cards).to_have_count(9)
    check_image(7, VARIANT)
    expect(chat_images).to_have_count(8)
    fit.click()
    failed = cards.nth(8)
    retry = failed.get_by_role("button", name="重试", exact=True)
    expect(retry).to_be_visible()
    assert len(calls) == 10
    assert all((c["width"], c["height"], c["images"]) == (1024, 576, [SINGLE]) for c in calls[8:10])
    failed_id = failed.get_attribute("data-poster-id")
    retry.click()
    check_image(8, RECOVERED)
    check_image(7, VARIANT)
    expect(cards).to_have_count(9)
    expect(chat_images).to_have_count(9)
    assert failed_id and failed.get_attribute("data-poster-id") == failed_id
    assert len(calls) == 11 and calls[10] == calls[9]
    assert not errors, errors
    print("PASS: one reference, two requested outputs and only the failed image retried")

    send(CHAT_FAILURE)
    expect(page.get_by_text(re.compile("C502")).first).to_be_visible()
    check_activity([("分析创作需求", "failed")]).locator("summary").click()
    expect(cards).to_have_count(9)
    expect(chat_images).to_have_count(9)
    assert len(calls) == 11
    assert not errors, errors
    print("PASS: every manual message goes to chat once, retries and tools bypass it, chat errors stop generation")

    send(KITTENS)
    expect(cards).to_have_count(11)
    check_image(9, CAT_A)
    check_image(10, CAT_B)
    expect(chat_images).to_have_count(11)
    assert len(calls) == 13
    expect(chat_images.nth(9)).to_have_attribute("alt", "窗边晒太阳的小猫")
    expect(chat_images.nth(10)).to_have_attribute("alt", "窗边晒太阳的小猫 2")
    cards.nth(10).click()
    expect(page.locator(".poster-canvas-name")).to_have_text("窗边晒太阳的小猫 2")
    with page.expect_download() as event:
        page.get_by_role("button", name="下载", exact=True).click()
    assert event.value.suggested_filename == "窗边晒太阳的小猫 2.jpg", event.value.suggested_filename
    for request in calls[11:]:
        prompt = request["prompt"]
        assert KITTEN_PROMPT in prompt and "画面中不要出现文字" in prompt, prompt
        assert "海报" not in prompt and "留足" not in prompt and "窗边晒太阳的小猫" not in prompt, prompt
    assert [turn["message"] for turn in chats] == [
        CREATE, EDIT, FOLLOW_UP, DISCUSS, PAIR, COMBINE, VARIATIONS, CHAT_FAILURE, KITTENS
    ]
    assert not errors, errors
    print("PASS: explicit two-image request overrides model count and omits poster and text layout instructions")

    expand = page.get_by_role("button", name="扩图", exact=True)
    slider = page.get_by_role("slider", name="扩图倍数", exact=True)
    frame = page.locator(".poster-expand-frame")
    expand.click()
    expect(slider).to_have_value("1.25")
    for key, value in (("min", "1"), ("max", "2"), ("step", "0.05")):
        expect(slider).to_have_attribute(key, value)
    expect(frame).to_be_visible()
    page.get_by_role("button", name="取消", exact=True).click()
    expect(frame).to_have_count(0)
    expect(cards).to_have_count(11)
    assert not uploads and len(calls) == 13 and len(chats) == 9

    cards.nth(10).click()
    expand.click()
    for _ in range(5):
        slider.press("ArrowRight")
    expect(slider).to_have_value("1.5")
    before = frame.bounding_box()
    x, y = before["x"] + before["width"] * .08, before["y"] + before["height"] * .5
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + before["width"] * .08, y + before["height"] * .08, steps=8)
    page.mouse.up()
    after = frame.bounding_box()
    assert after["x"] > before["x"] + 1 and after["y"] > before["y"] + 1, (before, after)
    assert not uploads and len(calls) == 13 and len(chats) == 9
    page.get_by_role("button", name="确认扩图", exact=True).click()
    check_image(11, EXPANDED)
    expanded_steps = [("检查参考图", "done"), *complete_image_steps]
    check_activity(expanded_steps).locator("summary").click()
    check_image(10, CAT_B)
    expect(selected_cards).to_have_count(1)
    expect(cards.nth(10)).to_have_class(re.compile("is-selected"))
    expect(cards).to_have_count(12)
    expect(chat_images).to_have_count(12)
    assert len(uploads) == 1 and uploads[0][0].startswith("image/") and uploads[0][1] > 0
    assert len(calls) == 14 and len(chats) == 9
    expect(title).to_have_text("我的摄影展方案")
    saved = page.evaluate("JSON.parse(localStorage.getItem('acp_chat_sessions_v1')).find(s=>s.title==='我的摄影展方案')")
    assert saved and saved["titleLocked"]
    saved_activities = [message["posterActivity"] for message in saved["messages"] if message.get("posterActivity")]
    assert [(step["label"], step["status"]) for step in saved_activities[-1]["steps"]] == expanded_steps
    assert calls[-1]["images"][0] == EXPAND_BASE
    assert (calls[-1]["width"], calls[-1]["height"]) == (1536, 864)
    assert not errors, errors
    print("PASS: preview and cancel stay local, dragging the 1.5x frame then confirming renders once at 1536 x 864")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            run(browser.new_page(viewport={"width": 1536, "height": 960}, service_workers="block"), sys.argv[1])
            run_disconnection(browser.new_page(viewport={"width": 1536, "height": 960}, service_workers="block"), sys.argv[1])
        finally:
            browser.close()

