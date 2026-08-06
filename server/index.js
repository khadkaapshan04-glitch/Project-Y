import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import jwt from 'jsonwebtoken';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DELIVERY_FEE = 4.99;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined,
});

const app = express();
const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : true;

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));

// Rate limiting to prevent brute-force attacks
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 100, // Limit each IP to 100 requests per windowMs
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' }
});

// Apply rate limiter to all requests
app.use(limiter);

function genId(prefix) {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

// ═══════════════════════════════════════════════════════════
// JWT AUTHENTICATION & AUTHORIZATION MIDDLEWARE
// ═══════════════════════════════════════════════════════════

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key';

function generateToken(user) {
  return jwt.sign(
    { email: user.email, role: user.role, fullName: user.full_name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

function authMiddleware(req, res, next) {
  // Try to get token from Authorization header first, then from cookies
  let token = null;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7);
  } else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }

  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }

  req.user = decoded;
  next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: `This action requires one of these roles: ${allowedRoles.join(', ')}.` });
    }
    next();
  };
}

function requireFields(body, fields) {
  const missing = fields.filter((field) => body[field] === undefined || body[field] === null || body[field] === '');
  if (missing.length > 0) {
    const error = new Error(`Missing required fields: ${missing.join(', ')}`);
    error.status = 400;
    throw error;
  }
}

function mapProfile(row) {
  return {
    email: row.email,
    fullName: row.full_name,
    role: row.role,
  };
}

function mapMenuItem(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    category: row.category,
    image_url: row.image_url,
    is_available: row.is_available,
  };
}

function mapTable(row) {
  return {
    id: row.id,
    number: row.number,
    capacity: Number(row.capacity),
    type: row.type,
    position: {
      x: Number(row.position_x),
      y: Number(row.position_y),
    },
  };
}

function mapReservation(row) {
  const time = typeof row.time === 'string' ? row.time.slice(0, 5) : row.time;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    date: row.date,
    time,
    guests: Number(row.guests),
    status: row.status,
    tableId: row.table_id || undefined,
    tableNumber: row.table_number || undefined,
    created_at: new Date(row.created_at).toISOString(),
  };
}

function normalizeSnapshot(snapshot) {
  return {
    ...snapshot,
    price: Number(snapshot.price),
    is_available: Boolean(snapshot.is_available),
  };
}

function mapOrder(row, groupedItems) {
  return {
    id: row.id,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    items: groupedItems[row.id] || [],
    status: row.status,
    total: Number(row.total),
    type: row.type,
    tableNumber: row.table_number || undefined,
    deliveryAddress: row.delivery_address || undefined,
    deliveryPhone: row.delivery_phone || undefined,
    deliveryNotes: row.delivery_notes || undefined,
    estimatedDelivery: row.estimated_delivery ? new Date(row.estimated_delivery).toISOString() : undefined,
    created_at: new Date(row.created_at).toISOString(),
  };
}

async function getOrders({ email, id } = {}) {
  const clauses = [];
  const params = [];

  if (email) {
    params.push(email);
    clauses.push(`lower(customer_email) = lower($${params.length})`);
  }

  if (id) {
    params.push(id);
    clauses.push(`id = $${params.length}`);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const ordersResult = await pool.query(
    `SELECT
      id,
      customer_name,
      customer_email,
      status,
      total,
      type,
      table_number,
      delivery_address,
      delivery_phone,
      delivery_notes,
      estimated_delivery,
      created_at
    FROM orders
    ${where}
    ORDER BY created_at DESC`,
    params
  );

  if (ordersResult.rows.length === 0) return [];

  const orderIds = ordersResult.rows.map((order) => order.id);
  const itemsResult = await pool.query(
    `SELECT order_id, quantity, menu_item_snapshot
     FROM order_items
     WHERE order_id = ANY($1::text[])
     ORDER BY id ASC`,
    [orderIds]
  );

  const groupedItems = itemsResult.rows.reduce((acc, item) => {
    if (!acc[item.order_id]) acc[item.order_id] = [];
    acc[item.order_id].push({
      menuItem: normalizeSnapshot(item.menu_item_snapshot),
      quantity: Number(item.quantity),
    });
    return acc;
  }, {});

  return ordersResult.rows.map((row) => mapOrder(row, groupedItems));
}

async function getReservations({ email, id } = {}) {
  const clauses = [];
  const params = [];

  if (email) {
    params.push(email);
    clauses.push(`lower(email) = lower($${params.length})`);
  }

  if (id) {
    params.push(id);
    clauses.push(`id = $${params.length}`);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const result = await pool.query(
    `SELECT
      id,
      name,
      email,
      phone,
      date::text AS date,
      reservation_time::text AS time,
      guests,
      status,
      table_id,
      table_number,
      created_at
    FROM reservations
    ${where}
    ORDER BY created_at DESC`,
    params
  );

  return result.rows.map(mapReservation);
}

async function findTable(tableId) {
  if (!tableId) return null;
  const result = await pool.query(
    'SELECT id, number, capacity, type, position_x, position_y FROM restaurant_tables WHERE id = $1',
    [tableId]
  );
  return result.rows[0] ? mapTable(result.rows[0]) : null;
}

app.get('/api/health', asyncHandler(async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true });
}));

