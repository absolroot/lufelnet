import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../../assets/js/site-behavior.js', import.meta.url), 'utf8');

function load(path, { host = 'lufel.net', navigator = {}, elements = {} } = {}) {
    let now = 0;
    let focused = true;
    let interval;
    let observe;
    const events = [];
    const documentListeners = new Map();
    const windowListeners = new Map();
    const location = new URL(path, `https://${host}`);

    class Element {
        isConnected = true;
        validity = { valid: true };
        dataset = {};
        constructor(selector) { this.selector = selector; }
        matches(selector) { return selector.split(', ').includes(this.selector); }
        closest(selector) { return this.matches(selector) ? this : null; }
    }
    class HTMLInputElement extends Element {}
    const document = {
        visibilityState: 'visible',
        documentElement: { lang: 'en', dataset: {} },
        hasFocus: () => focused,
        addEventListener: (event, handler) => documentListeners.set(event, handler),
        querySelector: selector => elements[selector] || null,
    };
    const window = {
        gtag: (command, event, parameters) => events.push({ command, event, ...parameters }),
        addEventListener: (event, handler) => windowListeners.set(event, handler),
        IntersectionObserver: true,
    };
    window.top = window;
    vm.runInNewContext(source, {
        window, document, location, navigator, URL, Element, HTMLInputElement,
        innerHeight: 800,
        performance: { now: () => now },
        setInterval: callback => (interval = callback),
        clearInterval: () => { interval = undefined; },
        IntersectionObserver: class {
            constructor(callback) { observe = callback; }
            observe() {}
            unobserve() {}
        },
    });
    documentListeners.get('DOMContentLoaded')?.();
    return {
        events, window, Element, HTMLInputElement,
        trigger: (type, target, isTrusted = true) => documentListeners.get(type)?.({ target, isTrusted }),
        expose: element => observe([{
            target: element, isIntersecting: true, rootBounds: { height: 800 },
            boundingClientRect: { height: 500 }, intersectionRect: { height: 300 },
        }]),
        tick: seconds => {
            for (let step = 0; step < seconds; step++) {
                now += 1000;
                interval?.();
            }
        },
        blur: () => {
            focused = false;
            windowListeners.get('blur')?.();
        },
    };
}

test('excludes previews and privacy opt-outs', () => {
    for (const options of [{ host: 'localhost' }, { navigator: { globalPrivacyControl: true } },
        { navigator: { doNotTrack: '1' } }]) {
        assert.equal(load('/kr/tier/', options).events.length, 0);
    }
});

test('calculator initialization is excluded and valid conditions count once per page', () => {
    const page = load('/jp/defense-calc/?name=private-input');
    const input = new page.HTMLInputElement('#baseDefenseInput');
    input.type = 'number';
    input.value = '123456';
    page.trigger('change', input, false);
    assert.deepEqual(page.events.map(event => event.event), ['ln_page_ready']);
    page.trigger('input', input);
    assert.equal(page.events.at(-1).event, 'ln_feature_used');
    page.trigger('change', input);
    page.trigger('change', input);
    assert.equal(page.events.filter(event => event.event === 'ln_feature_used').length, 1);
    assert.equal(page.events.filter(event => event.ln_action === 'boss_input').length, 3);
    const serialized = JSON.stringify(page.events);
    assert.doesNotMatch(serialized, /123456|private-input/);
    assert.equal(page.events[0].ln_locale, 'jp');
    page.window.LufelBehavior.bossPreset(220);
    assert.equal(page.events.at(-1).ln_variant, 'boss_220');
});

test('weapon switches flush the previous weapon and background time is excluded', () => {
    const page = load('/en/wonder-weapon/');
    const panel = new page.Element('#weaponDetail');
    page.window.LufelBehavior.weapon(panel, 'arc-knife', 'entry');
    page.expose(panel);
    page.tick(5);
    page.window.LufelBehavior.weapon(panel, 'all-in', 'tab');
    page.expose(panel);
    page.tick(3);
    page.blur();
    page.tick(90);
    const times = page.events.filter(event => event.event === 'ln_content_time');
    assert.deepEqual(times.map(event => [event.ln_entity, event.ln_visible_seconds]), [['arc-knife', 5], ['all-in', 3]]);
    assert.equal(page.events.filter(event => event.event === 'ln_content_view').length, 2);
});

test('tier destinations and tactic IDs use stable public values', () => {
    const tier = load('/cn/tier/');
    tier.window.LufelBehavior.tierCharacter('/cn/character/joker/?ignored=private');
    assert.equal(tier.events.at(-1).ln_entity, 'joker');
    assert.doesNotMatch(JSON.stringify(tier.events), /ignored=private/);
    const maker = load('/tactic-maker/?library=private-share-code');
    maker.window.LufelBehavior.tacticPost('load_tactic', 42, 'v3');
    assert.equal(maker.events.at(-1).ln_entity, 'tactic_42');
    assert.equal(maker.events.at(-1).ln_variant, 'v3');
    assert.doesNotMatch(JSON.stringify(maker.events), /private-share-code/);
});
