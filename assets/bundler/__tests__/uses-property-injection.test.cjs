const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { usesPropertyInjection } = require('../uses-property-injection.cjs');

let dir;
before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'property-injection-'));
});
after(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

const write = (name, source) => {
  const file = path.join(dir, name);
  fs.writeFileSync(file, source);
  return file;
};

test('detects @inject on a class property', () => {
  const file = write('property.tsx', "@injectable()\nexport class A {\n  @inject('a') protected readonly a: string\n}\n");
  assert.equal(usesPropertyInjection(file), true);
});

test('detects @multiInject on a class property', () => {
  const file = write('multi.tsx', "export class A {\n  @multiInject('a')\n  readonly a: string[]\n}\n");
  assert.equal(usesPropertyInjection(file), true);
});

test('ignores constructor injection and plain class decorators', () => {
  const file = write('constructor.tsx', "@injectable()\nexport class A {\n  constructor (@inject('a') private readonly a: string) {}\n}\n");
  assert.equal(usesPropertyInjection(file), false);
});

test('ignores files without decorators', () => {
  assert.equal(usesPropertyInjection(write('component.tsx', 'export const A = () => <div />')), false);
});

test('does not fail for files that cannot be read', () => {
  assert.equal(usesPropertyInjection(path.join(dir, 'missing.tsx')), false);
});
