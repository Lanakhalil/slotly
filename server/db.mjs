import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';

export const WORKSPACE_TIME_ZONE = 'Europe/London';

export function workspaceDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: WORKSPACE_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const part = (type) => parts.find((item) => item.type === type).value;
  return [part('year'), part('month'), part('day')].join('-');
}

export function shiftDate(date, offset) {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const expected = Buffer.from(hash, 'hex');
  return timingSafeEqual(scryptSync(password, salt, 64), expected);
}

export function openDatabase(path, { demo = false, adminEmail, adminPassword } = {}) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','member'))
    );
    CREATE TABLE IF NOT EXISTS resources (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL,
      capacity INTEGER NOT NULL CHECK(capacity > 0), active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY, resource_id TEXT NOT NULL REFERENCES resources(id),
      user_id TEXT NOT NULL REFERENCES users(id), title TEXT NOT NULL, date TEXT NOT NULL,
      start_minute INTEGER NOT NULL, end_minute INTEGER NOT NULL, attendees INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('confirmed','tentative','cancelled')),
      CHECK(start_minute >= 540 AND end_minute <= 1020 AND start_minute < end_minute),
      CHECK(attendees > 0)
    );
    CREATE INDEX IF NOT EXISTS bookings_resource_date ON bookings(resource_id,date,status,start_minute,end_minute);
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
      expires_at INTEGER NOT NULL
    );
  `);
  if (!db.prepare('SELECT id FROM users LIMIT 1').get()) {
    if (demo) seedDemo(db);
    else {
      if (!adminEmail || !adminPassword || adminPassword.length < 12) {
        db.close();
        throw new Error(
          'Set SLOTLY_ADMIN_EMAIL and SLOTLY_ADMIN_PASSWORD (at least 12 characters) before starting a new database.',
        );
      }
      db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?)').run(
        randomUUID(),
        'Workspace administrator',
        adminEmail.trim().toLowerCase(),
        hashPassword(adminPassword),
        'admin',
      );
    }
  }
  return db;
}

function seedDemo(db) {
  const date = workspaceDate();
  db.exec('BEGIN IMMEDIATE');
  try {
    const insertUser = db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?)');
    insertUser.run(
      'demo-admin',
      'Alex Morgan',
      'admin@slotly.test',
      hashPassword('SlotlyDemoAdmin!'),
      'admin',
    );
    insertUser.run(
      'demo-member',
      'Sam Taylor',
      'member@slotly.test',
      hashPassword('SlotlyDemoMember!'),
      'member',
    );
    const insertResource = db.prepare('INSERT INTO resources VALUES (?, ?, ?, ?, 1)');
    insertResource.run('r1', 'The Loft', 'Workshop room · Whiteboard and display', 12);
    insertResource.run('r2', 'Fern', 'Meeting room · Video conferencing', 6);
    insertResource.run('r3', 'Studio B', 'Creative studio · Natural light', 4);
    const insertBooking = db.prepare('INSERT INTO bookings VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    insertBooking.run('b1', 'r1', 'demo-admin', 'Design workshop', date, 540, 660, 8, 'confirmed');
    insertBooking.run(
      'b2',
      'r1',
      'demo-member',
      'Planning session',
      date,
      810,
      930,
      4,
      'tentative',
    );
    insertBooking.run(
      'b3',
      'r2',
      'demo-member',
      'Client introduction',
      date,
      600,
      690,
      3,
      'confirmed',
    );
    insertBooking.run('b4', 'r2', 'demo-admin', 'Team review', date, 780, 870, 5, 'confirmed');
    insertBooking.run(
      'b5',
      'r3',
      'demo-admin',
      'Product photography',
      date,
      690,
      840,
      2,
      'confirmed',
    );
    insertBooking.run(
      'b6',
      'r2',
      'demo-member',
      'Strategy discussion',
      shiftDate(date, 1),
      570,
      690,
      4,
      'tentative',
    );
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
