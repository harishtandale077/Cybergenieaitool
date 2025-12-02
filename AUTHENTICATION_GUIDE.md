# CyberGenie Authentication System - Complete Guide

## 🔐 Overview

The CyberGenie platform now features a **comprehensive authentication system** with advanced security features including JWT tokens, Google OAuth, password reset, session management, and account protection against brute-force attacks.

---

## 🚀 Features Implemented

### Core Authentication
- ✅ **User Registration** - Create new accounts with email/password
- ✅ **User Login** - Authenticate with email/password
- ✅ **Google OAuth** - Social login with Google accounts
- ✅ **JWT Tokens** - Secure token-based authentication
- ✅ **Refresh Tokens** - Long-lived tokens for seamless re-authentication
- ✅ **Logout** - Secure session termination

### Security Features
- ✅ **Password Hashing** - Bcrypt encryption for all passwords
- ✅ **Password Strength Validation** - Enforces strong passwords (8+ chars, uppercase, digits)
- ✅ **Failed Login Tracking** - Monitors failed authentication attempts
- ✅ **Account Lockout** - Automatic locking after 5 failed attempts (30-minute lockout)
- ✅ **Session Management** - Track and manage active user sessions
- ✅ **Token Expiration** - Automatic token expiry for security

### Account Management
- ✅ **Password Change** - Users can change their passwords
- ✅ **Password Reset** - Secure password reset via token
- ✅ **Profile Update** - Update user information (name, bio, phone)
- ✅ **Account Status** - View detailed account information
- ✅ **Session Revocation** - Revoke specific sessions

---

## 📚 API Endpoints

### Base URL
```
http://localhost:8001/api/auth
```

### 1. User Registration

**Endpoint:** `POST /api/auth/register`

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123",
  "full_name": "John Doe"
}
```

**Response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "full_name": "John Doe",
    "created_at": "2025-12-02T20:15:36.941413",
    "is_active": true
  }
}
```

---

### 2. User Login

**Endpoint:** `POST /api/auth/login`

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123"
}
```

**Response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "session_id": "uuid",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "full_name": "John Doe",
    "is_active": true
  }
}
```

**Security Features:**
- Tracks failed login attempts
- Locks account after 5 failed attempts
- Creates a session record
- Returns both access and refresh tokens

---

### 3. Get Current User

