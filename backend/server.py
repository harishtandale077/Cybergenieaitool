from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from contextlib import asynccontextmanager
from typing import List, Dict, Any
import asyncio
import json
from datetime import datetime
import random
import uuid
import os
from dotenv import load_dotenv
import traceback

# Import routers
from routers import stats, threats, scanning, auth, analytics, alerts, gmail, phishing_reports, email_scans, auth_enhanced
from database import get_database, init_db, close_db, health_check
from websocket_manager import WebSocketManager
from services.gmail_monitor import gmail_monitor
from exceptions import (
    AppException,
    DatabaseException,
    app_exception_handler,
    http_exception_handler,
    general_exception_handler
)

load_dotenv()

# WebSocket manager for real-time connections
ws_manager = WebSocketManager()

# Global flag for background tasks
background_tasks_running = True

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager with graceful database fallback"""
    # Startup
    print("🚀 Starting CyberGenie Backend...")
    
    threat_task = None
    stats_task = None
    gmail_task = None
    
    try:
        # Try to initialize database with fallback
        try:
            await init_db()
            print("✅ Database initialized successfully")
        except Exception as db_error:
            print(f"⚠️  Database initialization failed: {str(db_error)[:150]}")
            print("⚠️  Application will start in limited mode without database")
            print("⚠️  Note: This may be due to OpenSSL 3.0.17 compatibility issues with MongoDB Atlas")
        
        # Start background tasks
        threat_task = asyncio.create_task(simulate_threat_detection())
        stats_task = asyncio.create_task(update_stats_periodically())
        gmail_task = asyncio.create_task(gmail_monitor.start_monitoring())
        
        print("✅ Backend started successfully (check database status at /api/health)")
        
        yield
        
    except Exception as e:
        print(f"❌ Error during startup: {e}")
        traceback.print_exc()
        # Don't raise - allow app to start even with errors
    
    finally:
        # Shutdown
        print("👋 Shutting down CyberGenie Backend...")
        global background_tasks_running
        background_tasks_running = False
        
        # Stop Gmail monitoring
        try:
            gmail_monitor.stop_monitoring()
        except:
            pass
        
        # Cancel background tasks
        try:
            if threat_task:
                threat_task.cancel()
            if stats_task:
                stats_task.cancel()
            if gmail_task:
                gmail_task.cancel()
        except:
            pass
        
        # Close database
        try:
            await close_db()
        except:
            pass
        print("✅ Shutdown complete")

app = FastAPI(
    title="CyberGenie API",
    description="Real-time cybersecurity platform with phishing detection and threat monitoring",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json"
)

# CORS Configuration
allowed_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:5173").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins + ["*"],  # Allow all for development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"]
)

# Exception handlers
app.add_exception_handler(AppException, app_exception_handler)
app.add_exception_handler(HTTPException, http_exception_handler)
app.add_exception_handler(Exception, general_exception_handler)

# Request validation error handler
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Handle request validation errors"""
    return JSONResponse(
        status_code=422,
        content={
            "error": "Validation Error",
            "detail": exc.errors(),
            "timestamp": datetime.utcnow().isoformat(),
            "path": str(request.url)
        }
    )

# Include routers with error handling
try:
    app.include_router(stats.router, prefix="/api", tags=["stats"])
    app.include_router(threats.router, prefix="/api", tags=["threats"])
    app.include_router(scanning.router, prefix="/api", tags=["scanning"])
    app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
    app.include_router(auth_enhanced.router, prefix="/api/auth", tags=["auth-enhanced"])
    app.include_router(analytics.router, prefix="/api/analytics", tags=["analytics"])
    app.include_router(alerts.router, prefix="/api/alerts", tags=["alerts"])
    app.include_router(gmail.router, prefix="/api/gmail", tags=["gmail"])
    app.include_router(phishing_reports.router, prefix="/api/phishing", tags=["phishing-reports"])
    app.include_router(email_scans.router, prefix="/api/email", tags=["email-scans"])
    print("✅ All routers registered successfully")
except Exception as e:
    print(f"❌ Error registering routers: {e}")
    traceback.print_exc()

# Root endpoint
@app.get("/")
async def root():
    """Root endpoint with API information"""
    try:
        return {
            "message": "CyberGenie API",
            "version": "1.0.0",
            "status": "operational",
            "timestamp": datetime.utcnow().isoformat(),
            "docs": "/api/docs",
            "health": "/api/health"
        }
    except Exception as e:
        print(f"Error in root endpoint: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")

# Health check endpoint with detailed status
@app.get("/api/health")
async def health_check_endpoint():
    """Comprehensive health check endpoint"""
    try:
        # Check database
        db_healthy = await health_check()
        db_status = "connected" if db_healthy else "disconnected"
        
        # Overall health
        overall_status = "healthy" if db_healthy else "degraded"
        
        return {
            "status": overall_status,
            "database": db_status,
            "websocket_connections": len(ws_manager.active_connections),
            "background_tasks": "running" if background_tasks_running else "stopped",
            "timestamp": datetime.utcnow().isoformat(),
            "version": "1.0.0"
        }
    
    except Exception as e:
        print(f"Health check error: {e}")
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "error": str(e),
                "timestamp": datetime.utcnow().isoformat()
            }
        )

