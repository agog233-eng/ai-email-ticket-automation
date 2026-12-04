// Fixed category -> color mapping (color follows the category, never its rank).
// Validated categorical palette for the dark card surface #131823 (dataviz validator:
// lightness band, chroma, CVD separation >= 8, normal-vision >= 15, contrast >= 3:1 all PASS).
export const CATEGORY_COLORS = {
  SALES: '#3987e5',
  CUSTOMER_SUPPORT: '#d95926',
  COMPLAINT: '#199e70',
  BILLING: '#c98500',
  REFUND_REQUEST: '#d55181',
  PARTNERSHIP: '#0ca30c',
  SPAM: '#9085e9',
  OTHER: '#e66767',
  UNCLASSIFIED: '#64748b', // neutral: invalid emails without a category
};

export const CHART = {
  grid: '#252C3A',
  axis: '#94A3B8',
  line: '#818CF8',
  surface: '#131823',
};
