# Deploy TraceRadar with Vercel and a persistent backend

Deploy the Vite app to Vercel and run one FastAPI instance with a persistent disk on a separate host. Vercel routes browser requests from `/api` to the backend. The hosted workspace is shared by everyone who has the same login.

## FastAPI host

- Use the repository's `deploy/vercel` branch, the `event-tracker` Docker build context and `event-tracker/Dockerfile`. If the host has a Root Directory field, set it to `event-tracker` and use `./Dockerfile` and `.` as the relative Dockerfile and context.
- Mount a persistent disk at `/var/data` and run exactly one instance with one Uvicorn worker. Use `/healthz` for the host's unauthenticated health check, and allow HTTPS access at the backend URL.
- Set `TRACERADAR_ORIGIN_SECRET` to a random hexadecimal value of at least 32 characters. Set `TRACERADAR_SECRETS_KEY` to 32 random bytes encoded as standard Base64. Keep both in the host's secret settings. `TRACERADAR_STATE_DIR` defaults to `/var/data`.
- The hosted instance initializes a new SQLite database and puts UI-saved model and search settings on the same disk. Configure the hosted model through Model settings after signing in. Model credentials may also be set on the backend with `QWEN_BASE_URL`, `QWEN_API_KEY` and `QWEN_MODEL`. Values supplied by the host take precedence on restart. Set search credentials on the backend or through Model settings. Keep model and search keys out of Vercel and Git.
- On Render, choose Docker Web Service on a paid instance with a persistent disk. A free service can sleep and cannot attach a disk. [Render persistent disks](https://render.com/docs/disks)

## Vercel project

- Import the same repository as a Vite project with Root Directory `event-tracker/frontend`. Enable **Include source files outside the Root Directory** because the build reads the topic examples from `event-tracker/docs`.
- Deploy `deploy/vercel` as a preview until both services pass verification. The branch contains `vercel.json` and a routing middleware entry point.
- Set `TRACERADAR_API_ORIGIN` to the backend's HTTPS origin, with no path. Set `TRACERADAR_ORIGIN_SECRET` to the same value configured on the backend and `TRACERADAR_PASSWORD` to a separate, randomly generated password of at least 24 characters. Set those variables for Preview before deploying. Add them separately to Production when ready.
- Open the Vercel deployment URL and sign in with username `traceradar` and the password set in Vercel. The project may also require your Vercel account on a protected preview. Keep the password inside the team.

## Verify before going live

- The backend's `/healthz` should return HTTP 200. An unauthenticated direct request to the backend's `/api/topics` should return HTTP 403.
- Through Vercel, confirm the browser prompts for the workspace login, then verify the workspace loads. With the hosted model configured, create a test topic, run a check and verify the result. Schedule a future check, close the browser and check that the run completes. Restart the backend and verify the topic and result are still present on the persistent disk.
- The Vercel preview and hosted backend are separate from the local SQLite database. Plan and authorize a separate migration if you need existing local topics or history in the cloud.
