const test = require('node:test');
const assert = require('node:assert/strict');
const safety = require('../extension/content/safety.js');

test('escapeHtml neutralizes HTML special characters', () => {
  assert.equal(
    safety.escapeHtml('<img src=x onerror="alert(1)">&\''),
    '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;&#39;'
  );
  assert.equal(safety.escapeHtml(null), '');
});

test('normalizeSeverity accepts only allowlisted severities', () => {
  assert.equal(safety.normalizeSeverity('critical'), 'CRITICAL');
  assert.equal(safety.normalizeSeverity('HIGH'), 'HIGH');
  assert.equal(safety.normalizeSeverity('"><script>'), 'LOW');
  assert.equal(safety.normalizeSeverity(undefined), 'LOW');
});

test('safeHttpUrl allows http(s) and rejects script/data URLs', () => {
  assert.equal(safety.safeHttpUrl('https://example.com/path'), 'https://example.com/path');
  assert.equal(safety.safeHttpUrl('http://localhost:8000/'), 'http://localhost:8000/');
  assert.equal(safety.safeHttpUrl('javascript:alert(1)'), null);
  assert.equal(safety.safeHttpUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(safety.safeHttpUrl('file:///etc/passwd'), null);
  assert.equal(safety.safeHttpUrl(''), null);
});
