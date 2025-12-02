# Node.js gRPC Mock Metrics Server

A tiny Node.js gRPC server that streams fake system metrics, notifications, and heartbeats – a gRPC sibling of your SSE metrics server.

## Features

- `Health` unary RPC
- `GetSystemInfo` unary RPC (returns config & client info)
- `StreamMetrics` server-streaming RPC:
  - Sends `SystemInfo` once on connect
  - Periodic `Metric` events
  - Random `Notification` events
  - Periodic `Heartbeat` events
- Timing knobs via environment variables:
  - `METRICS_INTERVAL_MS` (default `2000`)
  - `NOTIFICATION_PROBABILITY` (default `0.25`)
  - `HEARTBEAT_INTERVAL_MS` (default `15000`)
  - `GRPC_PORT` (default `50051`)

## Quick Start (local or Codespaces)

```bash
npm install
npm start
```

Server listens on:

```text
0.0.0.0:50051
```

## Test with Node client

```bash
npm run client
```

## Test with Postman (gRPC)

1. Open **Postman** → **New** → **gRPC Request**.
2. Set server address to:

   ```text
   localhost:50051
   ```

   (or the forwarded host/port if running in Codespaces).

3. Click **Import .proto** and select `metrics.proto`.
4. Choose a method:

   - `MetricsService / Health` with body:

     ```json
     {}
     ```

   - `MetricsService / GetSystemInfo` with body:

     ```json
     {
       "client_id": "postman-client-1"
     }
     ```

   - `MetricsService / StreamMetrics` with body:

     ```json
     {
       "client_id": "postman-stream-client"
     }
     ```

5. Click **Invoke**:
   - For `Health`/`GetSystemInfo` you get a single response.
   - For `StreamMetrics` you see a live stream of envelopes containing:
     - `system_info`
     - `metric`
     - `notification`
     - `heartbeat`

Stop the stream using the stop/close control in Postman.

## Env knobs

Change behavior by restarting the server with env vars:

```bash
METRICS_INTERVAL_MS=1000 \
NOTIFICATION_PROBABILITY=0.5 \
HEARTBEAT_INTERVAL_MS=5000 \
GRPC_PORT=50051 \
node server.js
```

This only affects timing / frequency, not the gRPC contract.
