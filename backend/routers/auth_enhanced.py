"""
Enhanced Authentication Router with Additional Features:
- Password reset
- Refresh tokens
- Session management
- Failed login tracking
- Profile management
"""
from fastapi import APIRouter, HTTPException, Depends, status, BackgroundTasks
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr, Field, validator
from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from database import get_database
import uuid
import os
import secrets
import hashlib

router = APIRouter()

# Security
security = HTTPBearer()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))
REFRESH_TOKEN_EXPIRE_DAYS = 7
MAX_FAILED_LOGIN_ATTEMPTS = 5
LOCKOUT_DURATION_MINUTES = 30

# ===== REQUEST MODELS =====

class PasswordChange(BaseModel):
    old_password: str
    new_password: str = Field(..., min_length=8)
    
    @validator('new_password')
    def password_strength(cls, v):
        if not any(char.isdigit() for char in v):
            raise ValueError('Password must contain at least one digit')
        if not any(char.isupper() for char in v):
            raise ValueError('Password must contain at least one uppercase letter')
        if not any(char.islower() for char in v):
            raise ValueError('Password must contain at least one lowercase letter')
        return v

class PasswordResetRequest(BaseModel):
    email: EmailStr

class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8)
    
    @validator('new_password')
    def password_strength(cls, v):
        if not any(char.isdigit() for char in v):
            raise ValueError('Password must contain at least one digit')
        if not any(char.isupper() for char in v):
            raise ValueError('Password must contain at least one uppercase letter')
        return v

class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    bio: Optional[str] = None

class RefreshTokenRequest(BaseModel):
    refresh_token: str

# ===== HELPER FUNCTIONS =====

def create_token(data: dict, expires_delta: timedelta, token_type: str = "access"):
    """Create JWT token with expiration"""
    to_encode = data.copy()
    expire = datetime.utcnow() + expires_delta
    to_encode.update({
        "exp": expire,
        "type": token_type,
        "iat": datetime.utcnow()
    })
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def create_access_token(user_id: str) -> str:
    """Create access token"""
    return create_token(
        {"sub": user_id},
        timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        "access"
    )

def create_refresh_token(user_id: str) -> str:
    """Create refresh token"""
    return create_token(
        {"sub": user_id},
        timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
        "refresh"
    )

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify password against hash"""
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    """Hash password"""
    return pwd_context.hash(password)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Get current authenticated user"""
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        
        # Verify token type
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        
        # Get user from database
        db = await get_database()
        user = await db.users.find_one({"id": user_id})
        
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        
        # Check if account is locked
        if user.get("locked_until") and datetime.fromisoformat(user["locked_until"]) > datetime.utcnow():
            raise HTTPException(status_code=403, detail="Account is locked due to multiple failed login attempts")
        
        if not user.get("is_active", True):
            raise HTTPException(status_code=403, detail="Account is inactive")
        
        user.pop('_id', None)
        user.pop('password', None)
        return user
    
    except JWTError as e:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")

async def check_account_lockout(db, email: str) -> bool:
    """Check if account is locked due to failed login attempts"""
    user = await db.users.find_one({"email": email})
    if not user:
        return False
    
    locked_until = user.get("locked_until")
    if locked_until:
        locked_until_dt = datetime.fromisoformat(locked_until)
        if locked_until_dt > datetime.utcnow():
            return True
        else:
            # Unlock account
            await db.users.update_one(
                {"email": email},
                {
                    "$set": {"locked_until": None, "failed_login_attempts": 0},
                    "$currentDate": {"last_modified": True}
                }
            )
    return False

async def record_failed_login(db, email: str):
    """Record failed login attempt and lock account if necessary"""
    user = await db.users.find_one({"email": email})
    if not user:
        return
    
    failed_attempts = user.get("failed_login_attempts", 0) + 1
    update_data = {
        "failed_login_attempts": failed_attempts,
        "last_failed_login": datetime.utcnow().isoformat()
    }
    
    # Lock account if max attempts reached
    if failed_attempts >= MAX_FAILED_LOGIN_ATTEMPTS:
        update_data["locked_until"] = (
            datetime.utcnow() + timedelta(minutes=LOCKOUT_DURATION_MINUTES)
        ).isoformat()
    
    await db.users.update_one(
        {"email": email},
        {"$set": update_data}
    )

