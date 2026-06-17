"""
Bright Data 海外社媒网红营销情报平台 — 统一启动入口
PyCharm 中右键本文件即可运行。
"""
import sys
import os
import uvicorn

# 确保 backend 包可被正确导入
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "backend"))

if __name__ == "__main__":
    uvicorn.run(
        "backend.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
    )
