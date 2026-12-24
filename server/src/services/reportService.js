// Report Service — FR-23 to FR-26. Figures are calculated by queries, never stored (Deliverable 2 §5.1).
import PDFDocument from 'pdfkit';
import * as vehicleRepo from '../repositories/vehicleRepository.js';
import * as scheduleRepo from '../repositories/scheduleRepository.js';
import * as maintRepo from '../repositories/maintenanceRepository.js';
import * as fuelRepo from '../repositories/fuelRepository.js';
import { badRequest } from '../middleware/errors.js';
import { VEHICLE_STATUSES } from '../config.js';
import { today, addDays, startOfMonth } from '../utils/dates.js';

const money = (n) => Number(n || 0).toFixed(2);

/** FR-24 — dashboard figures. */
export async function dashboard() {
  const t = today();
  const monthStart = startOfMonth(t);
  const [statusRows, todays, upcoming, fuelMonth, fuelDaily, scheduleCounts] = await Promise.all([
    vehicleRepo.countByStatus(),
    scheduleRepo.list({ from: t, to: t }),
    maintRepo.upcomingServices(14),
    fuelRepo.totalForPeriod(monthStart, t),
    fuelRepo.dailyTotals(addDays(t, -13), t),
    scheduleRepo.countForDate(t),
  ]);
  const byStatus = Object.fromEntries(VEHICLE_STATUSES.map((s) => [s, 0]));
  for (const r of statusRows) byStatus[r.status] = r.count;
  return {
    date: t,
    vehicles_by_status: byStatus,
    total_vehicles: Object.values(byStatus).reduce((a, b) => a + b, 0),
    todays_schedules: todays,
    schedule_counts: scheduleCounts,
    upcoming_services: upcoming,
    overdue_count: upcoming.filter((s) => s.overdue).length,
    fuel_this_month: fuelMonth,
    fuel_last_14_days: fuelDaily,
  };
}

function checkPeriod({ from, to }) {
  if (from && to && from > to) throw badRequest('"From" date must be before "To" date.');
}

/**
 * Build a report as { title, period, columns: [{key,label,align}], rows, totals }.
 * type: fuel | fuel-detail | maintenance | schedules
 */
export async function build(type, filters) {
  checkPeriod(filters);
  const period = `${filters.from || 'beginning'} to ${filters.to || 'today'}`;
  switch (type) {
    case 'fuel': {
      const rows = await fuelRepo.summaryByVehicle(filters);
      return {
        title: 'Fuel Expense Report by Vehicle',
        period,
        columns: [
          { key: 'plate_number', label: 'Vehicle' },
          { key: 'vehicle_type', label: 'Type' },
          { key: 'purchases', label: 'Purchases', align: 'right' },
          { key: 'total_litres', label: 'Litres', align: 'right', fmt: money },
          { key: 'total_cost', label: 'Total cost', align: 'right', fmt: money },
        ],
        rows,
        totals: {
          plate_number: 'TOTAL',
          purchases: rows.reduce((a, r) => a + r.purchases, 0),
          total_litres: rows.reduce((a, r) => a + r.total_litres, 0),
          total_cost: rows.reduce((a, r) => a + r.total_cost, 0),
        },
      };
    }
    case 'fuel-detail': {
      const rows = await fuelRepo.list(filters);
      return {
        title: 'Fuel Purchases (detail)',
        period,
        columns: [
          { key: 'fuel_date', label: 'Date' },
          { key: 'plate_number', label: 'Vehicle' },
          { key: 'driver_name', label: 'Driver' },
          { key: 'litres', label: 'Litres', align: 'right', fmt: money },
          { key: 'total_cost', label: 'Cost', align: 'right', fmt: money },
        ],
        rows,
        totals: {
          fuel_date: 'TOTAL',
          litres: rows.reduce((a, r) => a + r.litres, 0),
          total_cost: rows.reduce((a, r) => a + r.total_cost, 0),
        },
      };
    }
    case 'maintenance': {
      const rows = await maintRepo.listRecords(filters);
      return {
        title: 'Maintenance Report',
        period,
        columns: [
          { key: 'maintenance_date', label: 'Date' },
          { key: 'plate_number', label: 'Vehicle' },
          { key: 'maintenance_type', label: 'Type' },
          { key: 'cost', label: 'Cost', align: 'right', fmt: money },
          { key: 'notes', label: 'Notes' },
        ],
        rows,
        totals: { maintenance_date: 'TOTAL', cost: rows.reduce((a, r) => a + r.cost, 0) },
      };
    }
    case 'schedules': {
      const rows = (await scheduleRepo.list(filters)).map((s) => ({
        ...s,
        time: `${s.start_time}–${s.end_time}`,
        vehicle: s.plate_number || 'Unassigned',
        driver_names: s.drivers.map((d) => d.full_name).join(', ') || 'Unassigned',
      }));
      return {
        title: 'Schedule Report',
        period,
        columns: [
          { key: 'schedule_date', label: 'Date' },
          { key: 'time', label: 'Time' },
          { key: 'route_name', label: 'Route' },
          { key: 'vehicle', label: 'Vehicle' },
          { key: 'driver_names', label: 'Driver(s)' },
        ],
        rows,
        totals: {
          schedule_date: `${rows.length} schedules`,
          vehicle: `${rows.filter((r) => r.plate_number).length} with vehicle`,
          driver_names: `${rows.filter((r) => r.drivers.length).length} with driver`,
        },
      };
    }
    default:
      throw badRequest('Unknown report type. Use fuel, fuel-detail, maintenance or schedules.');
  }
}

