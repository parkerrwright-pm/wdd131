import test from 'node:test';
import assert from 'node:assert/strict';
import { getApplicationLinks, initializeAmbassadorApplication } from '../scripts/ambassador.js';

const published = 'https://docs.google.com/forms/d/e/1FAIpQL-example/viewform';

test('unconfigured or unsafe form links do not open an application', () => {
    assert.deepEqual(getApplicationLinks(), { formUrl: '', embedUrl: '' });
    for (const value of ['javascript:alert(1)', 'http://docs.google.com/forms/d/e/example/viewform',
        'https://docs.google.com.evil.example/forms/d/e/example/viewform',
        'https://docs.google.com@evil.example/forms/d/e/example/viewform',
        'https://docs.google.com:8443/forms/d/e/example/viewform',
        'https://docs.google.com/forms/d/example/edit', 'https://forms.gle/', '/forms/d/example/viewform']) {
        assert.deepEqual(getApplicationLinks({ formUrl: value, embedUrl: value }), { formUrl: '', embedUrl: '' }, value);
    }
});

test('published Google Forms support embeds, direct links and a direct fallback', () => {
    assert.deepEqual(getApplicationLinks({ formUrl: 'https://forms.gle/example', embedUrl: published }),
        { formUrl: 'https://forms.gle/example', embedUrl: `${published}?embedded=true` });
    assert.deepEqual(getApplicationLinks({ embedUrl: `${published}?embedded=true` }),
        { formUrl: published, embedUrl: `${published}?embedded=true` });
    assert.deepEqual(getApplicationLinks({ formUrl: published, embedUrl: 'https://forms.gle/example' }),
        { formUrl: published, embedUrl: '' });
});

test('application UI shows availability and never claims a submission was received', () => {
    const element = () => ({ hidden: false, children: [], textContent: '',
        replaceChildren() { this.children = []; },
        append(child) { this.children.push(child); },
        removeAttribute(name) { delete this[name]; } });
    const ids = ['ambassador-application-status', 'ambassador-application-overview',
        'ambassador-form-embed', 'ambassador-form-direct', 'ambassador-form-link'];
    const nodes = Object.fromEntries(ids.map(id => [id, element()]));
    const page = { querySelector: selector => nodes[selector.slice(1)], createElement: element };
    initializeAmbassadorApplication(page, {});
    assert.match(nodes['ambassador-application-status'].textContent, /not open/);
    assert.equal(nodes['ambassador-form-direct'].hidden, true);
    assert.equal(nodes['ambassador-form-embed'].hidden, true);
    assert.equal(nodes['ambassador-application-overview'].hidden, false);

    initializeAmbassadorApplication(page, { embedUrl: published });
    assert.equal(nodes['ambassador-form-direct'].hidden, false);
    assert.equal(nodes['ambassador-form-link'].href, published);
    const frame = nodes['ambassador-form-embed'].children[0];
    assert.equal(frame.src, `${published}?embedded=true`);
    assert.equal(frame.title, 'Macro Plate Ambassador Application');
    assert.equal(frame.onload, undefined);
    assert.doesNotMatch(nodes['ambassador-application-status'].textContent, /received|submitted|approved/i);

    initializeAmbassadorApplication(page, {});
    assert.equal(nodes['ambassador-form-embed'].children.length, 0);
    assert.equal(nodes['ambassador-form-link'].href, undefined);
});