app.post('/api/auth/login', asyncHandler(async (req, res) => {
  requireFields(req.body, ['email']);
  const email = String(req.body.email).trim().toLowerCase();
  if (!email.includes('@')) {
    res.status(400).json({ error: 'A valid email address is required.' });
    return;
  }

  const existing = await pool.query(
    'SELECT email, full_name, role, is_verified FROM profiles WHERE lower(email) = lower($1)',
    [email]
  );

  if (!existing.rows[0]) {
    res.status(401).json({ error: 'Account not found. Please sign up first.' });
    return;
  }

  if (!existing.rows[0].is_verified) {
    // Re-generate and "send" a new code so they can verify
    const code = String(Math.floor(100000 + Math.random() * 900000));
    await pool.query('UPDATE profiles SET verification_code = $1 WHERE lower(email) = lower($2)', [code, email]);
    console.log(`\n📧 Verification code for ${email}: ${code}\n`);
    res.status(403).json({ error: 'Email not verified. A new verification code has been sent.', needsVerification: true });
    return;
  }

  const user = mapProfile(existing.rows[0]);
  const token = generateToken(existing.rows[0]);
  res.json({ ...user, token });
}));

app.post('/api/auth/signup', asyncHandler(async (req, res) => {
  requireFields(req.body, ['email', 'fullName']);
  const email = String(req.body.email).trim().toLowerCase();
  const fullName = String(req.body.fullName).trim();

  if (!email.includes('@')) {
    res.status(400).json({ error: 'A valid email address is required.' });
    return;
  }

  const existing = await pool.query('SELECT email, is_verified FROM profiles WHERE lower(email) = lower($1)', [email]);
  if (existing.rows[0]) {
    if (!existing.rows[0].is_verified) {
      // Re-send verification code for unverified accounts
      const code = String(Math.floor(100000 + Math.random() * 900000));
      await pool.query('UPDATE profiles SET verification_code = $1, full_name = $2 WHERE lower(email) = lower($3)', [code, fullName, email]);
      console.log(`\n📧 Verification code for ${email}: ${code}\n`);
      res.status(200).json({ message: 'Verification code re-sent. Please check your email.', needsVerification: true });
      return;
    }
    res.status(400).json({ error: 'Account already exists. Please sign in.' });
    return;
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  await pool.query(
    `INSERT INTO profiles (email, full_name, role, is_verified, verification_code)
     VALUES ($1, $2, 'customer', false, $3)`,
    [email, fullName, code]
  );

  console.log(`\n📧 Verification code for ${email}: ${code}\n`);
  res.status(201).json({ message: 'Account created. Please verify your email.', needsVerification: true });
}));

app.post('/api/auth/verify', asyncHandler(async (req, res) => {
  requireFields(req.body, ['email', 'code']);
  const email = String(req.body.email).trim().toLowerCase();
  const code = String(req.body.code).trim();

  const existing = await pool.query(
    'SELECT email, full_name, role, verification_code, is_verified FROM profiles WHERE lower(email) = lower($1)',
    [email]
  );

  if (!existing.rows[0]) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }

  if (existing.rows[0].is_verified) {
    res.status(400).json({ error: 'Email is already verified. Please sign in.' });
    return;
  }

  if (existing.rows[0].verification_code !== code) {
    res.status(400).json({ error: 'Invalid verification code. Please try again.' });
    return;
  }

  await pool.query(
    'UPDATE profiles SET is_verified = true, verification_code = NULL WHERE lower(email) = lower($1)',
    [email]
  );

  const verified = await pool.query('SELECT email, full_name, role FROM profiles WHERE lower(email) = lower($1)', [email]);
  const user = mapProfile(verified.rows[0]);
  const token = generateToken(verified.rows[0]);
  res.json({ ...user, token });
}));

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

