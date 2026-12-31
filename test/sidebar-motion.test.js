import test from 'node:test';
import assert from 'node:assert/strict';
import { initSidebar } from '../ui/sidebar.js';

function fixture(t, { motion = 'on', reduced = false } = {}) {
  const makeElement = () => {
    const events = {};
    const attrs = {};
    const styles = {};
    return {
      attrs, dataset: {}, styles,
      style: { setProperty(name, value) { styles[name] = value; } },
      addEventListener(name, callback) { events[name] = callback; },
      setAttribute(name, value) { attrs[name] = value; },
      emit(name, options = {}) { events[name]?.({ target: this, preventDefault() {}, ...options }); },
      focus() {}, setPointerCapture() {},
    };
  };
  const sidebar = makeElement();
  const toggle = makeElement();
  const divider = makeElement();
  const originalDocument = globalThis.document;
  const originalMedia = globalThis.matchMedia;
  globalThis.document = {
    documentElement: { dataset: { motion } },
    getElementById: (id) => ({ 'tab-sidebar': sidebar, 'tabs-toggle': toggle, 'sidebar-divider': divider }[id]),
  };
  globalThis.matchMedia = () => ({ matches: !reduced });
  t.after(() => {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
    if (originalMedia === undefined) delete globalThis.matchMedia;
    else globalThis.matchMedia = originalMedia;
  });
  const changes = [];
  const controls = initSidebar({ width: 240, collapsed: false, onChange: (state) => changes.push(state), onResize() {} });
  return { sidebar, toggle, divider, controls, changes };
}

test('a toggle opts into width easing only until the sidebar width transition ends', (t) => {
  const { sidebar, toggle } = fixture(t);
  assert.equal(sidebar.dataset.widthTransition, undefined);
  toggle.emit('click');
  assert.equal(sidebar.dataset.collapsed, 'true');
  assert.equal(toggle.attrs['aria-expanded'], 'false');
  assert.equal(sidebar.dataset.widthTransition, 'true');
  sidebar.emit('transitionend', { propertyName: 'width', target: {} });
  assert.equal(sidebar.dataset.widthTransition, 'true');
  sidebar.emit('transitionend', { propertyName: 'width' });
  assert.equal(sidebar.dataset.widthTransition, undefined);
});

test('drag, arrow sizing and restoring settings remain immediate', (t) => {
  const { sidebar, toggle, divider, controls, changes } = fixture(t);
  toggle.emit('click');
  toggle.emit('click');
  divider.emit('pointerdown', { button: 0, pointerId: 1, clientX: 20 });
  assert.equal(sidebar.dataset.widthTransition, undefined);
  divider.emit('pointermove', { pointerId: 1, clientX: 50 });
  assert.equal(sidebar.styles['--sidebar-width'], '270px');
  divider.emit('lostpointercapture', { pointerId: 1 });
  assert.deepEqual(changes.at(-1), { collapsed: false, width: 270 });
  divider.emit('keydown', { key: 'ArrowLeft' });
  assert.equal(sidebar.styles['--sidebar-width'], '262px');
  toggle.emit('click');
  controls.set({ width: 300, collapsed: false });
  assert.equal(sidebar.dataset.widthTransition, undefined);
  assert.equal(sidebar.styles['--sidebar-width'], '300px');
});

for (const setup of [{ motion: 'off' }, { reduced: true }]) {
  test('does not opt into easing when ' + (setup.reduced ? 'the OS requests reduced motion' : 'app motion is off'), (t) => {
    const { sidebar, toggle } = fixture(t, setup);
    toggle.emit('click');
    assert.equal(sidebar.dataset.collapsed, 'true');
    assert.equal(sidebar.dataset.widthTransition, undefined);
  });
}
