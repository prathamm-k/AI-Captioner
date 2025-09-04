from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import httpx
import logging
from typing import Dict, Any

LLAMA_CPP_SERVER_URL = "http://localhost:8000"
FRONTEND_URL = "http://localhost:5173"

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="SmolVLM Vision API Proxy", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/v1/chat/completions")
async def proxy_chat_completions(request: Dict[Any, Any]):
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                f"{LLAMA_CPP_SERVER_URL}/v1/chat/completions",
                json=request,
                headers={"Content-Type": "application/json"}
            )
            return response.json()
            
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Request to model server timed out")
    except httpx.RequestError as e:
        logger.error(f"Request error: {e}")
        raise HTTPException(status_code=502, detail=f"Bad gateway: {str(e)}")
    except Exception as e:
        logger.error(f"Proxy error: {e}")
        raise HTTPException(status_code=500, detail=f"Internal proxy error: {str(e)}")

@app.get("/health")
async def health():
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(f"{LLAMA_CPP_SERVER_URL}/health")
            if response.status_code == 200:
                return {"status": "healthy", "llama_cpp_server": "connected"}
            else:
                return {"status": "degraded", "llama_cpp_server": "disconnected"}
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return {"status": "unhealthy", "error": str(e)}

@app.get("/test")
async def test_proxy():
    """Test the proxy connection"""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(f"{LLAMA_CPP_SERVER_URL}/health")
            return {
                "proxy_status": "ok",
                "llama_cpp_server_status": response.status_code,
                "message": "Proxy is working correctly"
            }
    except Exception as e:
        return {
            "proxy_status": "error",
            "error": str(e),
            "message": "Proxy connection failed"
        }