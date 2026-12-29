"""Optional local check with Playwright and Chromium. Run from the repository root."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


def verify(browser, locale, lang):
    page = browser.new_page(viewport={"width": 1280, "height": 920}, locale=locale)
    page.add_init_script("""
        window.__copied = [];
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {writeText: async value => window.__copied.push(value)}
        });
    """)
    page.set_default_timeout(4000)
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
    page.goto(Path('docs/index.html').resolve().as_uri())
    assert page.locator('html').get_attribute('lang') == lang
    for key, expect in [('services','api,web,payments,ios,android'),('oshi','macos,netbsd'),('meteor','check-syntax')]:
        page.select_option('#example',key)
        assert page.locator('#csv').text_content()==expect
        with page.expect_download() as e:
            page.click('#download')
        assert e.value.suggested_filename == 'matrixpick.yml'
        yaml = Path('examples/'+key+'.yml').read_text(encoding='utf-8')
        assert e.value.path().read_text(encoding='utf-8') == yaml == page.locator('#yaml').text_content()
        page.click('#copy')
        assert page.evaluate('window.__copied.at(-1)') == yaml
        page.click('#none')
        assert page.locator('#copyCSV').is_disabled()
        page.click('#all')
        assert not page.locator('#copyCSV').is_disabled()
        assert yaml == page.locator('#yaml').text_content()
    for raw in ['', 'bad,name','oops = ok,', 'input = $'+'{{ github }}','one = foo;ls','fail = aaa bbb',
                'one\nOne','one-two\none_two','cd = f/../f','\n'.join('target'+str(i) for i in range(26)),
                'too-many = '+','.join('x'+str(i) for i in range(65))]:
        page.fill('#spec',raw)
        assert page.locator('#download').is_disabled() and not page.locator('#yaml').text_content(),raw
        assert page.locator('#err').text_content()
    spec = 'a/b-c\nweb = deploy-1, deploy-2, deploy-1\nXYZ'
    page.fill('#spec',spec)
    page.click('#all')
    page.click('#switch')
    assert page.locator('html').get_attribute('lang') != lang
    assert page.locator('#csv').text_content()=='a/b-c,deploy-1,deploy-2,XYZ'
    assert page.input_value('#spec') == spec
    page.click('#switch')
    page.select_option('#example','services')
    page.select_option('#example','own')
    assert page.input_value('#spec') == spec
    for width in [360,390,768,900,1280]:
        page.set_viewport_size({'width':width,'height':820})
        for key in ['services','oshi','meteor']:
            page.select_option('#example',key)
            page.locator('#details summary').click()
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'),(key,width)
    assert not errors and not requests,(errors,requests)
    page.close()
    print('Browser checks passed for',locale)

if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
        for locale,lang in [('de-DE','de'),('en-US','en')]:
            verify(browser,locale,lang)
        browser.close()
