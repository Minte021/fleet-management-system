// Clear error messages for every failure (NFR-07).
export class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (msg, details) => new AppError(400, msg, details);
export const unauthorized = (msg = 'Please log in.') => new AppError(401, msg);
export const forbidden = (msg = 'You do not have permission to use this function.') => new AppError(403, msg);
export const notFound = (what = 'Record') => new AppError(404, `${what} not found.`);
export const conflict = (msg, details) => new AppError(409, msg, details);

// Translate PostgreSQL constraint errors into readable messages.
function fromPg(err) {
  switch (err.code) {
    case '23505': {
      const field = /\((.+?)\)=/.exec(err.detail || '')?.[1] || 'value';
      return conflict(`That ${field.replace(/_/g, ' ')} is already in use.`);
    }
    case '23503':
      return conflict('This record is linked to other records and cannot be changed or removed.');
    case '23514':
      return badRequest('A value is outside the allowed range.');
    case '22P02':
    case '22007':
    case '22008':
      return badRequest('A value has an invalid format.');
    default:
      return null;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Endpoint not found.' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const appErr = err instanceof AppError ? err : fromPg(err);
  if (appErr) {
    return res.status(appErr.status).json({ error: appErr.message, details: appErr.details });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON.' });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
}
