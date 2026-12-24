// Express application — business logic layer entry point (Deliverable 2 §1.3).
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { authenticate } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import vehicleRoutes from './routes/vehicleRoutes.js';
import routeRoutes from './routes/routeRoutes.js';
import scheduleRoutes from './routes/scheduleRoutes.js';
import { driverRouter, shiftRouter } from './routes/driverRoutes.js';
import { maintenanceRouter, serviceRouter } from './routes/maintenanceRoutes.js';
import fuelRoutes from './routes/fuelRoutes.js';
import { dashboardRouter, reportRouter } from './routes/reportRoutes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/auth', authRoutes);

  // Everything below requires a logged-in user (NFR-01); each router checks roles (NFR-02).
  const api = express.Router();
  api.use(authenticate);
  api.use('/users', userRoutes);
  api.use('/vehicles', vehicleRoutes);
  api.use('/routes', routeRoutes);
  api.use('/schedules', scheduleRoutes);
  api.use('/drivers', driverRouter);
  api.use('/shifts', shiftRouter);
  api.use('/maintenance', maintenanceRouter);
  api.use('/services', serviceRouter);
  api.use('/fuel', fuelRoutes);
  api.use('/dashboard', dashboardRouter);
  api.use('/reports', reportRouter);
  app.use('/api', api);
  app.use('/api', notFoundHandler);

  // In production the Express server also serves the Vite build (Deliverable 2 §4).
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
