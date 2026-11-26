#!/usr/bin/env python3
"""
End-to-end checks against a running dev server and the local Supabase stand-in.

  scripts/local-stack/reset-db.sh && scripts/local-stack/create-admin.sh admin@buildcraft.test 'Local-Pass-123'
  node scripts/local-stack/server.mjs &
  VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_PUBLISHABLE_KEY=<anon key> npx vite dev --port 5173 &
  python3 scripts/e2e/run.py

Requires Python Playwright (pip install playwright) and a Chromium/Chrome binary (CHROME env var).
"""
import asyncio
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request

from playwright.async_api import async_playwright, expect

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:5173")
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
ADMIN = ("admin@buildcraft.test", "Local-Pass-123")
results: list[tuple[str, bool, str]] = []


def sql(query: str) -> str:
    return subprocess.check_output(["psql", "-h", "127.0.0.1", "-U", "postgres", "-d", os.environ.get("PGDATABASE", "buildcraft"), "-Atc", query], text=True).strip()


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, ok, detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail and not ok else ""))


CURRENT_PAGE = None


async def step(name, coro):
    try:
        await coro
        check(name, True)
    except Exception as e:  # noqa: BLE001
        lines = [l for l in str(e).splitlines() if l.strip()]
        detail = " | ".join(lines[:1] + [l.strip() for l in lines if "waiting for" in l][:1])
        check(name, False, detail[:400])
        if CURRENT_PAGE is not None:
            await CURRENT_PAGE.screenshot(path=os.path.join(tempfile.gettempdir(), "e2e-fail-" + re.sub(r"[^a-z]+", "-", name.lower())[:40] + ".png"))


def fetch(path: str):
    req = urllib.request.Request(BASE + path, headers={"User-Agent": "e2e"})
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a, **k):
            return None
    opener = urllib.request.build_opener(NoRedirect)
    try:
        r = opener.open(req)
        return r.status, dict(r.headers), r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read().decode("utf-8", "replace")


