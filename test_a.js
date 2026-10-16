const { spawn } = require("child_process");

console.log("🚀 Running Test A: Redis Down in Production should block startup...");

const child = spawn("node", ["index.js"], {
  env: {
    ...process.env,
    NODE_ENV: "production",
    REDIS_PORT: "6378"
  }
});

let output = "";
child.stdout.on("data", (data) => {
  output += data.toString();
});

child.stderr.on("data", (data) => {
  output += data.toString();
});

child.on("exit", (code) => {
  console.log("Subprocess exit code:", code);
  console.log("Subprocess output:\n", output);
  
  if (code === 1 && output.includes("Production startup blocked")) {
    console.log("✅ Test A passed successfully! Startup blocked and exited with 1.");
    process.exit(0);
  } else {
    console.error("❌ Test A failed. Startup was not blocked or exited incorrectly.");
    process.exit(1);
  }
});