const cell = (col, row) => {
  const v = row[col.key];
  if (v === undefined || v === null) return '';
  return col.fmt ? col.fmt(v) : String(v);
};

/** FR-26 — CSV export. */
export function toCsv(report) {
  const esc = (s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = [
    esc(report.title),
    esc(`Period: ${report.period}`),
    '',
    report.columns.map((c) => esc(c.label)).join(','),
    ...report.rows.map((r) => report.columns.map((c) => esc(cell(c, r))).join(',')),
  ];
  if (report.totals) lines.push(report.columns.map((c) => esc(cell(c, report.totals))).join(','));
  return '\uFEFF' + lines.join('\r\n');
}

/** FR-26 — PDF export (returns a Buffer). */
export function toPdf(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 40 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(9).fillColor('#666').text('Public Transport Fleet Maintenance & Scheduling Management System');
    doc.moveDown(0.3).fontSize(18).fillColor('#1f3864').text(report.title);
    doc.fontSize(10).fillColor('#333').text(`Period: ${report.period}    Generated: ${new Date().toLocaleString()}`);
    doc.moveDown(1);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;
    const colW = width / report.columns.length;
    const rowH = 18;
    let y = doc.y;

    const drawRow = (row, { header = false, bold = false, shade = false } = {}) => {
      if (y + rowH > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
        y = doc.page.margins.top;
        drawRow(null, { header: true });
      }
      if (header) doc.rect(left, y, width, rowH).fill('#1f3864');
      else if (shade) doc.rect(left, y, width, rowH).fill('#f0f3f8');
      doc.font(header || bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).fillColor(header ? '#fff' : '#222');
      report.columns.forEach((c, i) => {
        const text = header ? c.label : cell(c, row);
        doc.text(text, left + i * colW + 4, y + 5, { width: colW - 8, align: c.align || 'left', lineBreak: false, ellipsis: true });
      });
      y += rowH;
    };

    drawRow(null, { header: true });
    report.rows.forEach((r, i) => drawRow(r, { shade: i % 2 === 1 }));
    if (!report.rows.length) {
      doc.font('Helvetica-Oblique').fillColor('#666').text('No records for this period.', left + 4, y + 5);
      y += rowH;
    }
    if (report.totals) {
      doc.moveTo(left, y).lineTo(left + width, y).strokeColor('#1f3864').stroke();
      drawRow(report.totals, { bold: true });
    }
    doc.end();
  });
}
