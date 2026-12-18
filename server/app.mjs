import express from 'express';
import helmet from 'helmet';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import {
  openDatabase,
  hashPassword,
  verifyPassword,
  workspaceDate,
  WORKSPACE_TIME_ZONE,
} from './db.mjs';
import { ApiError, validDate, validateBooking, validateResource } from './validation.mjs';

const SESSION_COOKIE = 'slotly_session';
const SESSION_DURATION = 8 * 60 * 60 * 1000;
const tokenHash = (token) => createHash('sha256').update(token).digest('hex');
const userView = (user) => ({ id: user.id, name: user.name, email: user.email, role: user.role });
const resourceView = (resource) => ({ ...resource, active: Boolean(resource.active) });
const bookingColumns =
  'b.id, b.resource_id AS resourceId, b.user_id AS userId, u.name AS ownerName, b.title, b.date, b.start_minute AS startMinute, b.end_minute AS endMinute, b.attendees, b.status';

export function createApp({
  dbPath = ':memory:',
  demo = false,
  adminEmail,
  adminPassword,
  secureCookies = false,
  staticDir,
} = {}) {
  const db = openDatabase(dbPath, { demo, adminEmail, adminPassword });
  const app = express();
  const events = new Set();
  const loginAttempts = new Map();
  const dummyPasswordHash = hashPassword(randomBytes(32).toString('hex'));
  const sessionOptions = { httpOnly: true, sameSite: 'strict', secure: secureCookies, path: '/' };

  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          styleSrc: ["'self'", "'unsafe-inline'"],
          upgradeInsecureRequests: secureCookies ? [] : null,
        },
      },
      strictTransportSecurity: secureCookies ? undefined : false,
    }),
  );
  app.use(express.json({ limit: '32kb' }));
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    if (['POST', 'PATCH', 'DELETE'].includes(req.method)) {
      const site = req.get('sec-fetch-site');
      if (site === 'cross-site')
        return next(new ApiError(403, 'Cross-site requests are not allowed.'));
      if (req.method !== 'DELETE' && !req.is('application/json'))
        return next(new ApiError(415, 'Use application/json.'));
    }
    next();
  });

  function sessionToken(req) {
    return req.headers.cookie
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(SESSION_COOKIE + '='))
      ?.slice(SESSION_COOKIE.length + 1);
  }

  function currentUser(req, res, next) {
    const token = sessionToken(req);
    if (!token) return next(new ApiError(401, 'Sign in to continue.'));
    const user = db
      .prepare(
        'SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?',
      )
      .get(tokenHash(token), Date.now());
    if (!user) return next(new ApiError(401, 'Your session has expired. Sign in again.'));
    req.user = user;
    next();
  }

  function requireAdmin(req, res, next) {
    if (req.user.role !== 'admin')
      return next(new ApiError(403, 'Administrator access is required.'));
    next();
  }

  function notify() {
    for (const response of events) response.write('event: change\ndata: {}\n\n');
  }

  function getBooking(id) {
    return db
      .prepare(
        `SELECT ${bookingColumns} FROM bookings b JOIN users u ON u.id=b.user_id WHERE b.id=?`,
      )
      .get(id);
  }

  function checkOwner(booking, user) {
    if (user.role !== 'admin' && booking.userId !== user.id)
      throw new ApiError(403, 'You can only manage your own bookings.');
  }

  function transaction(action) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = action();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function checkAvailability(input, excludedId = '') {
    const resource = db.prepare('SELECT * FROM resources WHERE id=?').get(input.resourceId);
    if (!resource?.active) throw new ApiError(400, 'Choose an active space.');
    if (input.attendees > resource.capacity)
      throw new ApiError(400, 'Attendees exceed the capacity of this space.');
    const overlap = db
      .prepare(
        `SELECT title FROM bookings WHERE resource_id=? AND date=? AND id<>?
      AND status<>'cancelled' AND start_minute<? AND end_minute>? LIMIT 1`,
      )
      .get(input.resourceId, input.date, excludedId, input.endMinute, input.startMinute);
    if (overlap) throw new ApiError(409, 'This space is already booked for part of that time.');
  }

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/api/public-config', (_req, res) => res.json({ demo }));
  app.post('/api/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || email.length > 254 || !password || password.length > 256)
      throw new ApiError(400, 'Enter your email and password.');
    const now = Date.now();
    // Bound the in-memory limiter and expire inactive keys.
    for (const [key, record] of loginAttempts) if (record.until <= now) loginAttempts.delete(key);
    const key = req.ip;
    const attempt = loginAttempts.get(key) ?? { count: 0, until: now + 15 * 60_000 };
    if (attempt.count >= 10 || (!loginAttempts.has(key) && loginAttempts.size >= 10000))
      throw new ApiError(429, 'Too many sign-in attempts. Try again later.');
    const user = db.prepare('SELECT * FROM users WHERE email=?').get(email);
    const validPassword = verifyPassword(password, user?.password_hash ?? dummyPasswordHash);
    if (!user || !validPassword) {
      loginAttempts.set(key, { ...attempt, count: attempt.count + 1 });
      throw new ApiError(401, 'Invalid email or password.');
    }
    loginAttempts.delete(key);
    const token = randomBytes(32).toString('hex');
    db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(now);
    const old = sessionToken(req);
    if (old) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(tokenHash(old));
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(
      tokenHash(token),
      user.id,
      now + SESSION_DURATION,
    );
    res.cookie(SESSION_COOKIE, token, { ...sessionOptions, maxAge: SESSION_DURATION });
    res.json(userView(user));
  });
  app.get('/api/session', currentUser, (req, res) => res.json(userView(req.user)));
  app.post('/api/logout', (req, res) => {
    const token = sessionToken(req);
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(tokenHash(token));
    res.clearCookie(SESSION_COOKIE, sessionOptions).status(204).end();
  });

  app.get('/api/users', currentUser, requireAdmin, (_req, res) => {
    res.json(db.prepare('SELECT id,name,email,role FROM users ORDER BY name').all());
  });
  app.post('/api/users', currentUser, requireAdmin, (req, res) => {
    const { name, email, password, role } = req.body ?? {};
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.trim().length > 80 ||
      typeof email !== 'string' ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' ||
      password.length < 12 ||
      password.length > 256 ||
      !['admin', 'member'].includes(role)
    )
      throw new ApiError(
        400,
        'Enter a valid name, email, role, and password of at least 12 characters.',
      );
    const normalizedEmail = email.trim().toLowerCase();
    const user = transaction(() => {
      if (db.prepare('SELECT id FROM users WHERE email=?').get(normalizedEmail))
        throw new ApiError(409, 'A user with this email already exists.');
      const id = randomUUID();
      db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?)').run(
        id,
        name.trim(),
        normalizedEmail,
        hashPassword(password),
        role,
      );
      return { id, name: name.trim(), email: normalizedEmail, role };
    });
    res.status(201).json(user);
  });

  app.get('/api/workspace', currentUser, (_req, res) =>
    res.json({
      name: 'Studio North',
      timeZone: WORKSPACE_TIME_ZONE,
      today: workspaceDate(),
      openingMinute: 540,
      closingMinute: 1020,
    }),
  );

  app.get('/api/resources', currentUser, (_req, res) => {
    res.json(
      db.prepare('SELECT * FROM resources ORDER BY active DESC, name').all().map(resourceView),
    );
  });
  app.post('/api/resources', currentUser, requireAdmin, (req, res) => {
    const input = validateResource(req.body);
    const id = randomUUID();
    db.prepare('INSERT INTO resources VALUES (?, ?, ?, ?, ?)').run(
      id,
      input.name,
      input.description,
      input.capacity,
      Number(input.active),
    );
    notify();
    res.status(201).json(resourceView(db.prepare('SELECT * FROM resources WHERE id=?').get(id)));
  });
  app.patch('/api/resources/:id', currentUser, requireAdmin, (req, res) => {
    const input = validateResource(req.body);
    const resource = transaction(() => {
      if (!db.prepare('SELECT id FROM resources WHERE id=?').get(req.params.id))
        throw new ApiError(404, 'Space not found.');
      const futureBooking = db.prepare(
        `SELECT id FROM bookings WHERE resource_id=? AND status<>'cancelled' AND date>=? AND (?=0 OR attendees>?) LIMIT 1`,
      );
      if (futureBooking.get(req.params.id, workspaceDate(), Number(input.active), input.capacity))
        throw new ApiError(409, 'An upcoming booking would be affected by this change.');
      db.prepare('UPDATE resources SET name=?, description=?, capacity=?, active=? WHERE id=?').run(
        input.name,
        input.description,
        input.capacity,
        Number(input.active),
        req.params.id,
      );
      return resourceView(db.prepare('SELECT * FROM resources WHERE id=?').get(req.params.id));
    });
    notify();
    res.json(resource);
  });

  app.get('/api/bookings', currentUser, (req, res) => {
    const { from, to } = req.query;
    if (
      !validDate(from) ||
      !validDate(to) ||
      from > to ||
      Date.parse(to) - Date.parse(from) > 62 * 86400000
    )
      throw new ApiError(400, 'Select a valid range of up to 63 days.');
    const rows = db
      .prepare(
        `SELECT ${bookingColumns} FROM bookings b JOIN users u ON u.id=b.user_id WHERE b.date BETWEEN ? AND ? ORDER BY b.date,b.start_minute,b.title`,
      )
      .all(from, to);
    res.json(rows);
  });

  app.post('/api/bookings', currentUser, (req, res) => {
    const input = validateBooking(req.body);
    const booking = transaction(() => {
      checkAvailability(input);
      const id = randomUUID();
      db.prepare('INSERT INTO bookings VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        id,
        input.resourceId,
        req.user.id,
        input.title,
        input.date,
        input.startMinute,
        input.endMinute,
        input.attendees,
        input.status,
      );
      return getBooking(id);
    });
    notify();
    res.status(201).json(booking);
  });

  app.patch('/api/bookings/:id', currentUser, (req, res) => {
    const input = validateBooking(req.body);
    const booking = transaction(() => {
      const existing = getBooking(req.params.id);
      if (!existing) throw new ApiError(404, 'Booking not found.');
      checkOwner(existing, req.user);
      if (existing.status === 'cancelled')
        throw new ApiError(409, 'Cancelled bookings cannot be edited.');
      checkAvailability(input, existing.id);
      db.prepare(
        'UPDATE bookings SET resource_id=?, title=?, date=?, start_minute=?, end_minute=?, attendees=?, status=? WHERE id=?',
      ).run(
        input.resourceId,
        input.title,
        input.date,
        input.startMinute,
        input.endMinute,
        input.attendees,
        input.status,
        existing.id,
      );
      return getBooking(existing.id);
    });
    notify();
    res.json(booking);
  });

  app.delete('/api/bookings/:id', currentUser, (req, res) => {
    transaction(() => {
      const existing = getBooking(req.params.id);
      if (!existing) throw new ApiError(404, 'Booking not found.');
      checkOwner(existing, req.user);
      db.prepare("UPDATE bookings SET status='cancelled' WHERE id=?").run(existing.id);
    });
    notify();
    res.status(204).end();
  });

  app.get('/api/events', currentUser, (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    res.write(': connected\n\n');
    events.add(res);
    const heartbeat = setInterval(() => {
      const token = sessionToken(req);
      if (
        !db
          .prepare('SELECT 1 FROM sessions WHERE token_hash=? AND expires_at>?')
          .get(tokenHash(token), Date.now())
      ) {
        res.end();
      } else res.write(': heartbeat\n\n');
    }, 15000);
    req.on('close', () => {
      clearInterval(heartbeat);
      events.delete(res);
    });
  });

  app.use('/api', (_req, _res, next) => next(new ApiError(404, 'Endpoint not found.')));
  if (staticDir && existsSync(staticDir)) {
    app.use(express.static(staticDir, { index: false }));
    app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: staticDir }));
  }
  app.use((error, _req, res, _next) => {
    const status =
      error instanceof ApiError
        ? error.status
        : error.status === 400
          ? 400
          : error.status === 413
            ? 413
            : 500;
    if (status === 500) console.error(error);
    res
      .status(status)
      .json({
        message:
          status === 500
            ? 'Something went wrong. Try again.'
            : error instanceof ApiError
              ? error.message
              : 'Invalid request.',
      });
  });
  return {
    app,
    close() {
      for (const response of events) response.end();
      db.close();
    },
  };
}
