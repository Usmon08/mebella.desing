import test from 'node:test';
import assert from 'node:assert/strict';

import { voicePlan } from '../src/core/innovation.js';
import { catalog, createModule } from '../src/core/catalog.js';

const apostrophes = [
  ['U+0027', "'"],
  ['U+2018', '\u2018'],
  ['U+2019', '\u2019'],
  ['U+0060', '`'],
  ['U+02BB', '\u02BB'],
  ['U+02BC', '\u02BC'],
];

function fixture() {
  const selected = createModule(
    catalog.find(item => item.kind === 'drawer')
  );

  return {
    selected,
    project: {
      room: { w: 6000, h: 2800, d: 4000 },
      modules: [],
    },
  };
}

for (const [unicode, a] of apostrophes) {
  test(`${unicode}: modul qo‘shish`, () => {
    const { project } = fixture();

    const result = voicePlan(
      `600 mm tortma qo${a}sh`,
      project,
      null
    );

    assert.equal(result.type, 'add');
    assert.equal(result.module.kind, 'drawer');
    assert.equal(result.module.w, 600);
  });

  test(`${unicode}: enini o‘zgartirish`, () => {
    const { project, selected } = fixture();
    project.modules.push(selected);

    const result = voicePlan(
      `enini 700 mm o${a}zgartir`,
      project,
      selected
    );

    assert.equal(result.type, 'resize');
    assert.equal(result.id, selected.id);
    assert.equal(result.width, 700);
  });

  test(`${unicode}: o‘ngiga joylashtirish`, () => {
    const { project, selected } = fixture();
    selected.x = 1200;

    const result = voicePlan(
      `o${a}ngiga 600 mm tortma qo${a}sh`,
      project,
      selected
    );

    assert.equal(result.type, 'add');
    assert.equal(
      result.module.x,
      selected.x + selected.w
    );
  });
}
