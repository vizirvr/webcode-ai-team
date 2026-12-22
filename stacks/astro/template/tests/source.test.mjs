import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jsonLdText } from '../src/lib/seo.mjs';
test('SEO JSON-LD preserves data without allowing a script breakout', () => {
  const value={name:'</script><script>alert(1)</script>',text:'line\u2028separator'};
  const encoded=jsonLdText(value);
  assert.equal(encoded.includes('</script>'),false);
  assert.deepEqual(JSON.parse(encoded),value);
});
