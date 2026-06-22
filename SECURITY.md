# Security Implementation Guide

## Overview
This document outlines the security improvements implemented in the Flavoré backend using JWT authentication and role-based authorization.

---

## Authentication System

### JWT Tokens
- **Algorithm**: HS256 (HMAC with SHA-256)
- **Secret**: `JWT_SECRET` environment variable (required in production)
- **Expiration**: 7 days
- **Storage**: Client-side localStorage (production: secure HTTP-only cookies recommended)

### Login Flow
```bash
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com"
}

Response:
{
  "email": "user@example.com",
  "fullName": "User Name",
  "role": "customer|staff|admin",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### Token Usage
Include the token in all protected requests:
```bash
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## Role-Based Access Control (RBAC)

### Roles
- **customer**: Basic user - can view menu, make orders, book tables
- **staff**: Kitchen staff - can view and update order statuses
- **admin**: Full access - can manage menu, tables, reservations, orders

### Protected Endpoints

#### 🔒 Admin-Only Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/menu` | Create menu item |
| PUT | `/api/menu/:id` | Update menu item |
| DELETE | `/api/menu/:id` | Delete menu item |
| POST | `/api/tables` | Create table |
| PUT | `/api/tables/:id` | Update table |
| DELETE | `/api/tables/:id` | Delete table |
| PATCH | `/api/reservations/:id` | Update reservation |
| PATCH | `/api/reservations/:id/status` | Change reservation status |

#### 🔒 Staff/Admin Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| PATCH | `/api/orders/:id/status` | Update order status |

#### 🔒 Authenticated User Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/orders` | View user's orders (limited by email) |
| GET | `/api/reservations` | View user's reservations (limited by email) |

#### 🟢 Public Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| GET | `/api/menu` | View menu items |
| GET | `/api/tables/available` | Check available tables |
| POST | `/api/orders` | Create order |
| POST | `/api/reservations` | Create reservation |

---

## Security Features

### ✅ Implemented
1. **JWT Authentication Middleware** - Validates token on protected routes
2. **Role-Based Authorization** - Middleware checks user role before allowing actions
3. **Email-Based Privacy** - Users can only see their own orders/reservations
4. **Admin/Staff Privileges** - Separate access levels for different operations
5. **Token Expiration** - Tokens expire after 7 days
6. **CORS Protection** - Origins configured in `.env`
7. **Input Validation** - Required fields checked on all endpoints
8. **SQL Injection Prevention** - Parameterized queries throughout

### ⚠️ Still Needed (Production)
- [ ] HTTPS/TLS encryption
- [ ] Secure HTTP-only cookies instead of localStorage
- [ ] CSRF tokens for state-changing operations
- [ ] Rate limiting on login endpoint
- [ ] Request logging and audit trail
- [ ] Password hashing (if implementing password auth)
- [ ] Email verification
- [ ] Two-factor authentication (optional)

---

## Development Testing

### Quick Login Tests
Use these pre-configured emails for testing:

```bash
# Customer
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"customer@flavore.com"}'

# Staff
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"staff@flavore.com"}'

# Admin
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@flavore.com"}'
```

### Testing Protected Endpoints

#### ✅ Create Menu (Admin Only)
```bash
TOKEN="<jwt_token_from_login>"

curl -X POST http://localhost:3001/api/menu \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Dish",
    "description": "A test dish",
    "price": 15.99,
    "category": "Mains",
    "image_url": "https://example.com/image.jpg"
  }'
```

#### ❌ Unauthorized (No Token)
```bash
curl -X POST http://localhost:3001/api/menu \
  -H "Content-Type: application/json" \
  -d '{"name":"Test"}'
  
# Response: 401 Unauthorized
# {"error":"Missing or invalid authorization header."}
```

#### ❌ Forbidden (Customer Trying Admin Action)
```bash
TOKEN="<customer_token>"

curl -X POST http://localhost:3001/api/menu \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{...}'
  
# Response: 403 Forbidden
# {"error":"This action requires one of these roles: admin."}
```

---

