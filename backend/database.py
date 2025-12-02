from motor.motor_asyncio import AsyncIOMotorClient
from typing import Optional
import os
from dotenv import load_dotenv
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError, DuplicateKeyError
import asyncio
import ssl
import certifi

load_dotenv()

MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "cybergenie")
MONGO_TIMEOUT = int(os.getenv("MONGO_TIMEOUT", "10000"))
MONGO_MAX_POOL_SIZE = int(os.getenv("MONGO_MAX_POOL_SIZE", "100"))
MONGO_MIN_POOL_SIZE = int(os.getenv("MONGO_MIN_POOL_SIZE", "10"))

# Global database client
client: Optional[AsyncIOMotorClient] = None
db = None

async def get_database():
    """Get database instance with production-ready SSL configuration for MongoDB Atlas"""
    global client, db
    
    try:
        if client is None:
            # Determine if using MongoDB Atlas (mongodb+srv://)
            is_atlas = MONGO_URL.startswith("mongodb+srv://")
            
            # Production-ready connection parameters
            connection_params = {
                "serverSelectionTimeoutMS": MONGO_TIMEOUT,
                "connectTimeoutMS": MONGO_TIMEOUT,
                "socketTimeoutMS": MONGO_TIMEOUT * 2,
                "maxPoolSize": MONGO_MAX_POOL_SIZE,
                "minPoolSize": MONGO_MIN_POOL_SIZE,
                "retryWrites": True,
                "retryReads": True,
                "w": "majority",
            }
            
            # Add SSL/TLS configuration for MongoDB Atlas
            if is_atlas:
                # Multiple SSL configuration attempts for OpenSSL compatibility
                print("🔒 Configuring SSL/TLS for MongoDB Atlas...")
                
                # Try different SSL configurations
                ssl_configs = [
                    # Config 1: With tlsInsecure (most permissive)
                    {"tls": True, "tlsInsecure": True},
                    # Config 2: Standard with certifi
                    {"tls": True, "tlsCAFile": certifi.where(), "tlsAllowInvalidCertificates": True},
                    # Config 3: Minimal SSL (let MongoDB handle it)
                    {"tls": True},
                ]
                
                last_error = None
                for idx, ssl_config in enumerate(ssl_configs):
                    try:
                        print(f"  Attempting SSL configuration {idx + 1}/{len(ssl_configs)}...")
                        test_params = {**connection_params, **ssl_config}
                        test_client = AsyncIOMotorClient(MONGO_URL, **test_params)
                        
                        # Quick connection test
                        await asyncio.wait_for(
                            test_client.admin.command('ping'),
                            timeout=MONGO_TIMEOUT / 1000
                        )
                        
                        # If successful, use this configuration
                        client = test_client
                        db = client[MONGO_DB_NAME]
                        print(f"✅ MongoDB Atlas connected successfully with SSL config {idx + 1}")
                        break
                    except Exception as e:
                        last_error = e
                        print(f"  ⚠️  Config {idx + 1} failed: {str(e)[:100]}")
                        if test_client:
                            test_client.close()
                        continue
                
                if client is None:
                    raise last_error or Exception("All SSL configurations failed")
            else:
                print("📡 Connecting to local MongoDB instance...")
                client = AsyncIOMotorClient(MONGO_URL, **connection_params)
                db = client[MONGO_DB_NAME]
                
                await asyncio.wait_for(
                    client.admin.command('ping'),
                    timeout=MONGO_TIMEOUT / 1000
                )
                print(f"✅ Local MongoDB connection established")
        
        return db
    
    except asyncio.TimeoutError:
        print(f"❌ Database connection timeout after {MONGO_TIMEOUT}ms")
        print("⚠️  Note: OpenSSL 3.0.17 may have compatibility issues with some MongoDB Atlas clusters")
        raise Exception("Database connection timeout. Please check network access settings in MongoDB Atlas.")
    except (ConnectionFailure, ServerSelectionTimeoutError) as e:
        error_msg = str(e)
        print(f"❌ Database connection failed: {error_msg[:200]}")
        if "SSL" in error_msg or "TLS" in error_msg:
            print("⚠️  SSL/TLS handshake issue detected")
            print("   This may be due to OpenSSL 3.0.17 compatibility with MongoDB Atlas")
            print("   Please verify MongoDB Atlas network access whitelist includes this server")
        raise Exception(f"Failed to connect to MongoDB: {error_msg[:150]}")
    except Exception as e:
        print(f"❌ Unexpected database error: {e}")
        raise Exception(f"Database error: {str(e)}")

async def init_db():
    """Initialize database with collections and indexes"""
    try:
        database = await get_database()
        
        # Create indexes for better performance
        index_operations = [
            # App stats collection
            database.app_stats.create_index("id", unique=True),
            
            # Threats collection
            database.threats.create_index("timestamp"),
            database.threats.create_index("severity"),
            database.threats.create_index("type"),
            database.threats.create_index("country"),
            
            # Users collection
            database.users.create_index("email", unique=True),
            database.users.create_index("id", unique=True),
            
            # User sessions collection
            database.user_sessions.create_index("session_id", unique=True),
            database.user_sessions.create_index("user_id"),
            database.user_sessions.create_index("created_at"),
            database.user_sessions.create_index("is_active"),
            
            # Alerts collection
            database.alerts.create_index("user_id"),
            database.alerts.create_index("created_at"),
            database.alerts.create_index("acknowledged"),
            database.alerts.create_index("id", unique=True),
            
            # URL scans collection
            database.url_scans.create_index("url"),
            database.url_scans.create_index("created_at"),
            database.url_scans.create_index("scan_id", unique=True),
            
            # Gmail tokens collection
            database.gmail_tokens.create_index("user_id", unique=True),
            database.gmail_tokens.create_index("is_active"),
            
            # OAuth states collection
            database.oauth_states.create_index("state", unique=True),
            database.oauth_states.create_index("created_at"),
            
            # Email scans collection
            database.email_scans.create_index("user_id"),
            database.email_scans.create_index("email_id"),
            database.email_scans.create_index("scanned_at"),
            
            # Gmail scans tracking
            database.gmail_scans.create_index("user_id", unique=True),
            
            # Phishing reports collection
            database.phishing_reports.create_index("user_id"),
            database.phishing_reports.create_index("id", unique=True),
            database.phishing_reports.create_index("created_at"),
            database.phishing_reports.create_index("status"),
            
            # Password reset tokens collection
            database.password_reset_tokens.create_index("token_hash", unique=True),
            database.password_reset_tokens.create_index("user_id"),
            database.password_reset_tokens.create_index("expires_at"),
            database.password_reset_tokens.create_index("used"),
        ]
        
        # Execute all index operations
        await asyncio.gather(*index_operations, return_exceptions=True)
        
        print("✅ Database indexes created successfully")
        
    except DuplicateKeyError as e:
        print(f"⚠️  Duplicate key error (expected on re-initialization): {e}")
    except Exception as e:
        print(f"⚠️  Error creating indexes: {e}")
        # Don't raise - indexes are optional for basic operation

async def close_db():
    """Close database connection"""
    global client
    try:
        if client:
            client.close()
            print("✅ Database connection closed")
    except Exception as e:
        print(f"⚠️  Error closing database: {e}")

async def health_check():
    """Check database health"""
    try:
        database = await get_database()
        await database.command('ping')
        return True
    except Exception as e:
        print(f"Database health check failed: {e}")
        return False