async def reset_failed_login_attempts(db, email: str):
    """Reset failed login attempts after successful login"""
    await db.users.update_one(
        {"email": email},
        {
            "$set": {
                "failed_login_attempts": 0,
                "locked_until": None,
                "last_login": datetime.utcnow().isoformat()
            }
        }
    )

# ===== AUTHENTICATION ENDPOINTS =====

@router.post("/change-password")
async def change_password(
    password_data: PasswordChange,
    current_user: dict = Depends(get_current_user)
):
    """Change user password"""
    try:
        db = await get_database()
        
        # Get user with password
        user = await db.users.find_one({"id": current_user["id"]})
        
        if not user or "password" not in user:
            raise HTTPException(status_code=404, detail="User not found")
        
        # Verify old password
        if not verify_password(password_data.old_password, user["password"]):
            raise HTTPException(status_code=400, detail="Incorrect current password")
        
        # Update password
        new_hashed_password = get_password_hash(password_data.new_password)
        await db.users.update_one(
            {"id": current_user["id"]},
            {
                "$set": {
                    "password": new_hashed_password,
                    "password_changed_at": datetime.utcnow().isoformat()
                }
            }
        )
        
        return {
            "message": "Password changed successfully",
            "timestamp": datetime.utcnow().isoformat()
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/request-password-reset")
async def request_password_reset(reset_request: PasswordResetRequest):
    """Request password reset token"""
    try:
        db = await get_database()
        
        # Check if user exists
        user = await db.users.find_one({"email": reset_request.email})
        
        # Always return success to prevent email enumeration
        if not user:
            return {
                "message": "If the email exists, a password reset link will be sent",
                "timestamp": datetime.utcnow().isoformat()
            }
        
        # Generate reset token
        reset_token = secrets.token_urlsafe(32)
        reset_token_hash = hashlib.sha256(reset_token.encode()).hexdigest()
        
        # Store reset token (expires in 1 hour)
        await db.password_reset_tokens.insert_one({
            "user_id": user["id"],
            "token_hash": reset_token_hash,
            "created_at": datetime.utcnow().isoformat(),
            "expires_at": (datetime.utcnow() + timedelta(hours=1)).isoformat(),
            "used": False
        })
        
        # TODO: Send email with reset link
        # For now, return the token (in production, this should be sent via email)
        return {
            "message": "If the email exists, a password reset link will be sent",
            "reset_token": reset_token,  # Remove this in production
            "timestamp": datetime.utcnow().isoformat()
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/reset-password")
async def reset_password(reset_data: PasswordResetConfirm):
    """Reset password using reset token"""
    try:
        db = await get_database()
        
        # Hash the token
        token_hash = hashlib.sha256(reset_data.token.encode()).hexdigest()
        
        # Find valid reset token
        reset_token = await db.password_reset_tokens.find_one({
            "token_hash": token_hash,
            "used": False
        })
        
        if not reset_token:
            raise HTTPException(status_code=400, detail="Invalid or expired reset token")
        
        # Check if token is expired
        expires_at = datetime.fromisoformat(reset_token["expires_at"])
        if expires_at < datetime.utcnow():
            raise HTTPException(status_code=400, detail="Reset token has expired")
        
        # Update password
        new_hashed_password = get_password_hash(reset_data.new_password)
        await db.users.update_one(
            {"id": reset_token["user_id"]},
            {
                "$set": {
                    "password": new_hashed_password,
                    "password_changed_at": datetime.utcnow().isoformat(),
                    "failed_login_attempts": 0,
                    "locked_until": None
                }
            }
        )
        
        # Mark token as used
        await db.password_reset_tokens.update_one(
            {"_id": reset_token["_id"]},
            {"$set": {"used": True, "used_at": datetime.utcnow().isoformat()}}
        )
        
        return {
            "message": "Password reset successfully",
            "timestamp": datetime.utcnow().isoformat()
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/refresh-token")
async def refresh_token(token_request: RefreshTokenRequest):
    """Refresh access token using refresh token"""
    try:
        payload = jwt.decode(token_request.refresh_token, SECRET_KEY, algorithms=[ALGORITHM])
        
        # Verify token type
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        # Verify user exists
        db = await get_database()
        user = await db.users.find_one({"id": user_id})
        
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        if not user.get("is_active", True):
            raise HTTPException(status_code=403, detail="Account is inactive")
        
        # Create new access token
        new_access_token = create_access_token(user_id)
        
        return {
            "access_token": new_access_token,
            "token_type": "bearer",
            "timestamp": datetime.utcnow().isoformat()
        }
    
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.put("/profile")
async def update_profile(
    profile_data: ProfileUpdate,
    current_user: dict = Depends(get_current_user)
):
    """Update user profile"""
    try:
        db = await get_database()
        
        # Build update data
        update_data = {}
        if profile_data.full_name is not None:
            update_data["full_name"] = profile_data.full_name
        if profile_data.phone is not None:
            update_data["phone"] = profile_data.phone
        if profile_data.bio is not None:
            update_data["bio"] = profile_data.bio
        
        if not update_data:
            raise HTTPException(status_code=400, detail="No update data provided")
        
        update_data["updated_at"] = datetime.utcnow().isoformat()
        
        # Update user
        await db.users.update_one(
            {"id": current_user["id"]},
            {"$set": update_data}
        )
        
        # Get updated user
        updated_user = await db.users.find_one({"id": current_user["id"]})
        updated_user.pop('_id', None)
        updated_user.pop('password', None)
        
        return {
            "message": "Profile updated successfully",
            "user": updated_user,
            "timestamp": datetime.utcnow().isoformat()
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/sessions")
async def get_user_sessions(current_user: dict = Depends(get_current_user)):
    """Get all active sessions for the user"""
    try:
        db = await get_database()
        
        # Get all active sessions
        sessions = await db.user_sessions.find({
            "user_id": current_user["id"],
            "is_active": True
        }).to_list(length=100)
        
        # Remove MongoDB IDs
        for session in sessions:
            session.pop('_id', None)
        
        return {
            "sessions": sessions,
            "count": len(sessions),
            "timestamp": datetime.utcnow().isoformat()
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/sessions/{session_id}")
async def revoke_session(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Revoke a specific session"""
    try:
        db = await get_database()
        
        # Verify session belongs to user
        session = await db.user_sessions.find_one({
            "session_id": session_id,
            "user_id": current_user["id"]
        })
        
        if not session:
            raise HTTPException(status_code=404, detail="Session not found")
        
        # Deactivate session
        await db.user_sessions.update_one(
            {"session_id": session_id},
            {
                "$set": {
                    "is_active": False,
                    "revoked_at": datetime.utcnow().isoformat()
                }
            }
        )
        
        return {
            "message": "Session revoked successfully",
            "timestamp": datetime.utcnow().isoformat()
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/account/status")
async def get_account_status(current_user: dict = Depends(get_current_user)):
    """Get detailed account status"""
    try:
        db = await get_database()
        
        # Get full user data
        user = await db.users.find_one({"id": current_user["id"]})
        
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        return {
            "email": user.get("email"),
            "full_name": user.get("full_name"),
            "is_active": user.get("is_active", True),
            "created_at": user.get("created_at"),
            "last_login": user.get("last_login"),
            "password_changed_at": user.get("password_changed_at"),
            "failed_login_attempts": user.get("failed_login_attempts", 0),
            "locked_until": user.get("locked_until"),
            "auth_provider": user.get("auth_provider", "email"),
            "timestamp": datetime.utcnow().isoformat()
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