## Environment Variables

### Required
```bash
# .env
DATABASE_URL=postgres://user:password@localhost:5432/flavore
JWT_SECRET=your-secret-key-here-change-in-production
PORT=3001
CLIENT_ORIGIN=http://localhost:5173
VITE_API_URL=http://localhost:3001/api
PGSSL=false
```

### Production Recommendations
```bash
# Use strong, random JWT secret
JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")

# Enable SSL for Postgres
PGSSL=true

# Use production database URL
DATABASE_URL=postgres://prod_user:strong_password@prod-host:5432/flavore

# Set correct origin
CLIENT_ORIGIN=https://yourdomain.com
```

---

## API Response Examples

### Success (200)
```json
{
  "email": "user@flavore.com",
  "fullName": "User Name",
  "role": "customer"
}
```

### Created (201)
```json
{
  "id": "menu_abc123",
  "name": "Truffle Fries",
  "price": 12.00,
  ...
}
```

### Bad Request (400)
```json
{
  "error": "Missing required fields: name, price."
}
```

### Unauthorized (401)
```json
{
  "error": "Missing or invalid authorization header."
}
```

### Forbidden (403)
```json
{
  "error": "This action requires one of these roles: admin, staff."
}
```

### Not Found (404)
```json
{
  "error": "Order not found."
}
```

### Server Error (500)
```json
{
  "error": "Unexpected server error."
}
```

---

## Middleware Functions

### authMiddleware
Validates JWT token from Authorization header.
```javascript
authMiddleware(req, res, next) {
  // Checks for "Bearer <token>" format
  // Verifies token signature and expiration
  // Sets req.user with decoded token data
}
```

### requireRole(...roles)
Checks if user has one of the required roles.
```javascript
requireRole('admin', 'staff')(req, res, next) {
  // Checks req.user.role
  // Returns 403 if role not in allowed list
}
```

---

## Frontend Integration

### Automatic Token Management
The frontend API client (`src/app/utils/api.ts`) automatically:
1. Stores token after login
2. Includes token in all requests
3. Removes token on logout
4. Falls back to requests without token for public endpoints

### Frontend Usage
```typescript
// Login
const user = await api.login('user@example.com');
// Token automatically stored and used in subsequent requests

// All subsequent calls automatically include token
const menu = await api.getMenu();
const orders = await api.getOrders();

// Logout clears token
api.logout();
```

---

## Troubleshooting

### Issue: "Invalid or expired token"
- Token may have expired (7 day limit)
- Secret may not match between frontend and backend
- Verify `JWT_SECRET` in `.env` file

### Issue: "Missing or invalid authorization header"
- Ensure token is sent in format: `Authorization: Bearer <token>`
- Check that token is not empty or malformed
- Verify request includes Authorization header

### Issue: "This action requires role: admin"
- Logged-in user doesn't have admin privileges
- Check user role from login response
- Use admin account (admin@flavore.com) for testing

### Issue: Token not included in requests
- Clear browser cache and localStorage
- Check that `TOKEN_KEY` is 'flavore_auth_token' in api.ts
- Verify localStorage is enabled in browser

---

## Next Steps

### Immediate (Security Critical)
1. ✅ Implement JWT authentication - **DONE**
2. ✅ Add role-based access control - **DONE**
3. Change JWT_SECRET to strong random value in production
4. Deploy with HTTPS/TLS

### Short Term
- [ ] Implement refresh tokens (separate from access tokens)
- [ ] Add request rate limiting
- [ ] Add request logging/audit trail
- [ ] Implement CSRF protection
- [ ] Add email verification for new accounts

### Medium Term
- [ ] Implement password authentication (if needed)
- [ ] Add two-factor authentication
- [ ] Implement session management
- [ ] Add IP whitelisting for admin endpoints

---

## Resources

- [JWT.io - JWT Debugger](https://jwt.io)
- [Express.js Security Best Practices](https://expressjs.com/en/advanced/best-practice-security.html)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Node.js Security Checklist](https://nodejs.org/en/docs/guides/security/)
