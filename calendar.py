"""Read the visible public NUIST academic calendar in a fresh browser."""
from playwright.sync_api import sync_playwright
import json
import sys
url='https://i.nuist.edu.cn/qljfwapp/sys/lwSchoolCalendar/schoolYearCalendar.do'
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="msedge" if sys.platform=="win32" else None,headless=True)
    try:
        page=browser.new_page()
        page.set_default_timeout(12000)
        page.goto(url,wait_until="domcontentloaded")
        page.get_by_text('1st',exact=True).nth(1).wait_for()
        print(json.dumps(page.locator('body').inner_text(),ensure_ascii=True))
    finally:
        browser.close()