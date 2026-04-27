from fastapi import FastAPI

app = FastAPI(title="Stock Agent", version="0.0.1")


@app.get("/api/health")
async def health():
    return {"code": 0, "message": "ok"}
