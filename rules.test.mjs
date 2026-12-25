import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

// Test the exact rules shipped in the standalone file.
const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const rules = page.match(/<script id="rules">([\s\S]*?)<\/script>/)[1];
const { normalize, checkLinks } = runInNewContext(rules + '\n;({normalize, checkLinks})');

const local = { label: 'Local (905) 555-0142', href: 'tel:(905) 555-0142', name: 'Call' };
const free = { label: 'Toll-free 1-866-555-01UP', href: 'tel:+18665550187', name: 'Call' };

test('common NANP punctuation and optional country codes', () => {
  for (const href of ['tel:905.555.0142', 'TEL:+1 (905) 555-0142', 'tel:1-905-555-0142', 'tel:%2B1905%20555%200142']) {
    assert.equal(normalize(href), '9055550142');
  }
  assert.equal(normalize(local.label, true), '9055550142');
});

test('phoneword letters map to the keypad without counting the descriptive prefix', () => {
  assert.equal(normalize(free.label, true), '8665550187');
  assert.equal(normalize('Call 1-866-555-01up', true), '8665550187');
  assert.equal(normalize('Office 1-905-555-01QZ', true), '9055550179');
});

test('a toll-free label pointing to the local line is a mismatch', () => {
  const { rows, repeated } = checkLinks([local, { ...free, href: local.href }]);
  assert.equal(rows[0].status, 'match');
  assert.equal(rows[1].status, 'mismatch');
  assert.equal(repeated, true);
});

test('repaired links match and are distinguishable', () => {
  const check = checkLinks([{...local, name: ''}, {...free, name: ''}]);
  assert.ok(check.rows.every(row => row.status === 'match'));
  assert.equal(check.repeated, false);
});

test('generic labels, multiple numbers, extensions and unsupported destinations require human review', () => {
  for (const label of ['', 'Call now', '+44 20 7946 0000', '905 555 0142 ext 2', '905 555 0142 x92', '905 555 0142 and 905 555 0143']) {
    assert.equal(checkLinks([{ ...local, label }]).rows[0].status, 'review');
  }
  for (const href of ['tel:911', 'tel:%GG', 'tel:9055550142;ext=3', 'tel:+9055550142', 'tel:+442079460000', 'mailto:test@example.com']) {
    assert.equal(checkLinks([{ ...local, href }]).rows[0].status, 'review');
  }
});

test('repeated names warn only across different numbers with explicit aria-labels', () => {
  assert.equal(checkLinks([local, { ...free, name: 'CALL' }]).repeated, true);
  assert.equal(checkLinks([local, { ...free, name: 'Toll-free' }]).repeated, false);
  assert.equal(checkLinks([local, { ...free, labelledBy: true }]).repeated, false);
  assert.equal(checkLinks([local, local]).repeated, false);
});
