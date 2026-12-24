// FR-23 to FR-26.
import { Router } from 'express';
import * as reportService from '../services/reportService.js';
import { requireRole } from '../middleware/auth.js';
import { isDate } from '../middleware/validate.js';
import { badRequest } from '../middleware/errors.js';
import { ROLES } from '../config.js';

export const dashboardRouter = Router();
export const reportRouter = Router();

dashboardRouter.get('/', requireRole(ROLES.MANAGER, ROLES.ADMIN), async (req, res) => res.json(await reportService.dashboard()));

reportRouter.use(requireRole(ROLES.MANAGER));

reportRouter.get('/:type', async (req, res) => {
  const filters = {};
  for (const k of ['from', 'to']) {
    if (req.query[k]) {
      if (!isDate(req.query[k])) throw badRequest(`"${k}" must be a date (YYYY-MM-DD).`);
      filters[k] = req.query[k];
    }
  }
  if (req.query.vehicle_id) filters.vehicle_id = Number(req.query.vehicle_id);

  const report = await reportService.build(req.params.type, filters);
  const format = req.query.format || 'json';
  const filename = `${req.params.type}-report-${filters.from || 'all'}-${filters.to || 'today'}`;

  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
    return res.send(reportService.toCsv(report));
  }
  if (format === 'pdf') {
    const pdf = await reportService.toPdf(report);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.pdf"`);
    return res.send(pdf);
  }
  // Strip formatter functions before sending JSON.
  res.json({ ...report, columns: report.columns.map(({ fmt, ...c }) => ({ ...c, money: !!fmt })) });
});
