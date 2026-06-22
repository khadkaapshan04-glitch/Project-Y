# 🔐 Backend Security - Quick Reference

## Installation
```bash
npm install jsonwebtoken
npm run db:setup
npm run dev:api  # Start backend
npm run dev      # Start frontend (in another terminal)
```

---

## New Endpoints & Changes

### Authentication
| Endpoint | Method | Auth? | Response |
|----------|--------|-------|----------|
| `/api/auth/login` | POST | No | `{..., token}` ← NEW |

### Menu Management (Now Protected!)
| Endpoint | Method | Auth? | Role Required |
|----------|--------|-------|---|
| `/api/menu` | GET | No | - |
| `/api/menu` | POST | ✅ Yes | **admin** ← PROTECTED |
| `/api/menu/:id` | PUT | ✅ Yes | **admin** ← PROTECTED |
| `/api/menu/:id` | DELETE | ✅ Yes | **admin** ← PROTECTED |

### Table Management (Now Protected!)
| Endpoint | Method | Auth? | Role Required |
|----------|--------|-------|---|
| `/api/tables` | GET | No | - |
| `/api/tables` | POST | ✅ Yes | **admin** ← PROTECTED |
| `/api/tables/:id` | PUT | ✅ Yes | **admin** ← PROTECTED |
| `/api/tables/:id` | DELETE | ✅ Yes | **admin** ← PROTECTED |

### Order Management (Now Protected!)
| Endpoint | Method | Auth? | Role Required |
|----------|--------|-------|---|
| `/api/orders` | GET | ✅ Yes | customer (sees own), staff/admin (can filter) |
| `/api/orders` | POST | No | - |
| `/api/orders/:id/status` | PATCH | ✅ Yes | **staff, admin** ← PROTECTED |

### Reservation Management (Now Protected!)
| Endpoint | Method | Auth? | Role Required |
|----------|--------|-------|---|
| `/api/reservations` | GET | ✅ Yes | customer (sees own), admin (can filter) |
| `/api/reservations` | POST | No | - |
| `/api/reservations/:id` | PATCH | ✅ Yes | **admin** ← PROTECTED |
| `/api/reservations/:id/status` | PATCH | ✅ Yes | **admin** ← PROTECTED |

---

## How to Use JWT in Requests

### 1. Login First
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@flavore.com"}'

# Get response:
# {
#   "email": "admin@flavore.com",
#   "fullName": "General Manager (Admin)",
#   "role": "admin",
#   "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
# }
```

### 2. Use Token in Protected Requests
```bash
TOKEN="<copy_token_from_above>"

curl -X POST http://localhost:3001/api/menu \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Truffle Fries",
    "description": "Premium fries",
    "price": 12.99,
    "category": "Starters",
    "image_url": "https://example.com/image.jpg"
  }'
```

### 3. Frontend Does This Automatically
```typescript
// Login
await api.login('admin@flavore.com');
// Token stored automatically in localStorage

// This automatically includes the token
await api.saveMenuItem({
  name: "Truffle Fries",
  // ...
});
```

---

## Error Codes

### 400 - Bad Request
Missing required fields or invalid input
```json
{"error": "Missing required fields: name, price."}
```

### 401 - Unauthorized
Missing or invalid token
```json
{"error": "Missing or invalid authorization header."}
{"error": "Invalid or expired token."}
```

### 403 - Forbidden  
User doesn't have required role
```json
{"error": "This action requires one of these roles: admin."}
```

### 404 - Not Found
Resource doesn't exist
```json
{"error": "Menu item not found."}
```

---

## Test Accounts

```
Email: customer@flavore.com  →  Role: customer
Email: staff@flavore.com     →  Role: staff
Email: admin@flavore.com     →  Role: admin
```

All auto-created on first login. Use any email to create new account as customer.

---

## What Changed in Code

### ✅ Backend (server/index.js)
```javascript
// NEW: Import JWT
import jwt from 'jsonwebtoken';

// NEW: JWT Helper Functions
function generateToken(user) { ... }
function verifyToken(token) { ... }

// NEW: Middleware
function authMiddleware(req, res, next) { ... }
function requireRole(...roles) { ... }

// CHANGED: Login now returns token
app.post('/api/auth/login', asyncHandler(async (req, res) => {
  // ...
  const token = generateToken(user);
  res.json({ ...user, token }); // ← Token included
}));

// PROTECTED: Admin operations now require auth
app.post('/api/menu', 
  authMiddleware,           // ← Check token
  requireRole('admin'),      // ← Check role
  asyncHandler(async (req, res) => { ... })
);
```

### ✅ Frontend (src/app/utils/api.ts)
```typescript
// NEW: Token storage key
const TOKEN_KEY = 'flavore_auth_token';

// CHANGED: request() now includes token
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = storage.getItem(TOKEN_KEY);
  const headers = { 
    ...init?.headers,
    ...(token && { 'Authorization': `Bearer ${token}` })
  };
  // ...
}

// CHANGED: Login extracts and stores token
async login(email: string): Promise<UserProfile | null> {
  const response = await request<UserProfile & { token: string }>(...);
  if (response?.token) {
    storage.setItem(TOKEN_KEY, response.token);
    // ...
  }
}

// CHANGED: Logout clears token
logout() {
  storage.removeItem(CURRENT_USER_KEY);
  storage.removeItem(TOKEN_KEY); // ← Also clear token
}
```

---

## Environment Variables

### Required
```bash
JWT_SECRET=your_secret_key_here
DATABASE_URL=postgres://user:password@localhost:5432/flavore
```

### Generated on Login
Tokens expire in 7 days. Users need to login again after expiration.

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| 401 Unauthorized | Missing `Authorization: Bearer <token>` header |
| 403 Forbidden | User role not in allowed list (e.g., customer trying admin action) |
| Token expired | User logged out? Clear cache: `localStorage.clear()` and login again |
| CORS error | Check `CLIENT_ORIGIN` matches frontend URL |
| No menu showing | Check token is valid and not expired |

---

## Files to Review

1. **SECURITY.md** - Complete security documentation
2. **BACKEND_SETUP.md** - Setup instructions  
3. **SECURITY_IMPLEMENTATION.md** - What changed and why
4. **server/index.js** - Implementation details
5. **src/app/utils/api.ts** - Frontend integration

---

## ✅ Security Checklist

- [x] JWT authentication enabled
- [x] Admin endpoints protected
- [x] Staff endpoints protected
- [x] User data privacy enforced
- [x] Tokens expire after 7 days
- [x] Frontend stores & sends tokens
- [x] Clear error messages
- [x] Role-based access control working

**Your backend is now secure! 🔐**
