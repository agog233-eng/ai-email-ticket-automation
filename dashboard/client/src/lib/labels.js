// Human-friendly labels for raw workflow values.

const REASONS = {
  financial_topic: 'Financial topic',
  security_or_fraud: 'Security or fraud',
  legal: 'Legal threat',
  sensitive_personal_data: 'Sensitive personal data',
  serious_complaint: 'Serious complaint',
  low_confidence: 'Low AI confidence',
  unclassified: 'Unclassified email',
  possible_prompt_injection: 'Possible prompt injection',
  order_id_not_found_in_email: 'Order ID not found in email',
  ai_output_unusable: 'AI output unusable',
  draft_guardrail: 'Draft guardrail (risky wording)',
  empty_body: 'Empty email body',
};

/** "ai_flag:Email contains X" -> "AI flag: Email contains X", "financial_topic" -> "Financial topic" */
export function humanizeReason(r) {
  if (r.startsWith('ai_flag:')) return `AI flag: ${r.slice(8)}`;
  if (REASONS[r]) return REASONS[r];
  return r.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

const LANGUAGES = {
  bs: 'Bosnian',
  hr: 'Croatian',
  sr: 'Serbian',
  en: 'English',
  de: 'German',
  es: 'Spanish',
  fr: 'French',
  it: 'Italian',
};
export const languageLabel = (code) =>
  code ? `${LANGUAGES[code] || code.toUpperCase()} (${code})` : '—';

export const sentimentLabel = (s) =>
  s ? s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '—';

/** "category_default:BILLING" -> "Category default (BILLING)", "order_not_delivered" -> "Order not delivered" */
export function priorityRuleLabel(rule) {
  if (!rule) return null;
  const [name, arg] = rule.split(':');
  const text = name.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  return arg ? `${text} (${arg})` : text;
}

export const providerLabel = (p) =>
  ({ gemini: 'Gemini', groq: 'Groq (fallback)', none: 'None' })[p] || p || '—';
