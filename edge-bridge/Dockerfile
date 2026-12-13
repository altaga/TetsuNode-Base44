FROM python:3.12-alpine

WORKDIR /app
RUN apk add --no-cache curl
COPY heartbeat.py /app/heartbeat.py

# Read-only bridge: polls host TetsuStark health + /proc, posts to Base44.
# network_mode: host (set in compose) — does not bind any new host ports.
CMD ["python", "-u", "/app/heartbeat.py"]
