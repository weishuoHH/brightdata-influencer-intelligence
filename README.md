# Bright Data · 海外社媒网红营销情报平台

> 一站式 Instagram / TikTok 网红数据批量采集、KOL 量化评分、竞品监测与投放分析平台

## 功能特性

- **数据大屏** — 统计卡片、等级分布饼图、平台占比、五维雷达图、TOP 排行
- **采集任务** — 批量创建采集任务，实时进度追踪，定时增量更新
- **KOL 管理** — 五维量化评分（粉丝质量/互动质量/内容质量/增长趋势/商业价值），S/A/B/C/D 五级评定
- **竞品监测** — 追踪竞品网红投放动态，记录投放内容与预估触达
- **告警中心** — 任务状态变更、异常错误自动告警
- **系统设置** — Bright Data API Key 配置与验证，一键清空数据

## 技术栈

| 层级 | 技术 |
|------|------|
| 后端 | Python FastAPI + SQLAlchemy + SQLite + APScheduler |
| 前端 | React 18 + Vite + TailwindCSS + Recharts + Lucide Icons |
| 数据源 | Bright Data Datasets API |

## 快速开始

### 前置条件

- Python 3.10+
- Node.js 18+
- [Bright Data API Key](https://brightdata.com/)

### 安装与运行

```bash
# 1. 克隆项目
git clone https://github.com/yourusername/brightdata-influencer-intelligence.git
cd brightdata-influencer-intelligence

# 2. 安装后端依赖
pip install -r requirements.txt

# 3. 构建前端
cd frontend
npm install
npm run build
cd ..

# 4. 启动服务
python run.py
```

浏览器打开 **http://localhost:8000**，进入「系统设置」配置 Bright Data API Key 后即可使用。

### 开发模式

前端开发时可另开终端启动 Vite 热更新服务器：

```bash
cd frontend
npm run dev
```

访问 http://localhost:5173 ，API 请求自动代理到后端 http://localhost:8000。

## 项目结构

```bash
├── run.py                    # 统一启动入口
├── requirements.txt          # Python 依赖
├── data/                     # 数据库目录（运行后自动生成，不入库）
│
├── backend/                  # 后端服务
│   ├── main.py               # FastAPI 路由 + 静态文件托管
│   ├── database.py           # 数据库连接管理
│   ├── models.py             # 数据模型（Task/Influencer/Competitor/Alert 等）
│   ├── brightdata.py         # Bright Data API 封装（NDJSON 解析 + 自动重试）
│   ├── kol_scorer.py         # KOL 五维评分算法
│   └── scheduler.py          # APScheduler 定时任务调度
│
└── frontend/                 # 前端页面
    ├── src/
    │   ├── api.js            # axios 请求封装
    │   ├── App.jsx           # 路由配置
    │   ├── index.css         # 全局样式 + TailwindCSS 组件类
    │   └── components/
    │       ├── Layout.jsx        # 侧边栏布局
    │       ├── Dashboard.jsx     # 数据大屏
    │       ├── TaskManager.jsx   # 采集任务管理
    │       ├── KOLList.jsx       # KOL 管理 + 评分详情
    │       ├── Competitor.jsx    # 竞品监测
    │       ├── AlertPanel.jsx    # 告警中心
    │       ├── Settings.jsx      # 系统设置
    │       └── ModalConfirm.jsx  # 通用弹窗组件
    └── dist/                 # 前端构建产物（npm run build 自动生成）
```

## API 文档

启动后访问 http://localhost:8000/docs 查看 Swagger 交互式文档。

### 核心接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/dashboard | 数据大屏统计 |
| POST | /api/tasks | 创建采集任务 |
| GET | /api/influencers | KOL 列表（支持多维筛选、分页、排序） |
| POST | /api/influencers/{id}/rescore | 重新计算 KOL 评分 |
| GET | /api/export/influencers | 导出 CSV / JSON |
| POST | /api/settings/validate-key | 验证 API Key |
| DELETE | /api/clear-all | 清空所有数据 |

## 许可证

MIT License
