import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderHealth } from '../../scripts/health.mjs';

const report = (ids) => ({ url: 'https://a/', pages: [{}], findings: ids.map((id) => ({ id })) });

test('renderHealth is stable across finding order and ignores network noise', () => {
  const a = renderHealth([report(['b', 'a', 'a', 'net_failed_requests'])], { playwright: '1' });
  const b = renderHealth([report(['a', 'b', 'a'])], { playwright: '1' });
  assert.equal(a, b);
  assert.match(a, /\| `a` \| 2 \|/);
});
