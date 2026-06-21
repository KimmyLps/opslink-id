# StepLink ID

Standalone OAuth Aggregation & Identity Provider — รวม Google, GitHub, Facebook, LINE ไว้ในที่เดียว พร้อม OAuth 2.0 Authorization Server ให้ apps อื่น login ผ่านได้

---

## Features

| Feature | รายละเอียด |
|---|---|
| **Social Login** | Google, GitHub, Facebook, LINE (PKCE) |
| **Email / Password** | Register + Login พร้อม bcrypt hash |
| **Account Linking** | email ตรงกัน หรือ phone ตรงกัน → merge เป็น user เดียว |
| **Profile Source** | เลือกว่าจะใช้ชื่อ/รูปจาก provider ไหน |
| **JWT Tokens** | Access token 15 min + Refresh token 7 วัน (rotation) |
| **OAuth 2.0 AS** | Authorization Code Flow + PKCE สำหรับ 3rd-party apps |
| **OIDC Discovery** | `/.well-known/openid-configuration` |
| **Admin Dashboard** | จัดการ users, roles, ban, และ client apps |
| **Token Verify API** | `POST /auth/verify` สำหรับ microservices |
| **Provider Token Encrypt** | เก็บ access token ของ provider ด้วย AES-256 |

---

## Quick Start

```bash
# install all dependencies
npm install

# copy env และตั้งค่า
cp backend/.env.example backend/.env

# รัน backend + frontend พร้อมกัน
npm run dev
```

เปิด `http://localhost:3000`

---

## Environment Variables

ตั้งค่าใน `backend/.env`:

```env
PORT=4000
BACKEND_URL=http://localhost:4000
FRONTEND_URL=http://localhost:3000
MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/steplink_id

SESSION_SECRET=<random 32+ chars>
JWT_ACCESS_SECRET=<random 32+ chars>
JWT_REFRESH_SECRET=<random 32+ chars>
TOKEN_ENCRYPT_KEY=<exactly 32 chars>

# OAuth Providers (ใส่เฉพาะที่ต้องการ)
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
FACEBOOK_APP_ID=...
FACEBOOK_APP_SECRET=...
LINE_CLIENT_ID=...
LINE_CLIENT_SECRET=...
LINE_REDIRECT_URI=http://localhost:4000/auth/line/callback
```

---

## การใช้งานสำหรับ Client App

### 1. ลงทะเบียน Client App

ไปที่ Admin Dashboard (`/admin`) → แท็บ **Client Apps** → กรอก:

| Field | ตัวอย่าง |
|---|---|
| App name | My App |
| Redirect URIs | `http://localhost:3001/callback` |

กด **Register client** แล้วบันทึก **Client ID** และ **Client Secret** ที่แสดงครั้งเดียว

---

### 2. Authorization Code Flow + PKCE

#### Step 1 — สร้าง Code Verifier & Challenge

```js
const codeVerifier = crypto.randomBytes(32).toString('base64url')
const codeChallenge = crypto.createHash('sha256')
  .update(codeVerifier).digest('base64url')
```

#### Step 2 — Redirect ผู้ใช้ไป StepLink ID

```
GET http://localhost:4000/oauth/authorize
  ?response_type=code
  &client_id=<YOUR_CLIENT_ID>
  &redirect_uri=http://localhost:3001/callback
  &scope=openid profile email
  &state=<random_state>
  &code_challenge=<codeChallenge>
  &code_challenge_method=S256
```

ผู้ใช้จะ login และเห็นหน้า Consent หลัง Allow จะ redirect กลับ:

```
http://localhost:3001/callback?code=<AUTH_CODE>&state=<state>
```

#### Step 3 — แลก Code เป็น Token

```js
const res = await fetch('http://localhost:4000/oauth/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    grant_type: 'authorization_code',
    code: '<AUTH_CODE>',
    redirect_uri: 'http://localhost:3001/callback',
    client_id: '<YOUR_CLIENT_ID>',
    client_secret: '<YOUR_CLIENT_SECRET>',
    code_verifier: '<codeVerifier>',
  }),
})

const { access_token, refresh_token, expires_in } = await res.json()
```

#### Step 4 — ดึงข้อมูล User

```js
const profile = await fetch('http://localhost:4000/oauth/userinfo', {
  headers: { Authorization: `Bearer ${access_token}` },
}).then(r => r.json())

// {
//   sub: "user_id",
//   name: "Kimmy Dev",
//   email: "kim@example.com",
//   picture: "https://..."
// }
```

#### Step 5 — Refresh Token

```js
const res = await fetch('http://localhost:4000/oauth/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    grant_type: 'refresh_token',
    refresh_token: '<REFRESH_TOKEN>',
    client_id: '<YOUR_CLIENT_ID>',
    client_secret: '<YOUR_CLIENT_SECRET>',
  }),
})
```

---

### 3. Verify Token (สำหรับ Microservices)

Microservice ใดๆ สามารถ verify token ได้โดยไม่ต้องมี secret:

```js
const res = await fetch('http://localhost:4000/auth/verify', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ token: '<ACCESS_TOKEN>' }),
})

const { valid, userId, role, clientId } = await res.json()
// { valid: true, userId: "...", role: "user", clientId: "..." }
```

---

### 4. OIDC Discovery

```
GET http://localhost:4000/oauth/.well-known/openid-configuration
```

```json
{
  "issuer": "http://localhost:4000",
  "authorization_endpoint": "http://localhost:4000/oauth/authorize",
  "token_endpoint": "http://localhost:4000/oauth/token",
  "userinfo_endpoint": "http://localhost:4000/oauth/userinfo",
  "scopes_supported": ["openid", "profile", "email"],
  "response_types_supported": ["code"],
  "code_challenge_methods_supported": ["S256"]
}
```

