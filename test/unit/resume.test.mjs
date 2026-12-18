import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isPageSuccessfullyCaptured,
  buildCompletedUrlSet,
  shouldSkipUrl,
  nextPageSerial,
} from '../../src/resume.mjs';

const origin = 'https://example.com';

test('isPageSuccessfullyCaptured accepts viewport shot', () => {
  assert.equal(
    isPageSuccessfullyCaptured({
      url: 'https://example.com/a',
      files: ['01_a_viewport.png'],
    }),
    true,
  );
});

test('isPageSuccessfullyCaptured accepts challenge shot', () => {
  assert.equal(
    isPageSuccessfullyCaptured({
      url: 'https://example.com/a',
      files: ['01_a_challenge.png'],
      blocked: { kind: 'cloudflare', reason: 'challenge' },
    }),
    true,
  );
});

test('isPageSuccessfullyCaptured rejects bare error rows', () => {
  assert.equal(
    isPageSuccessfullyCaptured({
      url: 'https://example.com/a',
      error: 'timeout',
    }),
    false,
  );
});

test('shouldSkipUrl skips normalized matches only when captured ok', () => {
  const pages = [
    {
      url: 'https://example.com/shop/',
      files: ['01_shop_viewport.png'],
    },
    {
      url: 'https://example.com/broken',
      error: 'Timeout',
    },
  ];
  const done = buildCompletedUrlSet(pages, origin);
  assert.equal(shouldSkipUrl('https://example.com/shop', done, origin), true);
  assert.equal(shouldSkipUrl('https://example.com/broken', done, origin), false);
  assert.equal(shouldSkipUrl('https://example.com/new', done, origin), false);
});

test('nextPageSerial continues after existing numbered names', () => {
  assert.equal(
    nextPageSerial([
      { name: '01_root' },
      { name: '52_product_viewport' },
      { name: 'no_number' },
    ]),
    53,
  );
});