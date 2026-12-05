// Privacy mode for demos and screenshots: masks every email address shown on screen.
// Turn on with ?privacy=1 (remembered for the browser tab), turn off with ?privacy=0.
// Display-only: no data is changed or sent anywhere.

const KEY = 'mailflow:privacy';
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
export const MASK = '•••••@•••••';

export function maskEmails(text) {
  return text.replace(EMAIL_RE, MASK);
}

function readFlag() {
  const param = new URLSearchParams(window.location.search).get('privacy');
  try {
    if (param === '1') sessionStorage.setItem(KEY, '1');
    if (param === '0') sessionStorage.removeItem(KEY);
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return param === '1'; // storage blocked: only for this page load
  }
}

function maskNode(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    const masked = maskEmails(node.nodeValue);
    if (masked !== node.nodeValue) node.nodeValue = masked;
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  // Tooltips can contain addresses too
  if (node.hasAttribute?.('title')) {
    const t = node.getAttribute('title');
    const masked = maskEmails(t);
    if (masked !== t) node.setAttribute('title', masked);
  }
  for (const child of node.childNodes) maskNode(child);
}

/** Starts masking if privacy mode is on. Returns true when active. */
export function initPrivacyMode() {
  if (!readFlag()) return false;
  document.documentElement.dataset.privacy = 'on';
  const start = () => {
    maskNode(document.body);
    // The masked text contains no "@domain.tld", so re-masking never loops.
    new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'characterData') maskNode(m.target);
        else if (m.type === 'attributes') maskNode(m.target);
        else m.addedNodes.forEach(maskNode);
      }
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['title'],
    });
  };
  if (document.body) start();
  else window.addEventListener('DOMContentLoaded', start, { once: true });
  return true;
}