app.get('/api/menu', asyncHandler(async (_req, res) => {
  const result = await pool.query(
    `SELECT id, name, description, price, category, image_url, is_available
     FROM menu_items
     ORDER BY category, name`
  );
  res.json(result.rows.map(mapMenuItem));
}));

app.post('/api/menu', authMiddleware, requireRole('admin'), asyncHandler(async (req, res) => {
  const item = await saveMenuItem(req.body);
  res.status(201).json(item);
}));

app.put('/api/menu/:id', authMiddleware, requireRole('admin'), asyncHandler(async (req, res) => {
  const item = await saveMenuItem({ ...req.body, id: req.params.id });
  res.json(item);
}));

app.delete('/api/menu/:id', authMiddleware, requireRole('admin'), asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM menu_items WHERE id = $1', [req.params.id]);
  res.status(204).end();
}));

async function saveMenuItem(body) {
  requireFields(body, ['name', 'price', 'category', 'image_url']);
  const id = body.id || genId('m');
  const price = Number(body.price);
  if (!Number.isFinite(price) || price < 0) {
    const error = new Error('Menu item price must be a positive number.');
    error.status = 400;
    throw error;
  }

  const result = await pool.query(
    `INSERT INTO menu_items (id, name, description, price, category, image_url, is_available, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, now())
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       description = EXCLUDED.description,
       price = EXCLUDED.price,
       category = EXCLUDED.category,
       image_url = EXCLUDED.image_url,
       is_available = EXCLUDED.is_available,
       updated_at = now()
     RETURNING id, name, description, price, category, image_url, is_available`,
    [
      id,
      String(body.name).trim(),
      body.description ? String(body.description) : '',
      price,
      body.category,
      String(body.image_url).trim(),
      body.is_available !== false,
    ]
  );

  return mapMenuItem(result.rows[0]);
}

app.get('/api/orders', authMiddleware, asyncHandler(async (req, res) => {
  // Users can only see their own orders; admins/staff can filter by email
  const email = req.user.role === 'admin' || req.user.role === 'staff' 
    ? req.query.email 
    : req.user.email;
  res.json(await getOrders({ email }));
}));

