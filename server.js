const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

// ---- Env config ----
const METRICS_INTERVAL_MS = parseInt(process.env.METRICS_INTERVAL_MS || "2000", 10);
const NOTIFICATION_PROBABILITY = parseFloat(process.env.NOTIFICATION_PROBABILITY || "0.25");
const HEARTBEAT_INTERVAL_MS = parseInt(process.env.HEARTBEAT_INTERVAL_MS || "15000", 10);
const GRPC_PORT = process.env.GRPC_PORT || "50051";

const services = ["api-gateway", "auth-service", "billing-service", "search-service"];
const regions = ["us-east-1", "us-west-2", "eu-west-1"];

function randomItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomFloat(min, max) {
  return min + Math.random() * (max - min);
}

// ---- Load proto ----
const PROTO_PATH = path.join(__dirname, "metrics.proto");

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const metricsProto = grpc.loadPackageDefinition(packageDefinition).metrics;

// ---- Helpers to build payloads ----

function buildConfig() {
  return {
    metrics_interval_ms: METRICS_INTERVAL_MS,
    notification_probability: NOTIFICATION_PROBABILITY,
    heartbeat_interval_ms: HEARTBEAT_INTERVAL_MS
  };
}

function buildSystemInfo(clientId) {
  return {
    message: "Connected to live metrics stream (gRPC)",
    client_id: clientId,
    config: buildConfig()
  };
}

function buildMetric() {
  const now = new Date().toISOString();
  return {
    timestamp: now,
    service: randomItem(services),
    region: randomItem(regions),
    metrics: {
      cpu_percent: randomFloat(10, 95),
      memory_percent: randomFloat(20, 90),
      request_rate_per_sec: randomFloat(50, 500),
      error_rate_per_sec: randomFloat(0, 5),
      latency_ms_p95: randomFloat(100, 600)
    }
  };
}

function buildNotification() {
  const now = new Date().toISOString();
  const severities = ["info", "warning", "critical"];
  const types = ["deploy", "incident", "scale-up", "scale-down"];

  return {
    timestamp: now,
    severity: randomItem(severities),
    type: randomItem(types),
    message: "Mock notification from gRPC metrics server"
  };
}

function buildHeartbeat() {
  const now = new Date().toISOString();
  return {
    timestamp: now
  };
}

// ---- gRPC method implementations ----

// Unary: Health
function health(call, callback) {
  callback(null, {
    status: "ok",
    time: new Date().toISOString()
  });
}

// Unary: GetSystemInfo
function getSystemInfo(call, callback) {
  const clientId = call.request.client_id || `client-${Date.now()}`;
  const info = buildSystemInfo(clientId);
  callback(null, info);
}

// Server-streaming: StreamMetrics
function streamMetrics(call) {
  const clientId = call.request.client_id || `client-${Date.now()}`;
  let eventId = 1;

  console.log(`Client connected to StreamMetrics: ${clientId}`);

  // Send a SystemInfo envelope first (like SSE's initial system-info event)
  call.write({
    id: String(eventId++),
    system_info: buildSystemInfo(clientId)
  });

  // Set up metrics interval
  const metricsInterval = setInterval(() => {
    // Metric event
    const metric = buildMetric();
    call.write({
      id: String(eventId++),
      metric
    });

    // Maybe notification
    if (Math.random() < NOTIFICATION_PROBABILITY) {
      const notification = buildNotification();
      call.write({
        id: String(eventId++),
        notification
      });
    }
  }, METRICS_INTERVAL_MS);

  // Heartbeat interval
  const heartbeatInterval = setInterval(() => {
    const heartbeat = buildHeartbeat();
    call.write({
      id: String(eventId++),
      heartbeat
    });
  }, HEARTBEAT_INTERVAL_MS);

  // Handle client disconnect
  const cleanup = () => {
    console.log(`Client disconnected from StreamMetrics: ${clientId}`);
    clearInterval(metricsInterval);
    clearInterval(heartbeatInterval);
    call.end();
  };

  call.on("cancelled", cleanup);
  call.on("error", (err) => {
    console.error("Stream error:", err);
    cleanup();
  });
  call.on("end", cleanup);
}

// ---- Start server ----

function main() {
  const server = new grpc.Server();

  server.addService(metricsProto.MetricsService.service, {
    Health: health,
    GetSystemInfo: getSystemInfo,
    StreamMetrics: streamMetrics
  });

  const bindAddr = `0.0.0.0:${GRPC_PORT}`;
  server.bindAsync(bindAddr, grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      console.error("Failed to bind gRPC server:", err);
      process.exit(1);
    }
    console.log(`gRPC Mock Metrics Server listening on ${bindAddr}`);
    console.log("Config:", {
      METRICS_INTERVAL_MS,
      NOTIFICATION_PROBABILITY,
      HEARTBEAT_INTERVAL_MS
    });
    server.start();
  });
}

main();