**Endpoint:** `GET /api/auth/me`

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response:**
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "full_name": "John Doe",
  "created_at": "2025-12-02T20:15:36.941413",
  "is_active": true
}
```

---

### 4. Change Password

**Endpoint:** `POST /api/auth/change-password`

**Headers:**
```
Authorization: Bearer <access_token>
```

**Request Body:**
```json
{
  "old_password": "SecurePass123",
  "new_password": "NewSecurePass456"
}
```

**Response:**
```json
{
  "message": "Password changed successfully",
  "timestamp": "2025-12-02T20:15:38.741413"
}
```

---

### 5. Request Password Reset

**Endpoint:** `POST /api/auth/request-password-reset`

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

**Response:**
```json
{
  "message": "If the email exists, a password reset link will be sent",
  "reset_token": "secure_token_here",
  "timestamp": "2025-12-02T20:15:38.741413"
}
```

**Note:** In production, the `reset_token` should be sent via email, not in the response.

---

### 6. Reset Password

**Endpoint:** `POST /api/auth/reset-password`

**Request Body:**
```json
{
  "token": "reset_token_from_email",
  "new_password": "NewSecurePass456"
}
```

**Response:**
```json
{
  "message": "Password reset successfully",
  "timestamp": "2025-12-02T20:15:38.741413"
}
```

---

### 7. Refresh Access Token

**Endpoint:** `POST /api/auth/refresh-token`

**Request Body:**
```json
{
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response:**
```json
{
  "access_token": "new_access_token",
  "token_type": "bearer",
  "timestamp": "2025-12-02T20:15:38.741413"
}
```

---

### 8. Update Profile

**Endpoint:** `PUT /api/auth/profile`

**Headers:**
```
Authorization: Bearer <access_token>
```

**Request Body:**
```json
{
  "full_name": "Jane Doe",
  "phone": "+1234567890",
  "bio": "Security enthusiast"
}
```

**Response:**
```json
{
  "message": "Profile updated successfully",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "full_name": "Jane Doe",
    "phone": "+1234567890",
    "bio": "Security enthusiast",
    "updated_at": "2025-12-02T20:15:38.741413"
  },
  "timestamp": "2025-12-02T20:15:38.741413"
}
```

---

### 9. Get Account Status

**Endpoint:** `GET /api/auth/account/status`

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response:**
```json
{
  "email": "user@example.com",
  "full_name": "John Doe",
  "is_active": true,
  "created_at": "2025-12-02T20:15:36.941413",
  "last_login": "2025-12-02T20:15:37.655464",
  "password_changed_at": null,
  "failed_login_attempts": 0,
  "locked_until": null,
  "auth_provider": "email",
  "timestamp": "2025-12-02T20:15:38.696876"
}
```

---

### 10. Get User Sessions

**Endpoint:** `GET /api/auth/sessions`

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response:**
```json
{
  "sessions": [
    {
      "session_id": "uuid",
      "user_id": "uuid",
      "created_at": "2025-12-02T20:15:37.896061",
      "last_active": "2025-12-02T20:15:37.896067",
      "is_active": true
    }
  ],
  "count": 1,
  "timestamp": "2025-12-02T20:15:48.906054"
}
```

---

### 11. Revoke Session

**Endpoint:** `DELETE /api/auth/sessions/{session_id}`

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response:**
```json
{
  "message": "Session revoked successfully",
  "timestamp": "2025-12-02T20:15:38.741413"
}
```

---

### 12. Google OAuth Login

**Endpoint:** `GET /api/auth/google/login`

**Response:**
```json
{
  "url": "https://accounts.google.com/o/oauth2/v2/auth?...",
  "state": "csrf_token"
}
```

---

### 13. Verify Google Token

**Endpoint:** `POST /api/auth/google/verify`

**Request Body:**
```json
{
  "credential": "google_id_token"
}
```

**Response:**
```json
{
  "access_token": "jwt_token",
  "token_type": "bearer",
  "user": {
    "id": "uuid",
    "email": "user@gmail.com",
    "full_name": "John Doe",
    "auth_provider": "google"
  }
}
```

---

### 14. Logout

**Endpoint:** `POST /api/auth/logout`

**Headers:**
```
Authorization: Bearer <access_token>
```

**Response:**
```json
{
  "message": "Logged out successfully"
}
```

---

## 🔒 Security Configuration

### Environment Variables

The following environment variables are configured in `/app/backend/.env`:

```env
# JWT Configuration
SECRET_KEY=your-secret-key-change-this-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=https://your-domain.com/api/gmail/callback
```

### Security Policies

1. **Password Requirements:**
   - Minimum 8 characters
   - At least 1 uppercase letter
   - At least 1 digit
   - At least 1 lowercase letter

2. **Account Lockout:**
   - Max failed attempts: 5
   - Lockout duration: 30 minutes
   - Automatic unlock after duration

3. **Token Expiration:**
   - Access Token: 30 minutes
   - Refresh Token: 7 days
   - Password Reset Token: 1 hour

---

## 📊 Database Collections

### Users Collection
```javascript
{
  id: "uuid",
  email: "user@example.com",
  password: "bcrypt_hash",
  full_name: "John Doe",
  phone: "+1234567890",
  bio: "User bio",
  created_at: "ISO_timestamp",
  updated_at: "ISO_timestamp",
  last_login: "ISO_timestamp",
  password_changed_at: "ISO_timestamp",
  failed_login_attempts: 0,
  last_failed_login: "ISO_timestamp",
  locked_until: "ISO_timestamp",
  is_active: true,
  auth_provider: "email" | "google"
}
```

### User Sessions Collection
```javascript
{
  session_id: "uuid",
  user_id: "uuid",
  created_at: "ISO_timestamp",
  last_active: "ISO_timestamp",
  is_active: true,
  revoked_at: "ISO_timestamp"
}
```

### Password Reset Tokens Collection
```javascript
{
  user_id: "uuid",
  token_hash: "sha256_hash",
  created_at: "ISO_timestamp",
  expires_at: "ISO_timestamp",
  used: false,
  used_at: "ISO_timestamp"
}
```

---

## 🧪 Testing Examples

### Test Registration
```bash
curl -X POST http://localhost:8001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "SecurePass123",
    "full_name": "Test User"
  }'
```

### Test Login
```bash
curl -X POST http://localhost:8001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "SecurePass123"
  }'
```

### Test Protected Endpoint
```bash
curl -X GET http://localhost:8001/api/auth/me \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

---

## 🚨 Error Codes

| Status Code | Error | Description |
|-------------|-------|-------------|
| 400 | Bad Request | Invalid input data or email already exists |
| 401 | Unauthorized | Invalid credentials or token |
| 403 | Forbidden | Account locked or inactive |
| 404 | Not Found | User or resource not found |
| 422 | Unprocessable Entity | Validation error |
| 500 | Internal Server Error | Server-side error |

---

## 📝 Notes

1. **MongoDB Connection:** Successfully connected to MongoDB Atlas at `cluster0.uvf2qam.mongodb.net`
2. **Google OAuth:** Fully configured and operational
3. **Session Management:** All sessions are tracked in the database
4. **Password Reset:** Tokens are stored securely with SHA-256 hashing
5. **Failed Login Protection:** Automatic account locking after 5 failed attempts

---

## 🔗 Additional Resources

- **API Documentation:** http://localhost:8001/api/docs
- **Health Check:** http://localhost:8001/api/health
- **Frontend:** http://localhost:3000

---

## ✅ Implementation Checklist

- [x] MongoDB connection updated
- [x] User registration with validation
- [x] User login with security features
- [x] JWT token generation
- [x] Refresh token mechanism
- [x] Password change functionality
- [x] Password reset flow
- [x] Profile management
- [x] Session tracking
- [x] Failed login protection
- [x] Account lockout mechanism
- [x] Google OAuth integration
- [x] Protected routes
- [x] Comprehensive error handling
- [x] Database indexes
- [x] Security best practices

---

**Last Updated:** December 2, 2025  
**Version:** 1.0.0