app.post('/api/orders', authMiddleware, asyncHandler(async (req, res) => {
  requireFields(req.body, ['customerName', 'customerEmail', 'items', 'type']);
  if (!Array.isArray(req.body.items) || req.body.items.length === 0) {
    res.status(400).json({ error: 'At least one order item is required.' });
    return;
  }

  const customerEmail = String(req.body.customerEmail).trim().toLowerCase();
  const orderId = genId('ord');
  const now = new Date();
  const estimatedDelivery = req.body.type === 'delivery'
    ? new Date(now.getTime() + (30 + Math.floor(Math.random() * 15)) * 60000)
    : null;

  const normalizedItems = req.body.items.map((item) => {
    if (!item.menuItem || !item.menuItem.id) {
      const error = new Error('Every order item must include a menuItem.');
      error.status = 400;
      throw error;
    }

    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      const error = new Error('Order item quantities must be positive integers.');
      error.status = 400;
      throw error;
    }

    return {
      menuItem: normalizeSnapshot(item.menuItem),
      quantity,
    };
  });

  const subtotal = normalizedItems.reduce((sum, item) => sum + (item.menuItem.price * item.quantity), 0);
  const total = req.body.type === 'delivery' && subtotal < 30 ? subtotal + DELIVERY_FEE : subtotal;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO profiles (email, full_name, role)
       VALUES ($1, $2, 'customer')
       ON CONFLICT (email) DO NOTHING`,
      [customerEmail, req.body.customerName]
    );

    await client.query(
      `INSERT INTO orders (
        id,
        customer_name,
        customer_email,
        status,
        total,
        type,
        table_number,
        delivery_address,
        delivery_phone,
        delivery_notes,
        estimated_delivery,
        created_at
      )
      VALUES ($1, $2, $3, 'pending', $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        orderId,
        req.body.customerName,
        customerEmail,
        total.toFixed(2),
        req.body.type,
        req.body.tableNumber || null,
        req.body.deliveryAddress || null,
        req.body.deliveryPhone || null,
        req.body.deliveryNotes || null,
        estimatedDelivery,
        now,
      ]
    );

    for (const item of normalizedItems) {
      await client.query(
        `INSERT INTO order_items (order_id, menu_item_id, quantity, menu_item_snapshot)
         VALUES ($1, $2, $3, $4::jsonb)`,
        [orderId, item.menuItem.id, item.quantity, JSON.stringify(item.menuItem)]
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  const [createdOrder] = await getOrders({ id: orderId });
  res.status(201).json(createdOrder);
}));

app.patch('/api/orders/:id/status', authMiddleware, requireRole('admin', 'staff'), asyncHandler(async (req, res) => {
  requireFields(req.body, ['status']);
  await pool.query('UPDATE orders SET status = $1 WHERE id = $2', [req.body.status, req.params.id]);
  const [order] = await getOrders({ id: req.params.id });
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  res.json(order);
}));

app.get('/api/reservations', authMiddleware, asyncHandler(async (req, res) => {
  // Users can only see their own reservations; admins can filter by email
  const email = (req.user.role === 'admin' || req.user.role === 'staff')
    ? req.query.email
    : req.user.email;
  res.json(await getReservations({ email }));
}));

app.post('/api/reservations', authMiddleware, asyncHandler(async (req, res) => {
  requireFields(req.body, ['name', 'email', 'phone', 'date', 'time', 'guests']);
  
  const name = String(req.body.name).trim();
  const phone = String(req.body.phone).trim();
  const guests = Number(req.body.guests);

  if (name.length < 2 || /^\d+$/.test(name)) {
    return res.status(400).json({ error: 'Name must be a valid text string (cannot be purely numbers).' });
  }

  const phoneDigits = phone.replace(/\D/g, '');
  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    return res.status(400).json({ error: 'Phone number must contain between 7 and 15 digits.' });
  }

  if (!Number.isInteger(guests) || guests <= 0) {
    return res.status(400).json({ error: 'Guest count must be a positive integer.' });
  }

  const id = genId('res');
  const table = await findTable(req.body.tableId);

  await pool.query(
    `INSERT INTO reservations (
      id,
      name,
      email,
      phone,
      date,
      reservation_time,
      guests,
      status,
      table_id,
      table_number
    )
    VALUES ($1, $2, $3, $4, $5::date, $6::time, $7, 'pending', $8, $9)`,
    [
      id,
      name,
      String(req.body.email).trim().toLowerCase(),
      phone,
      req.body.date,
      req.body.time,
      guests,
      table?.id || null,
      table?.number || req.body.tableNumber || null,
    ]
  );

  const [reservation] = await getReservations({ id });
  res.status(201).json(reservation);
}));

app.patch('/api/reservations/:id', authMiddleware, requireRole('admin'), asyncHandler(async (req, res) => {
  const updates = req.body || {};
  const fields = [];
  const params = [];

  if (updates.status) {
    params.push(updates.status);
    fields.push(`status = $${params.length}`);
  }

  if (updates.tableId) {
    const table = await findTable(updates.tableId);
    params.push(table?.id || updates.tableId);
    fields.push(`table_id = $${params.length}`);

    // If the table exists, prefer the DB-derived number.
    // Otherwise, allow explicit client-provided tableNumber.
    const nextTableNumber = table?.number ?? (updates.tableNumber ?? null);
    params.push(nextTableNumber);
    fields.push(`table_number = $${params.length}`);
  }

  if (fields.length === 0) {
    res.status(400).json({ error: 'No reservation updates were provided.' });
    return;
  }

  params.push(req.params.id);
  await pool.query(`UPDATE reservations SET ${fields.join(', ')} WHERE id = $${params.length}`, params);
  const [reservation] = await getReservations({ id: req.params.id });
  if (!reservation) {
    res.status(404).json({ error: 'Reservation not found.' });
    return;
  }
  res.json(reservation);
}));

