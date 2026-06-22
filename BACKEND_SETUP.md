# Backend Setup & Running Guide

## Prerequisites
- Node.js 16+ 
- PostgreSQL 12+
- npm or pnpm

## Installation

### 1. Install Dependencies
```bash
npm install
# or
pnpm install
```

### 2. Database Setup

#### Create PostgreSQL Database
```bash
# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE flavore;

# Exit psql
\q
```

#### Seed Database with Schema
```bash
npm run db:setup
```

This will:
- Create all required tables (profiles, menu_items, restaurant_tables, orders, order_items, reservations)
- Create necessary indexes for performance
- Insert test data (sample menu items, tables, and user accounts)

### 3. Environment Configuration

The `.env` file is already configured for development. For production:

```bash
# Generate secure JWT secret
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Update .env with strong values
JWT_SECRET=<generated_secret>
DATABASE_URL=postgres://<user>:<password>@<host>:<port>/flavore
PGSSL=true
CLIENT_ORIGIN=https://yourdomain.com
```

---

## Running the Application

### Development Mode

#### Terminal 1: Start Backend API
```bash
npm run dev:api
```
Server will start on `http://localhost:3001`

#### Terminal 2: Start Frontend Dev Server
```bash
npm run dev
```
Frontend will start on `http://localhost:5173`

### Production Mode

#### Build Frontend
```bash
npm run build
```
Creates optimized build in `dist/` folder

#### Start Backend (with built frontend)
```bash
npm start
```
Server will serve both API and static frontend on port 3001

---

## Verification Checklist

### ✅ Database Connection
```bash
# Check health endpoint
curl http://localhost:3001/api/health
# Response: {"ok":true}
```

### ✅ Authentication Working
```bash
# Login (creates JWT token)
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"customer@flavore.com"}'

# Response includes token
```

### ✅ Protected Endpoints
```bash
# Without token - should fail
curl http://localhost:3001/api/menu (POST)
# 401 Unauthorized

# With token - should succeed if admin
curl -X POST http://localhost:3001/api/menu \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{...}'
```

### ✅ Frontend Integration
1. Open `http://localhost:5173` in browser
2. Use demo login buttons or enter email
3. Verify token is stored in browser localStorage under `flavore_auth_token`

---

## Test Accounts

The database is seeded with three test accounts:

| Email | Role | Use Case |
|-------|------|----------|
| `customer@flavore.com` | customer | Browse menu, place orders, book tables |
| `staff@flavore.com` | staff | View orders, update statuses |
| `admin@flavore.com` | admin | Full admin access |

All accounts are created with automatic signup (no password required in dev mode).

---

## Database Schema

### Tables Created

#### profiles
- Email-based authentication
- Roles: customer, staff, admin
- Auto-created on signup

#### menu_items  
- Restaurant menu with categories
- Starters, Mains, Desserts, Beverages

#### restaurant_tables
- Physical restaurant layout
- Types: booth, standard, outdoor
- Position coordinates for visual layout

#### orders
- Customer orders
- Statuses: pending, preparing, ready, out-for-delivery, delivered, cancelled
- Supports dine-in, takeaway, delivery

#### order_items
- Line items within orders
- Includes menu item snapshot for historical data

#### reservations
- Table reservations
- Statuses: pending, confirmed, cancelled
- Date and time based booking

---

## API Endpoints Reference

### Authentication
- `POST /api/auth/login` - Login with email

### Menu (Public Read, Admin Write)
- `GET /api/menu` - Get all menu items
- `POST /api/menu` - Create menu item (admin)
- `PUT /api/menu/:id` - Update menu item (admin)
- `DELETE /api/menu/:id` - Delete menu item (admin)

### Orders (Auth Required)
- `GET /api/orders` - Get user's orders
- `POST /api/orders` - Create order
- `PATCH /api/orders/:id/status` - Update status (staff/admin)

### Reservations (Auth Required)
- `GET /api/reservations` - Get user's reservations
- `POST /api/reservations` - Create reservation
- `PATCH /api/reservations/:id` - Update reservation (admin)
- `PATCH /api/reservations/:id/status` - Change status (admin)

### Tables
- `GET /api/tables` - Get all tables
- `GET /api/tables/available` - Get available tables for date/time
- `POST /api/tables` - Create table (admin)
- `PUT /api/tables/:id` - Update table (admin)
- `DELETE /api/tables/:id` - Delete table (admin)

### Health
- `GET /api/health` - Server health check

---

## Troubleshooting

### Port Already in Use
```bash
# Find process using port 3001
netstat -ano | findstr :3001

# Kill process (Windows)
taskkill /PID <PID> /F
```

### Database Connection Failed
```bash
# Test PostgreSQL connection
psql -U postgres -d flavore -h localhost
```

### JWT Token Issues
- Clear browser localStorage: `localStorage.removeItem('flavore_auth_token')`
- Check JWT_SECRET matches between server and any external verification
- Verify token format: `Authorization: Bearer <token>`

### CORS Errors
- Verify `CLIENT_ORIGIN` in `.env` matches your frontend URL
- Check that frontend makes requests to correct API URL in `VITE_API_URL`

---

## Performance Optimization

### Database Indexes (Pre-created)
- `idx_orders_customer_email` - Fast email lookups
- `idx_orders_created_at` - Sort by date
- `idx_order_items_order_id` - Get items for order
- `idx_reservations_email` - Find user's reservations
- `idx_reservations_date_table` - Check table availability

### Connection Pooling
PostgreSQL uses connection pooling for efficiency. Pool size defaults to max 20 connections.

---

## Monitoring & Debugging

### Enable Request Logging
Add this to `server/index.js` after CORS setup:
```javascript
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});
```

### Check Token Expiration
```javascript
// In browser console
const token = localStorage.getItem('flavore_auth_token');
const decoded = JSON.parse(atob(token.split('.')[1]));
console.log(new Date(decoded.exp * 1000)); // Expiration date
```

### Database Query Debugging
PostgreSQL logs can be enabled in postgresql.conf:
```
log_statement = 'all'
log_duration = on
```

---

## Deployment Recommendations

### For Production
1. **SSL/TLS**: Deploy on HTTPS only
2. **Secrets**: Use environment-specific secret management (AWS Secrets Manager, Vault, etc.)
3. **Database**: Use managed database service (AWS RDS, Heroku Postgres, etc.)
4. **Monitoring**: Add error tracking (Sentry, LogRocket)
5. **Logging**: Centralized logging (CloudWatch, DataDog, etc.)
6. **Backups**: Automated database backups
7. **Rate Limiting**: Implement rate limiting middleware
8. **CORS**: Restrict to specific domain

### Docker Deployment
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
ENV NODE_ENV=production
EXPOSE 3001
CMD ["npm", "start"]
```

---

## Support & Documentation

- See `SECURITY.md` for authentication/authorization details
- See `README.md` for project overview
- See `/server/schema.sql` for database schema
- See `/src/app/utils/api.ts` for frontend API client