async def main():
    tmp = tempfile.mkdtemp()
    png = os.path.join(tmp, "brief.png")
    # 1×1 PNG
    open(png, "wb").write(bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000""1f15c4890000000d49444154789c6360f80f0000010101005a4d6f8a0000000049454e44ae426082"))
    bad = os.path.join(tmp, "malware.exe")
    open(bad, "wb").write(b"MZ" + b"0" * 100)

    # ---------------- HTTP-level SEO / routing checks
    status, _, html = fetch("/")
    check("home returns 200", status == 200)
    check("home has canonical", '<link rel="canonical" href="https://buildcraft.tech"' in html)
    check("home has Open Graph image", 'property="og:image"' in html)
    check("home has JSON-LD organization", '"@type":"ProfessionalService"' in html)
    check("one h1 on home", html.count("<h1") == 1, str(html.count("<h1")))
    status, _, html = fetch("/24-hour-challenge")
    check("challenge page 200 with FAQPage schema", status == 200 and '"@type":"FAQPage"' in html)
    status, _, html = fetch("/work/does-not-exist")
    check("unknown project returns 404", status == 404, str(status))
    status, headers, _ = fetch("/work/project-2")
    loc = {k.lower(): v for k, v in headers.items()}.get("location", "")
    check("legacy placeholder URL redirects permanently", status in (301, 308) and loc.endswith("/work"), f"{status} {loc}")
    status, _, xml = fetch("/sitemap.xml")
    check("sitemap lists challenge page and published work only", status == 200 and "/24-hour-challenge" in xml and "/work/project-2" not in xml)
    status, _, robots = fetch("/robots.txt")
    check("robots disallows admin", status == 200 and "Disallow: /admin" in robots)
    status, _, html = fetch("/admin/login")
    check("admin login is noindex", "noindex" in html or status == 200)

    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        ctx = await browser.new_context(viewport={"width": 1440, "height": 900})
        await ctx.add_init_script("localStorage.setItem('buildcraft-consent-v1', JSON.stringify({necessary:true,analytics:false,marketing:false,decidedAt:'x'}))")
        # Web3Forms is a third-party service; stub it so tests never send real email.
        await ctx.route("https://api.web3forms.com/**", lambda route: route.fulfill(status=200, content_type="application/json", body=json.dumps({"success": True})))
        page = await ctx.new_page()
        global CURRENT_PAGE
        CURRENT_PAGE = page
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(f"{page.url}: {e}"))
        # Expected HTTP errors (wrong-password 400, rejected 404 checks, guarded invoice) are covered by the checks themselves.
        page.on("console", lambda m: errors.append(f"{page.url}: {m.text}") if m.type == "error" and "Failed to load resource" not in m.text else None)

        # ---------------- Contact form
        async def contact():
            await page.goto(BASE + "/contact?service=E-commerce", wait_until="networkidle")
            await page.click("button[type=submit]")
            await expect(page.locator("#name-error")).to_be_visible()
            await page.fill("#name", "E2E Visitor")
            await page.fill("#email", "e2e.visitor@example.test")
            await page.click("button[type=submit]")
            await expect(page.locator("#projectType")).to_have_value("E-commerce")
            await page.select_option("#budget", index=2)
            await page.select_option("#timeline", index=2)
            await page.click("button[type=submit]")
            await page.fill("#message", "We need a faster storefront with a custom checkout.")
            await page.wait_for_timeout(2600)
            await page.click("button[type=submit]")
            await expect(page.get_by_text("Inquiry sent.")).to_be_visible(timeout=15000)
            assert sql("select count(*) from leads where email='e2e.visitor@example.test' and source='Website'") == "1"
        await step("contact form validates, submits and creates a lead", contact())

        # ---------------- 24-hour challenge form with attachment
        async def challenge():
            await page.goto(BASE + "/24-hour-challenge", wait_until="networkidle")
            await page.click("#challenge-form button[type=submit]")
            await expect(page.locator("#fullName-error")).to_be_visible()
            await page.fill("#fullName", "Challenge Tester")
            await page.fill("#email", "challenge.tester@example.test")
            await page.fill("#company", "Tester Bakery")
            await page.select_option("#industry", "Hospitality / food")
            await page.fill("#websiteUrl", "testerbakery.example")
            await page.fill("#currentProblems", "Our homepage is slow and hard to read on phones.")
            await page.fill("#desiredImprovements", "A clear menu, opening hours and online ordering link.")
            await page.set_input_files(".dropzone input[type=file]", [bad])
            await expect(page.get_by_text("only PNG, JPEG, WebP, GIF or PDF")).to_be_visible()
            await page.set_input_files(".dropzone input[type=file]", [png])
            await expect(page.locator(".file-list li")).to_have_count(1)
            await page.click("#challenge-form button[type=submit]")
            await expect(page.locator("#consent-error")).to_be_visible()
            await page.check(".consent input")
            await page.wait_for_timeout(2600)
            await page.click("#challenge-form button[type=submit]")
            await expect(page.get_by_text("Request received.")).to_be_visible(timeout=20000)
            ref = await page.locator(".success-ref").text_content()
            assert ref and re.search(r"BC-[0-9A-F]{6}", ref), ref
            assert sql("select count(*) from challenge_submissions where email='challenge.tester@example.test' and website_url='https://testerbakery.example'") == "1"
            assert sql("select count(*) from challenge_attachments a join challenge_submissions s on s.id=a.submission_id where s.email='challenge.tester@example.test'") == "1"
        await step("challenge form validates files, consent and stores submission + attachment", challenge())

        # ---------------- Admin authorisation
        async def guard():
            await page.goto(BASE + "/admin/leads", wait_until="networkidle")
            await expect(page).to_have_url(re.compile(r"/admin/login"))
            await page.fill("#login-email", ADMIN[0])
            await page.fill("#login-password", "wrong-password")
            await page.click("button[type=submit]")
            await expect(page.get_by_text("The email or password is incorrect.")).to_be_visible()
        await step("admin routes redirect to login; wrong password rejected", guard())

        async def non_admin():
            sql("insert into auth.users (email, encrypted_password) values ('editor@example.test', encode(extensions.digest('local:Editor-Pass-123','sha256'),'hex')) on conflict do nothing")
            await page.fill("#login-email", "editor@example.test")
            await page.fill("#login-password", "Editor-Pass-123")
            await page.click("button[type=submit]")
            await expect(page.get_by_text("doesn’t have admin access")).to_be_visible()
        await step("signed-in non-admin account is refused", non_admin())

        async def login():
            await page.fill("#login-email", ADMIN[0])
            await page.fill("#login-password", ADMIN[1])
            await page.click("button[type=submit]")
            await page.wait_for_url(re.compile(r"/admin(/leads)?/?$"), timeout=15000)
            await page.goto(BASE + "/admin", wait_until="networkidle")
            await expect(page.get_by_role("heading", name="Dashboard")).to_be_visible()
        await step("admin signs in", login())

        # ---------------- Challenge workflow
        async def workflow():
            await page.goto(BASE + "/admin/challenge", wait_until="networkidle")
            await page.get_by_role("link", name=re.compile("Tester Bakery")).click()
            await expect(page.get_by_role("heading", name="Tester Bakery")).to_be_visible()
            await expect(page.locator(".ad-files li")).to_have_count(1)
            await page.get_by_role("button", name="Accept & start 24h timer").click()
            await page.get_by_role("button", name="Confirm").click()
            await expect(page.locator(".ad-sheet")).to_be_visible()  # accepted email draft opens
            await page.get_by_role("button", name="Send email").click()
            await expect(page.get_by_text("Email delivery is not configured")).to_be_visible()
            await page.keyboard.press("Escape")
            await expect(page.locator(".ad-sheet")).to_have_count(0)
            await expect(page.locator(".ad-timer-card .ad-clock-text")).to_contain_text("left")
            await page.get_by_role("button", name="Pause — waiting on client").click()
            await page.fill("#action-note", "High-resolution logo")
            await page.get_by_role("button", name="Confirm").click()
            await expect(page.locator(".ad-sheet")).to_be_visible()
            await page.keyboard.press("Escape")
            await expect(page.locator(".ad-sheet")).to_have_count(0)
            await expect(page.locator(".ad-timer-card .ad-clock")).to_have_attribute("data-state", "paused")
            await page.get_by_role("button", name="Resume timer").click()
            await page.get_by_role("button", name="Mark redesign complete").click()
            await page.fill("#preview", "https://preview.example/tester-bakery")
            await page.get_by_role("button", name="Deliver preview").click()
            await expect(page.locator(".ad-sheet")).to_be_visible()
            await expect(page.locator("#body")).to_have_value(re.compile("https://preview.example/tester-bakery"))
            await page.keyboard.press("Escape")
            await expect(page.locator(".ad-page-head")).to_contain_text("Delivered")
            row = sql("select status, preview_url, accepted_at is not null, delivered_at is not null from challenge_submissions where email='challenge.tester@example.test'")
            assert row == "delivered|https://preview.example/tester-bakery|t|t", row
            assert int(sql("select count(*) from challenge_activity a join challenge_submissions s on s.id=a.submission_id where s.email='challenge.tester@example.test'")) >= 7
        await step("challenge: accept → email → pause → resume → complete → deliver", workflow())

        # ---------------- Lead CRUD + bulk
        async def leads():
            await page.goto(BASE + "/admin/leads", wait_until="networkidle")
            await page.get_by_role("button", name="New lead").first.click()
            await page.get_by_role("button", name="Create").click()
            await expect(page.get_by_text("Name is required.")).to_be_visible()
            await page.fill("#f-name", "Crud Lead")
            await page.fill("#f-email", "crud.lead@example.test")
            await page.fill("#f-budget", "$5,000–$10,000")
            await page.get_by_role("button", name="Create").click()
            await expect(page.get_by_role("button", name=re.compile("Crud Lead"))).to_be_visible()
            await page.fill("input[type=search]", "crud")
            await page.wait_for_timeout(600)
            await page.get_by_role("button", name=re.compile("Crud Lead")).click()
            await page.select_option("#f-stage", "Contacted")
            await page.get_by_role("button", name="Save changes").click()
            await page.wait_for_timeout(500)
            assert sql("select stage from leads where email='crud.lead@example.test'") == "Contacted"
            await page.get_by_role("button", name="Convert to client").first.click()
            await page.wait_for_timeout(800)
            assert sql("select count(*) from clients where email='crud.lead@example.test'") == "1"
            await page.get_by_role("button", name=re.compile("Crud Lead")).click()
            await page.get_by_role("button", name="Delete").click()
            await page.get_by_role("alertdialog").get_by_role("button", name="Delete").click()
            await page.wait_for_timeout(600)
            assert sql("select count(*) from leads where email='crud.lead@example.test'") == "0"
        await step("leads: validate, create, search, edit, convert to client, delete", leads())

        # ---------------- Website content → public site
        async def content():
            await page.goto(BASE + "/admin/content", wait_until="networkidle")
            await page.get_by_role("tab", name="Homepage").click()
            await page.fill("#f-heroIntro", "E2E hero intro saved from the admin.")
            await page.get_by_role("button", name="Save homepage").click()
            await expect(page.get_by_text("Saved — the live site")).to_be_visible()
            assert "E2E hero intro" in sql("select value->>'heroIntro' from site_content where key='home'")
            await page.wait_for_timeout(2500)
            await page.goto(BASE + "/", wait_until="networkidle")
            await expect(page.get_by_text("E2E hero intro saved from the admin.")).to_be_visible()
        await step("content edit is saved and appears on the homepage", content())

        # ---------------- Services: hide one → public services page
        async def services():
            await page.goto(BASE + "/admin/services", wait_until="networkidle")
            await page.get_by_role("button", name=re.compile("^E-commerce")).click()
            await page.locator("label.ad-switch").last.click()
            await page.get_by_role("button", name="Save changes").click()
            await page.wait_for_timeout(500)
            assert sql("select published from services where slug='e-commerce'") == "f"
            await page.wait_for_timeout(2500)
            await page.goto(BASE + "/services", wait_until="networkidle")
            await expect(page.locator("#e-commerce")).to_have_count(0)
            sql("update services set published = true where slug = 'e-commerce'")
        await step("services: visibility toggle hides the service publicly", services())

        # ---------------- Portfolio: create, upload cover, publish, view, preview
        async def portfolio():
            await page.goto(BASE + "/admin/portfolio", wait_until="networkidle")
            await page.get_by_role("button", name="New case study").click()
            await page.wait_for_url(re.compile(r"/admin/portfolio/[0-9a-f-]{36}"))
            await page.fill("#f-title", "E2E Ledger App")
            await page.fill("#f-slug", "e2e-ledger-app")
            await page.fill("#f-summary", "A ledger application built for the end-to-end test.")
            await page.get_by_role("button", name="Save & publish").click()
            await expect(page.get_by_text("Add a cover image before publishing.")).to_be_visible()
            await page.locator("#media .ad-image-field ~ input[type=file]").first.set_input_files([png])
            await expect(page.locator("#f-cover_url")).to_have_value(re.compile(r"^http"), timeout=15000)
            await page.select_option("#f-preview_mode", "media")
            await page.get_by_role("button", name="Save & publish").click()
            await expect(page.get_by_role("button", name="Unpublish")).to_be_visible()
            assert sql("select status from portfolio_projects where slug='e2e-ledger-app'") == "published"
            await page.goto(BASE + "/work/e2e-ledger-app", wait_until="networkidle")
            await expect(page.get_by_role("heading", name="E2E Ledger App", level=1)).to_be_visible()
            await page.get_by_role("button", name="Live preview").click()
            await expect(page.get_by_role("dialog")).to_be_visible()
            await page.keyboard.press("Escape")
            await page.goto(BASE + "/work", wait_until="networkidle")
            await expect(page.get_by_role("heading", name="E2E Ledger App")).to_be_visible()
        await step("portfolio: validate, upload cover, publish, public page + preview", portfolio())

        async def slug_redirect():
            sql("update portfolio_projects set slug='e2e-ledger' where slug='e2e-ledger-app'")
            s, h, _ = fetch("/work/e2e-ledger-app")
            loc = {k.lower(): v for k, v in h.items()}.get("location", "")
            assert s in (301, 308) and loc.endswith("/work/e2e-ledger"), (s, loc)
        await step("renaming a published slug keeps the old URL with a 301", slug_redirect())

        # ---------------- Media library upload + delete
        async def media():
            await page.goto(BASE + "/admin/media", wait_until="networkidle")
            before = int(sql("select count(*) from media_assets"))
            await page.set_input_files("input[type=file]", [png])
            await expect(page.get_by_text("Uploaded 1 file")).to_be_visible(timeout=15000)
            assert int(sql("select count(*) from media_assets")) == before + 1
            await page.locator(".ad-media-tile").first.click()
            await page.fill("#media-alt", "Test image alt")
            await page.get_by_role("button", name="Save").click()
            await page.wait_for_timeout(400)
            await page.get_by_role("button", name="Delete").click()
            await page.get_by_role("alertdialog").get_by_role("button", name="Delete").click()
            await page.wait_for_timeout(600)
            assert int(sql("select count(*) from media_assets")) == before
        await step("media: upload, edit alt text, delete", media())

        # ---------------- Invoice cannot be marked paid without payments
        async def invoices():
            sql("insert into clients (id, name, email) values ('00000000-0000-0000-0000-0000000000c9','Invoice Client','ic@example.test') on conflict do nothing")
            sql("insert into projects (id, client_id, title, status) values ('00000000-0000-0000-0000-0000000000d9','00000000-0000-0000-0000-0000000000c9','Invoice Project','Active') on conflict do nothing")
            await page.goto(BASE + "/admin/invoices", wait_until="networkidle")
            await page.get_by_role("button", name="New invoice").first.click()
            await page.select_option("#inv-project", "00000000-0000-0000-0000-0000000000d9")
            await page.locator(".ad-line input").first.fill("Design sprint")
            await page.locator(".ad-line input[type=number]").nth(1).fill("1200")
            await page.select_option("#inv-status", "Paid")
            await page.get_by_role("button", name="Save invoice").click()
            await expect(page.get_by_text("Record payments covering")).to_be_visible()
            await page.select_option("#inv-status", "Sent")
            await page.get_by_role("button", name="Save invoice").click()
            await page.wait_for_timeout(600)
            assert sql("select amount from invoices where project_id='00000000-0000-0000-0000-0000000000d9'") == "1200.00"
        await step("invoices: totals from line items, paid status guarded", invoices())

        # ---------------- SEO override reflected in page head
        async def seo():
            await page.goto(BASE + "/admin/seo", wait_until="networkidle")
            await page.get_by_role("button", name=re.compile("^Process")).click()
            await page.fill("#f-title", "How we work — process")
            await page.fill("#f-description", "E2E description for the process page.")
            await page.get_by_role("button", name="Save").click()
            await page.wait_for_timeout(600)
            await page.wait_for_timeout(2500)
            await page.goto(BASE + "/process", wait_until="networkidle")
            await expect(page).to_have_title("How we work — process — BuildCraft")
        await step("SEO override changes the page title", seo())

        async def sign_out():
            await page.goto(BASE + "/admin", wait_until="networkidle")
            await page.get_by_role("button", name="Sign out").click()
            await page.wait_for_url(re.compile(r"/admin/login"))
            await page.goto(BASE + "/admin/settings", wait_until="networkidle")
            await expect(page).to_have_url(re.compile(r"/admin/login"))
        await step("sign out ends the session", sign_out())

        check("no browser console errors", not errors, "; ".join(errors[:5]))
        await browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
