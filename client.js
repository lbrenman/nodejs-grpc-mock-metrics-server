const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

const PROTO_PATH = path.join(__dirname, "metrics.proto");

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const metricsProto = grpc.loadPackageDefinition(packageDefinition).metrics;

const target = process.env.GRPC_TARGET || "localhost:50051";
const client = new metricsProto.MetricsService(target, grpc.credentials.createInsecure());

function runHealthCheck() {
  client.Health({}, (err, res) => {
    if (err) {
      console.error("Health error:", err);
    } else {
      console.log("Health:", res);
    }
  });
}

function runStream() {
  const call = client.StreamMetrics({ client_id: "postman-client" });

  call.on("data", (envelope) => {
    console.log("Received envelope:", JSON.stringify(envelope, null, 2));
  });

  call.on("end", () => {
    console.log("Stream ended");
  });

  call.on("error", (err) => {
    console.error("Stream error:", err);
  });
}

if (require.main === module) {
  runHealthCheck();
  runStream();
}
