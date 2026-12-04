// Fixed vocabularies used by the n8n workflow. Keep in sync with workflows/main-workflow.json.

export const APP_VERSION = 'v1.0.0 (Local)';

export const CATEGORIES = {
  SALES: 'Sales',
  CUSTOMER_SUPPORT: 'Support',
  COMPLAINT: 'Complaint',
  BILLING: 'Billing',
  REFUND_REQUEST: 'Refund',
  PARTNERSHIP: 'Partnership',
  SPAM: 'Spam',
  OTHER: 'Other',
};

export const PRIORITIES = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'];

export const PRIORITY_LABELS = {
  URGENT: 'Urgent',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
};

// Trello lists = source of truth for ticket status.
export const TICKET_LISTS = [
  'New Tickets',
  'In Progress',
  'Waiting for Customer',
  'Human Review',
  'Resolved',
];

export const NO_TICKET = 'No ticket';

export const STATUS_LABELS = {
  'New Tickets': 'New',
  'In Progress': 'In Progress',
  'Waiting for Customer': 'Waiting',
  'Human Review': 'Human Review',
  Resolved: 'Resolved',
  [NO_TICKET]: 'No ticket',
};

export const DEPARTMENTS = [
  'Sales',
  'Support',
  'Customer Relations',
  'Finance',
  'Management',
  'Spam Review',
  'Manual Review',
];
