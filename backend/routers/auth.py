from fastapi import APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, EmailStr
from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from database import get_database
import uuid
import os
from google.oauth2 import id_token
from google.auth.transport import requests
import secrets

router = APIRouter()

# Security
security = HTTPBearer()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))

# Google OAuth Configuration
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "")
GOOGLE_REDIRECT_URI = os.getenv("GOOGLE_REDIRECT_URI", "http://localhost:3000/auth/callback")

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    full_name: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: dict

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    """Create JWT access token"""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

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
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        
        # Get user from database
        db = await get_database()
        user = await db.users.find_one({"id": user_id})
        
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        
        user.pop('_id', None)
        user.pop('password', None)
        return user
    
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")

@router.post("/register", response_model=Token)
async def register(user_data: UserRegister):
    """Register new user"""
    try:
        db = await get_database()
        
        # Check if user already exists
        existing_user = await db.users.find_one({"email": user_data.email})
        if existing_user:
            raise HTTPException(status_code=400, detail="Email already registered")
        
        # Create new user
        user_id = str(uuid.uuid4())
        hashed_password = get_password_hash(user_data.password)
        
        new_user = {
            "id": user_id,
            "email": user_data.email,
            "password": hashed_password,
            "full_name": user_data.full_name,
            "created_at": datetime.utcnow().isoformat(),
            "is_active": True
        }
        
        await db.users.insert_one(new_user)
        
        # Create access token
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": user_id}, expires_delta=access_token_expires
        )
        
        # Remove sensitive data
        new_user.pop('password')
        new_user.pop('_id', None)
        
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": new_user
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/login", response_model=Token)
async def login(credentials: UserLogin):
    """User login with enhanced security"""
    try:
        db = await get_database()
        
        # Find user
        user = await db.users.find_one({"email": credentials.email})
        
        # Check if account is locked
        if user:
            locked_until = user.get("locked_until")
            if locked_until and datetime.fromisoformat(locked_until) > datetime.utcnow():
                raise HTTPException(
                    status_code=403,
                    detail="Account is locked due to multiple failed login attempts. Please try again later."
                )
        
        # Verify credentials
        if not user or not verify_password(credentials.password, user["password"]):
            # Record failed login attempt
            if user:
                failed_attempts = user.get("failed_login_attempts", 0) + 1
                update_data = {
                    "failed_login_attempts": failed_attempts,
                    "last_failed_login": datetime.utcnow().isoformat()
                }
                
                # Lock account if max attempts reached
                if failed_attempts >= 5:
                    update_data["locked_until"] = (
                        datetime.utcnow() + timedelta(minutes=30)
                    ).isoformat()
                
                await db.users.update_one(
                    {"email": credentials.email},
                    {"$set": update_data}
                )
            
            raise HTTPException(
                status_code=401,
                detail="Incorrect email or password"
            )
        
        # Reset failed login attempts on successful login
        await db.users.update_one(
            {"email": credentials.email},
            {
                "$set": {
                    "failed_login_attempts": 0,
                    "locked_until": None,
                    "last_login": datetime.utcnow().isoformat()
                }
            }
        )
        
        # Create access and refresh tokens
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": user["id"], "type": "access"}, expires_delta=access_token_expires
        )
        
        refresh_token = create_access_token(
            data={"sub": user["id"], "type": "refresh"}, 
            expires_delta=timedelta(days=7)
        )
        
        # Create session record
        session_id = str(uuid.uuid4())
        await db.user_sessions.insert_one({
            "session_id": session_id,
            "user_id": user["id"],
            "created_at": datetime.utcnow().isoformat(),
            "last_active": datetime.utcnow().isoformat(),
            "is_active": True
        })
        
        # Remove sensitive data
        user.pop('password')
        user.pop('_id', None)
        
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": user,
            "refresh_token": refresh_token,
            "session_id": session_id
        }
    
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    """Get current user profile"""
    return current_user

@router.post("/logout")
async def logout(current_user: dict = Depends(get_current_user)):
    """User logout (client should delete token)"""
    return {"message": "Logged out successfully"}

# ===== GOOGLE OAUTH ENDPOINTS =====

@router.get("/google/login")
async def google_login():
    """Initiate Google OAuth login"""
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=501, detail="Google OAuth not configured")
    
    # Generate state for CSRF protection
    state = secrets.token_urlsafe(32)
    
    # Store state in database (expires in 10 minutes)
    db = await get_database()
    await db.oauth_states.insert_one({
        "state": state,
        "created_at": datetime.utcnow().isoformat(),
        "expires_at": (datetime.utcnow() + timedelta(minutes=10)).isoformat()
    })
    
    # Build Google OAuth URL
    google_oauth_url = (
        "https://accounts.google.com/o/oauth2/v2/auth?"
        f"client_id={GOOGLE_CLIENT_ID}&"
        f"redirect_uri={GOOGLE_REDIRECT_URI}&"
        "response_type=code&"
        "scope=openid email profile&"
        f"state={state}&"
        "access_type=offline&"
        "prompt=consent"
    )
    
    return {"url": google_oauth_url, "state": state}

@router.post("/google/verify")
async def google_verify(token_data: dict):
    """Verify Google ID token and authenticate user"""
    try:
        if not GOOGLE_CLIENT_ID:
            raise HTTPException(status_code=501, detail="Google OAuth not configured")
        
        id_token_str = token_data.get("credential") or token_data.get("id_token")
        if not id_token_str:
            raise HTTPException(status_code=400, detail="No credential provided")
        
        # Verify the token with Google
        idinfo = id_token.verify_oauth2_token(
            id_token_str, 
            requests.Request(), 
            GOOGLE_CLIENT_ID
        )
        
        # Token is valid, get user info
        email = idinfo.get("email")
        name = idinfo.get("name")
        google_id = idinfo.get("sub")
        
        if not email:
            raise HTTPException(status_code=400, detail="Email not provided by Google")
        
        # Check if user exists
        db = await get_database()
        user = await db.users.find_one({"email": email})
        
        if user:
            # User exists, update last login
            await db.users.update_one(
                {"email": email},
                {"$set": {"last_login": datetime.utcnow().isoformat()}}
            )
            user_id = user["id"]
        else:
            # Create new user
            user_id = str(uuid.uuid4())
            new_user = {
                "id": user_id,
                "email": email,
                "full_name": name,
                "google_id": google_id,
                "auth_provider": "google",
                "created_at": datetime.utcnow().isoformat(),
                "last_login": datetime.utcnow().isoformat(),
                "is_active": True
            }
            await db.users.insert_one(new_user)
            user = new_user
        
        # Create access token
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": user_id}, expires_delta=access_token_expires
        )
        
        # Remove sensitive data
        user.pop('_id', None)
        user.pop('password', None)
        
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": user
        }
    
    except ValueError as e:
        # Token verification failed
        raise HTTPException(status_code=401, detail=f"Invalid token: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
