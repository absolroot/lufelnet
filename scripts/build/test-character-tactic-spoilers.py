"""Browser regression: python scripts/build/test-character-tactic-spoilers.py <origin>."""
import argparse
from playwright.sync_api import expect, sync_playwright


def test(browser, origin, lang, mobile=False):
    context = browser.new_context(viewport={"width": 390 if mobile else 1280, "height": 844 if mobile else 900},
                                  is_mobile=mobile, has_touch=mobile)
    page = context.new_page()
    page.add_init_script("localStorage.setItem('spoilerToggle','false');"
                         "localStorage.setItem('lufel_allowlist_notice_v1',String(Date.now()+1000000000));")
    page.add_init_script("""(() => {
        const animate = Element.prototype.animate;
        window.partyStaggers = [];
        Element.prototype.animate = function(frames, options) {
            if (this.matches('.party-member, .tactic-party-lineup-member, .tactic-party-teammate')) {
                window.partyStaggers.push({ type: this.classList[0], delay: options?.delay, duration: options?.duration });
            }
            return animate.call(this, frames, options);
        };
    })();""")
    page.goto(f"{origin}/{lang}/character/closer-radiance/#character-tactic-parties", wait_until="domcontentloaded")
    section = page.locator(".tactic-party-card")
    section.locator('[data-tactic-group="kr-cn-tw"]').click()
    tiles = section.locator('.tactic-party-lineup-member.spoiler:visible')
    teammates = section.locator('.tactic-party-teammate.spoiler:visible')
    expect(tiles.first).to_be_visible()
    expect(teammates.first).to_be_visible()
    tiles.first.scroll_into_view_if_needed()
    page.wait_for_function("partyStaggers.some(item => item.type === 'tactic-party-lineup-member' && item.delay > 0)")
    editorial = page.locator('#recommended-party-content .party-member').first
    if editorial.count():
        editorial.scroll_into_view_if_needed()
        page.wait_for_function("partyStaggers.some(item => item.type === 'party-member' && item.delay > 0)")
    assert tiles.first.locator('img').first.evaluate('(img) => getComputedStyle(img).filter') == 'blur(4px)'
    assert teammates.first.locator('strong').evaluate('(name) => getComputedStyle(name).filter') == 'blur(4px)'
    initial_url = page.url
    first = tiles.first
    card_index = first.evaluate("el => Array.from(document.querySelectorAll('.tactic-party-example')).indexOf(el.closest('.tactic-party-example'))")
    card = section.locator(".tactic-party-example").nth(card_index)
    label = first.locator('.tactic-party-lineup-name').text_content()
    count = tiles.count()
    if mobile:
        first.tap()
    else:
        first.press('Enter')
    expect(tiles).to_have_count(count - 1)
    assert page.url == initial_url
    revealed = card.locator('.tactic-party-lineup-member:not(.spoiler)').filter(has_text=label).first
    expect(revealed).to_be_visible()
    portrait = revealed.locator('img').first
    assert portrait.evaluate('(img) => getComputedStyle(img).transitionDuration') == '0.3s'
    page.wait_for_function("(img) => getComputedStyle(img).filter === 'none'", arg=portrait.element_handle())
    count = teammates.count()
    teammate = teammates.first
    teammate.click()
    expect(teammates).to_have_count(count - 1)
    assert page.url == initial_url
    expect(section.locator('[data-tactic-party-reveal]')).to_have_count(0)
    assert [x.strip() for x in section.locator('[data-tactic-ritual]').all_text_contents()][1:] == ['A0', 'A1+', 'A6']
    expect(tiles.first).to_be_visible()
    # Revealed cards retain their original library navigation.
    destination = card.locator('.tactic-party-example-link').get_attribute('href')
    page.route('**/tactic/library/**', lambda route: route.fulfill(body='library', content_type='text/plain'))
    revealed.click()
    expect(page).to_have_url(origin + destination)
    context.close()
    print(f'PASS: {lang}, mobile={mobile}: blur, first activation, compact filters and normal navigation')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('origin')
    args = parser.parse_args()
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch()
        for language, mobile in [('en', False), ('jp', False), ('es', True)]:
            test(browser, args.origin.rstrip('/'), language, mobile)
        browser.close()
