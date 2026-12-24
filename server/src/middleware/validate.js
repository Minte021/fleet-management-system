// Validation middleware (NFR-13): required fields, formats and ranges are checked before saving.
import { badRequest } from './errors.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

const checks = {
  string: (v, r) => {
    if (typeof v !== 'string') return 'must be text';
    const s = v.trim();
    if (r.required && !s) return 'is required';
    if (r.min && s.length < r.min) return `must be at least ${r.min} characters`;
    if (r.max && s.length > r.max) return `must be at most ${r.max} characters`;
    if (r.pattern && !r.pattern.test(s)) return r.patternMsg || 'has an invalid format';
    return null;
  },
  int: (v, r) => {
    const n = Number(v);
    if (!Number.isInteger(n)) return 'must be a whole number';
    if (r.minValue !== undefined && n < r.minValue) return `must be at least ${r.minValue}`;
    return null;
  },
  number: (v, r) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return 'must be a number';
    if (r.minValue !== undefined && n < r.minValue) return `must be at least ${r.minValue}`;
    if (r.gt !== undefined && n <= r.gt) return `must be greater than ${r.gt}`;
    return null;
  },
  date: (v) => {
    if (typeof v !== 'string' || !DATE_RE.test(v) || Number.isNaN(Date.parse(v))) return 'must be a date (YYYY-MM-DD)';
    return null;
  },
  time: (v) => (typeof v === 'string' && TIME_RE.test(v) ? null : 'must be a time (HH:MM)'),
  bool: (v) => (typeof v === 'boolean' ? null : 'must be true or false'),
  enum: (v, r) => (r.values.includes(v) ? null : `must be one of: ${r.values.join(', ')}`),
};

const convert = {
  string: (v) => v.trim(),
  int: (v) => Number(v),
  number: (v) => Number(v),
};

/**
 * validate({ field: { type, required, label, ... } }, { partial })
 * Cleans req.body to the listed fields. With partial=true missing fields are allowed (for updates).
 */
export function validate(schema, { partial = false } = {}) {
  return (req, res, next) => {
    const body = req.body || {};
    const errors = {};
    const clean = {};
    for (const [field, rule] of Object.entries(schema)) {
      const label = rule.label || field.replace(/_/g, ' ');
      const value = body[field];
      const missing = value === undefined || value === null || value === '';
      if (missing) {
        if (rule.required && !partial) errors[field] = `${label} is required`;
        else if (!partial && rule.default !== undefined) clean[field] = rule.default;
        else if (value === null || value === '') { if (!rule.required) clean[field] = null; }
        continue;
      }
      const msg = checks[rule.type](value, rule);
      if (msg) errors[field] = `${label} ${msg}`;
      else clean[field] = convert[rule.type] ? convert[rule.type](value) : value;
    }
    if (Object.keys(errors).length) {
      return next(badRequest(Object.values(errors).join('; '), errors));
    }
    req.body = clean;
    next();
  };
}

export function idParam(name = 'id') {
  return (req, res, next) => {
    const n = Number(req.params[name]);
    if (!Number.isInteger(n) || n <= 0) return next(badRequest('Invalid id.'));
    req.params[name] = n;
    next();
  };
}

export const isDate = (v) => typeof v === 'string' && DATE_RE.test(v) && !Number.isNaN(Date.parse(v));