---

## Scopes

| Scope | ข้อมูลที่ได้ |
|---|---|
| `openid` | `sub` (user ID) |
| `profile` | `name`, `picture`, `locale` |
| `email` | `email`, `email_verified` |

---

## API Reference

### Auth (First-party)

| Method | Path | Description |
|---|---|---|
| GET | `/auth/google` | Redirect ไป Google OAuth |
| GET | `/auth/github` | Redirect ไป GitHub OAuth |
| GET | `/auth/facebook` | Redirect ไป Facebook OAuth |
| GET | `/auth/line` | Redirect ไป LINE OAuth |
| POST | `/auth/login` | Email + password login |
| POST | `/auth/register` | Register ด้วย email + password |
| POST | `/auth/refresh` | Refresh access token |
| POST | `/auth/logout` | Revoke refresh token |
| GET | `/auth/me` | ดูข้อมูล user ปัจจุบัน (Bearer) |
| POST | `/auth/verify` | Verify token (สำหรับ services อื่น) |
| DELETE | `/auth/providers/:name` | Unlink provider |

### OAuth Authorization Server

| Method | Path | Description |
|---|---|---|
| GET | `/oauth/authorize` | Authorization endpoint |
| POST | `/oauth/authorize` | User allow/deny |
| POST | `/oauth/token` | Token endpoint (code / refresh) |
| GET | `/oauth/userinfo` | Userinfo endpoint (Bearer) |
| POST | `/oauth/revoke` | Revoke token |
| GET | `/oauth/.well-known/openid-configuration` | OIDC discovery |

### Admin (role: admin)

| Method | Path | Description |
|---|---|---|
| GET | `/admin/users` | List users |
| PATCH | `/admin/users/:id/role` | เปลี่ยน role |
| PATCH | `/admin/users/:id/active` | Ban/unban |
| DELETE | `/admin/users/:id` | ลบ user |
| GET | `/admin/clients` | List client apps |
| POST | `/admin/clients` | Register client app |
| PUT | `/admin/clients/:id` | Update client |
| POST | `/admin/clients/:id/rotate-secret` | Rotate client secret |
| DELETE | `/admin/clients/:id` | ลบ client |

---

## Account Linking Logic

เมื่อ login ผ่าน provider ใหม่:

1. **provider_id ตรงกัน** → อัปเดต token (same account)
2. **email ตรงกัน** หรือ **phone ตรงกัน** → link provider เข้า account เดิม
3. **ไม่ตรงทั้งคู่** → สร้าง account ใหม่

---

## Deploy to Render (Free Plan)

### 1. เตรียม MongoDB Atlas

สร้าง free cluster ที่ [cloud.mongodb.com](https://cloud.mongodb.com) แล้วคัดลอก connection string ไว้

### 2. Push โค้ดขึ้น GitHub

```bash
git init && git add . && git commit -m "init"
git remote add origin https://github.com/<you>/steplink-id.git
git push -u origin main
```

### 3. Deploy ด้วย render.yaml

1. ไปที่ [render.com](https://render.com) → **New → Blueprint**
2. เลือก repo → Render จะอ่าน `render.yaml` และสร้าง 2 services อัตโนมัติ:
   - **steplink-id-api** — Node.js backend
   - **steplink-id** — Static frontend

### 4. ตั้งค่า Environment Variables

หลัง deploy Render จะแจ้ง field ที่ `sync: false` ให้กรอก:

| Variable | ค่า |
|---|---|
| `MONGODB_URI` | `mongodb+srv://...` จาก Atlas |
| `SESSION_SECRET` | random string 32+ ตัว |
| `JWT_ACCESS_SECRET` | random string 32+ ตัว |
| `JWT_REFRESH_SECRET` | random string 32+ ตัว |
| `TOKEN_ENCRYPT_KEY` | random string **ตรง 32 ตัว** |
| `GOOGLE_CLIENT_ID` | จาก Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | จาก Google Cloud Console |
| `GITHUB_CLIENT_ID` | จาก GitHub OAuth App |
| `GITHUB_CLIENT_SECRET` | จาก GitHub OAuth App |
| `FACEBOOK_APP_ID` | จาก Facebook Developers |
| `FACEBOOK_APP_SECRET` | จาก Facebook Developers |
| `LINE_CLIENT_ID` | จาก LINE Developers |
| `LINE_CLIENT_SECRET` | จาก LINE Developers |

### 5. อัปเดต Callback URLs ใน OAuth Providers

หลังได้ URL จาก Render ให้เพิ่ม callback URLs:

| Provider | Callback URL |
|---|---|
| Google | `https://steplink-id-api.onrender.com/auth/google/callback` |
| GitHub | `https://steplink-id-api.onrender.com/auth/github/callback` |
| Facebook | `https://steplink-id-api.onrender.com/auth/facebook/callback` |
| LINE | `https://steplink-id-api.onrender.com/auth/line/callback` |

### 6. อัปเดต BACKEND_URL และ FRONTEND_URL

ใน Render dashboard → steplink-id-api → Environment:
```
BACKEND_URL = https://steplink-id-api.onrender.com
FRONTEND_URL = https://steplink-id.onrender.com
```

> **หมายเหตุ Free Plan:** service จะ spin down หลัง 15 นาทีที่ไม่มี request แรกของ request ใหม่จะช้า ~30 วินาที อัปเกรดเป็น Starter ($7/mo) เพื่อให้ always-on

---

## Tech Stack

**Backend:** Node.js, Express, Passport.js, Mongoose, JWT, bcrypt  
**Frontend:** React, Vite, TypeScript, Ant Design, Tailwind CSS v4  
**Database:** MongoDB (Atlas หรือ self-hosted)
