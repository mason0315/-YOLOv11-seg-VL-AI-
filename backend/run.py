"""
开发环境启动入口
"""
import uvicorn

if __name__ == "__main__":
    print("=" * 50)
    print("  Remote Sensing Detection System - Backend")
    print("=" * 50)
    print()
    print("  Starting...")
    print("  Models will load on first request")
    print()
    print("  API Docs:    http://localhost:8000/docs")
    print("  ReDoc:       http://localhost:8000/redoc")
    print("  Health:      http://localhost:8000/api/health")
    print()

    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info",
    )
