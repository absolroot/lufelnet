"""Browser regression: python scripts/build/test-character-detail-entrance.py <origin>."""
import argparse
from playwright.sync_api import expect, sync_playwright

INSTRUMENT = """(() => {
  const original = Element.prototype.animate;
  window.cardEntrances = [];
  window.entranceId = el => el.matches('.ritual-item') ? `ritual-${el.dataset.ritual}` :
    `${el.closest('.innate-card') ? 'innate' : 'skill'}-${Array.from(el.parentNode.children).indexOf(el)}`;
  Element.prototype.animate = function(frames, options) {
    if (this.matches('.ritual-item, .skill-card') && options?.duration === 300) {
      window.cardEntrances.push({ id: window.entranceId(this), delay: options.delay, frames });
    }
    return original.call(this, frames, options);
  };
})();"""


def test(browser, origin, language, mobile=False, reduced=False):
    context = browser.new_context(viewport={"width": 390 if mobile else 1280, "height": 844 if mobile else 900},
                                  is_mobile=mobile, has_touch=mobile, reduced_motion="reduce" if reduced else "no-preference")
    page = context.new_page()
    page.add_init_script(INSTRUMENT)
    page.add_init_script("localStorage.setItem('lufel_allowlist_notice_v1',String(Date.now()+1000000000));")
    page.goto(f"{origin}/{language}/character/violet/", wait_until="domcontentloaded")
    skills = page.locator('.skills-card .skill-card')
    rituals = page.locator('.ritual-item')
    innate = page.locator('.innate-card .skill-card')
    expect(skills.first).to_be_visible()
    expect(rituals).to_have_count(7)
    expect(rituals.first.locator('.ritual-title')).not_to_be_empty()
    if language == 'kr':
        expect(innate.first).to_be_visible()
    cards = [*skills.all(), *rituals.all(), *innate.all()]
    ids = []
    for card in cards:
        key = card.evaluate('el => window.entranceId(el)')
        ids.append(key)
        card.scroll_into_view_if_needed()
        if not reduced:
            page.wait_for_function('key => window.cardEntrances.some(a => a.id === key)', arg=key)
    page.wait_for_timeout(600)
    for card in (skills.first, rituals.first):
        card.scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    entries = page.evaluate('window.cardEntrances')
    if reduced:
        assert entries == [], entries
    else:
        assert sorted(item['id'] for item in entries) == sorted(ids), entries
        assert all(item['frames'][0]['opacity'] == 0 and item['frames'][1]['opacity'] == 1 for item in entries)
        assert all(card.evaluate('el => getComputedStyle(el).opacity') == '1' for card in cards)
        if not mobile:
            assert any(item['delay'] > 0 for item in entries), entries
    context.close()
    print(f'PASS: {language}, mobile={mobile}, reduced={reduced}, {len(ids)} individual cards')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('origin')
    args = parser.parse_args()
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch()
        for language, mobile, reduced in [('kr', False, False), ('en', True, False), ('jp', False, True)]:
            test(browser, args.origin.rstrip('/'), language, mobile, reduced)
        browser.close()
