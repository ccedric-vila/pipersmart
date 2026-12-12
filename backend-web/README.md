---
title: PiperSmart Backend Web
emoji: 🧠
colorFrom: green
colorTo: gray
sdk: docker
pinned: false
---

Backend API for PiperSmart (Docker Space).

## Bunga prediction setup

The web backend runs `utils/predict_bunga_web_cpu.py` with the Python
dependencies in `requirements.txt` and the model at
`ml_models/bunga/train/weights/best.pt`. The Docker image installs the Python
requirements and includes this model.

For local development, the route honors `PYTHON_EXE`; otherwise it uses
`backend-web/.venv` if present, then the shared `backend/.venv`, and finally
`python` from `PATH`. Set `BUNGA_MODEL_PATH` to override the bundled model
location when needed. Start the local web backend with `npm start` from this
directory.