# WebSocket endpoint for real-time updates
@app.websocket("/api/ws")
async def websocket_endpoint(websocket: WebSocket):
    """WebSocket endpoint with improved error handling"""
    await ws_manager.connect(websocket)
    
    try:
        while True:
            try:
                # Receive messages from client
                data = await websocket.receive_text()
                message = json.loads(data)
                
                # Handle different message types
                if message.get("type") == "subscribe":
                    channel = message.get("channel", "general")
                    await ws_manager.subscribe(websocket, channel)
                    await websocket.send_json({
                        "type": "subscribed",
                        "channel": channel,
                        "timestamp": datetime.utcnow().isoformat()
                    })
                
                elif message.get("type") == "ping":
                    await websocket.send_json({
                        "type": "pong",
                        "timestamp": datetime.utcnow().isoformat()
                    })
                
                elif message.get("type") == "unsubscribe":
                    channel = message.get("channel", "general")
                    await ws_manager.unsubscribe(websocket, channel)
                    await websocket.send_json({
                        "type": "unsubscribed",
                        "channel": channel,
                        "timestamp": datetime.utcnow().isoformat()
                    })
            
            except json.JSONDecodeError:
                await websocket.send_json({
                    "type": "error",
                    "message": "Invalid JSON format",
                    "timestamp": datetime.utcnow().isoformat()
                })
            
            except Exception as e:
                print(f"Error processing WebSocket message: {e}")
                await websocket.send_json({
                    "type": "error",
                    "message": "Message processing error",
                    "timestamp": datetime.utcnow().isoformat()
                })
    
    except WebSocketDisconnect:
        print("WebSocket client disconnected normally")
        ws_manager.disconnect(websocket)
    
    except Exception as e:
        print(f"WebSocket error: {e}")
        traceback.print_exc()
        ws_manager.disconnect(websocket)

# Background task: Simulate threat detection
async def simulate_threat_detection():
    """Simulate real-time threat detection and broadcast to clients"""
    global background_tasks_running
    
    while background_tasks_running:
        try:
            await asyncio.sleep(random.randint(10, 30))
            
            if not background_tasks_running:
                break
            
            threat_types = ["phishing", "malware", "suspicious_url", "data_breach"]
            severities = ["low", "medium", "high", "critical"]
            countries = ["USA", "UK", "Germany", "France", "China", "Russia", "India", "Japan", "Brazil", "Australia"]
            
            threat = {
                "id": str(uuid.uuid4()),
                "type": random.choice(threat_types),
                "severity": random.choice(severities),
                "source": f"{random.randint(1, 255)}.{random.randint(1, 255)}.{random.randint(1, 255)}.{random.randint(1, 255)}",
                "country": random.choice(countries),
                "description": f"Detected {random.choice(threat_types)} attempt from suspicious source",
                "timestamp": datetime.utcnow().isoformat(),
                "blocked": random.choice([True, False])
            }
            
            # Broadcast to all connected clients
            await ws_manager.broadcast({
                "type": "threat_detected",
                "data": threat
            })
            
            # Store in database
            try:
                db = await get_database()
                await db.threats.insert_one(threat)
            except Exception as e:
                print(f"Error storing threat in database: {e}")
        
        except asyncio.CancelledError:
            print("Threat detection task cancelled")
            break
        
        except Exception as e:
            print(f"Error in threat simulation: {e}")
            traceback.print_exc()
            await asyncio.sleep(5)

# Background task: Update stats periodically
async def update_stats_periodically():
    """Update statistics and broadcast to clients"""
    global background_tasks_running
    
    while background_tasks_running:
        try:
            await asyncio.sleep(30)
            
            if not background_tasks_running:
                break
            
            db = await get_database()
            
            # Get current stats or create default
            stats_doc = await db.app_stats.find_one({"id": "global"})
            
            if not stats_doc:
                stats_doc = {
                    "id": "global",
                    "users_protected": 3000,
                    "threats_detected": 847000,
                    "active_threats": 12000,
                    "attacks_blocked": 89000,
                    "real_time_scans": 3000,
                    "countries_covered": 156,
                    "satisfaction_rate": 99.9
                }
            
            # Increment stats
            updates = {
                "threats_detected": stats_doc.get("threats_detected", 847000) + random.randint(10, 100),
                "users_protected": stats_doc.get("users_protected", 3000) + random.randint(1, 5),
                "active_threats": random.randint(10000, 15000),
                "attacks_blocked": stats_doc.get("attacks_blocked", 89000) + random.randint(5, 50),
                "real_time_scans": stats_doc.get("real_time_scans", 3000) + random.randint(10, 50),
                "updated_at": datetime.utcnow().isoformat()
            }
            
            # Update in database
            await db.app_stats.update_one(
                {"id": "global"},
                {"$set": updates},
                upsert=True
            )
            
            # Broadcast to all connected clients
            await ws_manager.broadcast({
                "type": "stats_updated",
                "data": updates
            })
        
        except asyncio.CancelledError:
            print("Stats update task cancelled")
            break
        
        except Exception as e:
            print(f"Error updating stats: {e}")
            traceback.print_exc()
            await asyncio.sleep(5)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "server:app",
        host="0.0.0.0",
        port=8001,
        reload=True,
        log_level="info"
    )
