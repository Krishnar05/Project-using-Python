# SensorReliability AI

**Stochastic Reliability Control for IoT Sensor Networks**

Full-stack control-room analytics platform for the project:
> *"Modelling and Optimization of Reliability in IoT-Based Sensor Networks Using Random Variables, Moment Generating Functions and Statistical Performance Measures"*

## Folder Structure

```text
sensor-reliability-ai/
├── backend/
│   ├── app.py                  # Flask REST API (:5000) with CORS & JSON endpoints
│   ├── db.py                   # SQLite schema & reproducible 672-slot seed generator (seed=42)
│   ├── seed.py                 # Standalone CLI database seed/reset script
│   ├── stats_engine.py         # Python statistics engine (PMF, Moments, MGF, Chernoff, Optimization)
│   ├── requirements.txt
│   └── tests/
│       └── test_stats_engine.py
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js          # Vite dev server (:8081) + /api proxy
    ├── tailwind.config.js
    └── src/
        ├── App.jsx
        ├── api/client.js
        ├── components/
        ├── pages/              # 10 control-room analytics views
        └── utils/export.js     # PNG chart, CSV, and PDF report exporters
```

## Quick Start

### 1. Backend (Flask + SQLite on `:5000`)

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
python seed.py --reset
python app.py
```

Run unit tests:
```bash
pytest -v
```

### 2. Frontend (React + Vite on `:8081`)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:8081` in your browser.
