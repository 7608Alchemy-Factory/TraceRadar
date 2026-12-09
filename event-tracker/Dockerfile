FROM python:3.12-slim
WORKDIR /srv/event-tracker
COPY backend/requirements.lock.txt /tmp/requirements.lock.txt
RUN python -m pip install --no-cache-dir -r /tmp/requirements.lock.txt
COPY backend/app ./backend/app
COPY backend/hosted.py ./backend/hosted.py
COPY fixtures ./fixtures
WORKDIR /srv/event-tracker/backend
CMD ["sh", "-c", "exec python -m uvicorn hosted:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
