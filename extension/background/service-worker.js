// background/service-worker.js

const DEFAULT_BACKEND_URL = 'http://localhost:8000';

async function getSettings() {
  return new Promise((resolve) => {
    if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
      resolve({ backendUrl: DEFAULT_BACKEND_URL, backendToken: '' });
      return;
    }
    chrome.storage.local.get({ backendUrl: DEFAULT_BACKEND_URL, backendToken: '' }, (items) => {
      resolve({
        backendUrl: normalizeBackendUrl(items.backendUrl),
        backendToken: typeof items.backendToken === 'string' ? items.backendToken : ''
      });
    });
  });
}

function normalizeBackendUrl(value) {
  try {
    const url = new URL(String(value || DEFAULT_BACKEND_URL));
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return DEFAULT_BACKEND_URL;
    }
    return url.origin;
  } catch (err) {
    return DEFAULT_BACKEND_URL;
  }
}

async function backendFetch(path, options = {}) {
  const { backendUrl, backendToken } = await getSettings();
  const headers = { ...(options.headers || {}) };
  if (backendToken) {
    headers['X-API-Key'] = backendToken;
  }
  const response = await fetch(`${backendUrl}${path}`, { ...options, headers });
  if (!response.ok) {
    throw new Error(`Backend request failed (${response.status})`);
  }
  return response.json();
}

// Handle messages from content scripts and popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (!request || typeof request !== 'object') {
    return false;
  }
  if (request.type === 'VISION_ANALYSIS_REQUEST') {
    handleVisionAnalysis(request.payload, sendResponse);
    return true;
  }
  if (request.type === 'PLAN_CANCEL_JOURNEY') {
    handlePlanCancelJourney(request.payload, sendResponse);
    return true;
  }
  if (request.type === 'REPORT_PATTERN') {
    reportPattern(request.payload);
  }
  return false;
});

async function handleVisionAnalysis(payload, sendResponse) {
  try {
    if (!payload || typeof payload !== 'object') {
      sendResponse({ is_dark_pattern: false, error: 'Invalid request' });
      return;
    }
    const screenshotDataUrl = await chrome.tabs.captureVisibleTab(null, { format: 'png' });
    const result = await backendFetch('/api/analyze-vision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        screenshot: screenshotDataUrl,
        page_url: payload.page_url,
        element_bounds: payload.element_bounds,
        html_context: payload.surrounding_html
      })
    });
    sendResponse(result);
  } catch (error) {
    console.error('[DPD Background] Vision analysis failed:', error.message);
    sendResponse({ is_dark_pattern: false, error: 'Vision analysis failed' });
  }
}

async function handlePlanCancelJourney(payload, sendResponse) {
  try {
    if (!payload || typeof payload !== 'object') {
      sendResponse({ error: 'Invalid request' });
      return;
    }
    const plan = await backendFetch('/api/plan-cancel-journey', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: String(payload.url || ''),
        dom_snapshot: String(payload.dom_snapshot || '').slice(0, 50000),
        goal: String(payload.goal || '').slice(0, 500)
      })
    });
    sendResponse(plan);
  } catch (error) {
    console.error('[DPD Background] Cancel journey planning failed:', error.message);
    sendResponse({ error: 'Cancel journey planning failed' });
  }
}

async function reportPattern(payload) {
  try {
    await backendFetch('/api/report-pattern', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (error) {
    console.error('[DPD Background] Reporting failed:', error.message);
  }
}

chrome.alarms.create('checkCache', { periodInMinutes: 60 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'checkCache') {
    // Reserved for future cache cleanup.
  }
});