app.patch('/api/reservations/:id/status', authMiddleware, requireRole('admin'), asyncHandler(async (req, res) => {
  requireFields(req.body, ['status']);
  const table = req.body.tableId ? await findTable(req.body.tableId) : null;
  await pool.query(
    `UPDATE reservations
     SET status = $1,
         table_id = COALESCE($2, table_id),
         table_number = COALESCE($3, table_number)
     WHERE id = $4`,
    [req.body.status, table?.id || null, table?.number || null, req.params.id]
  );
  const [reservation] = await getReservations({ id: req.params.id });
  if (!reservation) {
    res.status(404).json({ error: 'Reservation not found.' });
    return;
  }
  res.json(reservation);
}));

app.get('/api/tables/available', asyncHandler(async (req, res) => {
  const guests = Number(req.query.guests || 1);
  const date = req.query.date;
  const time = req.query.time;

  const result = await pool.query(
    `SELECT t.id, t.number, t.capacity, t.type, t.position_x, t.position_y
     FROM restaurant_tables t
     WHERE t.capacity >= $1
       AND (
         $2::date IS NULL
         OR NOT EXISTS (
           SELECT 1
           FROM reservations r
           WHERE r.table_id = t.id
             AND r.status <> 'cancelled'
             AND r.date = $2::date
             AND (
               $3::time IS NULL 
               OR abs(extract(epoch from (r.reservation_time - $3::time))) < 7200
             )
         )
       )
     ORDER BY t.capacity, t.number`,
    [guests, date || null, time || null]
  );
  res.json(result.rows.map(mapTable));
}));

app.get('/api/tables', asyncHandler(async (_req, res) => {
  const result = await pool.query(
    `SELECT id, number, capacity, type, position_x, position_y
     FROM restaurant_tables
     ORDER BY capacity, number`
  );
  res.json(result.rows.map(mapTable));
}));

app.post('/api/tables', authMiddleware, requireRole('admin'), asyncHandler(async (req, res) => {
  const table = await saveTable(req.body);
  res.status(201).json(table);
}));

app.put('/api/tables/:id', authMiddleware, requireRole('admin'), asyncHandler(async (req, res) => {
  const table = await saveTable({ ...req.body, id: req.params.id });
  res.json(table);
}));

app.delete('/api/tables/:id', authMiddleware, requireRole('admin'), asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM restaurant_tables WHERE id = $1', [req.params.id]);
  res.status(204).end();
}));

async function saveTable(body) {
  requireFields(body, ['number', 'capacity', 'type', 'position']);
  const id = body.id || genId('t');
  const position = body.position || {};

  const result = await pool.query(
    `INSERT INTO restaurant_tables (id, number, capacity, type, position_x, position_y, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, now())
     ON CONFLICT (id) DO UPDATE SET
       number = EXCLUDED.number,
       capacity = EXCLUDED.capacity,
       type = EXCLUDED.type,
       position_x = EXCLUDED.position_x,
       position_y = EXCLUDED.position_y,
       updated_at = now()
     RETURNING id, number, capacity, type, position_x, position_y`,
    [
      id,
      String(body.number).trim(),
      Number(body.capacity),
      body.type,
      Number(position.x),
      Number(position.y),
    ]
  );

  return mapTable(result.rows[0]);
}

const clientDist = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/.*/, (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status || 500).json({
    error: error.status ? error.message : 'Unexpected server error.',
  });
});

const port = Number(process.env.PORT || 3001);
app.listen(port, () => {
  console.log(`Flavoré API listening on http://localhost:${port}`);
});
