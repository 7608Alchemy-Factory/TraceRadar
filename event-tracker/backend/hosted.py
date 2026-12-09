"""Cloud entry point for the persistent FastAPI service."""

import os
from hmac import compare_digest
from pathlib import Path

from starlette.datastructures import Headers
from starlette.responses import JSONResponse

secret = os.environ.get('TRACERADAR_ORIGIN_SECRET', '').encode()
if len(secret) < 32:
    raise RuntimeError('Set TRACERADAR_ORIGIN_SECRET to a random value of at least 32 bytes.')

state_dir = Path(os.environ.get('TRACERADAR_STATE_DIR', '/var/data'))
if not state_dir.is_absolute() or not state_dir.is_dir():
    raise RuntimeError('Mount the persistent TraceRadar state directory before starting.')
os.environ['DATABASE_PATH'] = str(state_dir / 'tracker.db')
os.environ['TRACERADAR_ENV_PATH'] = str(state_dir / '.env')

from app.main import app as tracker  # noqa: E402


async def app(scope, receive, send):
    if scope['type'] != 'http':
        await tracker(scope, receive, send)
        return

    if scope['method'] == 'GET' and scope['path'] == '/healthz':
        await JSONResponse({'status': 'ok'})(scope, receive, send)
        return

    headers = Headers(scope=scope)
    credentials = headers.getlist('x-traceradar-origin')
    if len(credentials) != 1 or not compare_digest(credentials[0].encode(), secret):
        await JSONResponse({'detail': 'Forbidden'}, status_code=403)(scope, receive, send)
        return

    # Vercel validates the browser Origin before sending its private origin credential.
    # The local same-host check must not compare the frontend hostname with this origin.
    scoped_headers = [pair for pair in scope['headers']
                      if pair[0].lower() not in (b'origin', b'x-traceradar-origin')]
    await tracker({**scope, 'headers': scoped_headers}, receive, send)
