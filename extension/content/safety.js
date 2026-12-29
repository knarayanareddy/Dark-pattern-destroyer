// safety.js — Shared escaping and validation helpers for content scripts.
(function (root) {
  const SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeSeverity(value) {
    const upper = String(value || '').toUpperCase();
    return SEVERITIES.includes(upper) ? upper : 'LOW';
  }

  function safeHttpUrl(value, base) {
    try {
      const parsed = new URL(String(value || ''), base);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return null;
      }
      return parsed.href;
    } catch (err) {
      return null;
    }
  }

  const api = { escapeHtml, normalizeSeverity, safeHttpUrl, SEVERITIES };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.DPDSafety = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
