const { spawn } = require("child_process");
const http = require("http");

// Port to run test server
const PORT = 3001;

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Simple fetch function using node's http module
function fetchUrl(url, method = "GET", body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      method,
      headers: {
        "Content-Type": "application/json",
      },
    };

    const req = http.request(url, options, (res) => {
      let data = "";
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () => {
        try {
          const parsed = data ? JSON.parse(data) : null;
          resolve({ status: res.statusCode, body: parsed, raw: data });
        } catch (e) {
          resolve({ status: res.statusCode, body: null, raw: data });
        }
      });
    });

    req.on("error", (err) => {
      reject(err);
    });

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  console.log("Starting Next.js development server on port " + PORT + "...");
  const devServer = spawn("npx", ["next", "dev", "-p", String(PORT)], {
    shell: true,
    env: { ...process.env, PORT: String(PORT), NODE_ENV: "development" },
  });

  devServer.stdout.on("data", (data) => {
    // console.log(`[Next.js]: ${data}`);
  });

  devServer.stderr.on("data", (data) => {
    console.error(`[Next.js Error]: ${data}`);
  });

  // Wait 10 seconds for the dev server to start
  console.log("Waiting 10s for server compilation...");
  await wait(10000);

  const testEndpoints = [
    { name: "Dashboard", url: `http://localhost:${PORT}/api/dashboard`, method: "GET" },
    { name: "Transactions List", url: `http://localhost:${PORT}/api/transactions?page=1&limit=5`, method: "GET" },
    { name: "Create Transaction", url: `http://localhost:${PORT}/api/transactions`, method: "POST", body: { name: "Test Item", amount: 45.50, type: "expense", date: "2026-07-11", category: "Shopping" } },
    { name: "Budgets List", url: `http://localhost:${PORT}/api/budgets`, method: "GET" },
    { name: "Create Budget Limit", url: `http://localhost:${PORT}/api/budgets`, method: "POST", body: { category: "Shopping", limitAmount: 500 } },
    { name: "Documents Folders", url: `http://localhost:${PORT}/api/documents`, method: "GET" },
    { name: "Accounts Linked", url: `http://localhost:${PORT}/api/accounts`, method: "GET" },
    { name: "Create Account", url: `http://localhost:${PORT}/api/accounts`, method: "POST", body: { name: "Secondary Checking", bank: "Chase Bank", type: "checking", balance: 500 } },
    { name: "Analytics Trends", url: `http://localhost:${PORT}/api/analytics`, method: "GET" },
    { name: "AI Chat History", url: `http://localhost:${PORT}/api/finance-ai/chat`, method: "GET" },
    { name: "AI Send Message", url: `http://localhost:${PORT}/api/finance-ai/chat`, method: "POST", body: { message: "How do I save money?" } },
    { name: "Notifications List", url: `http://localhost:${PORT}/api/notifications`, method: "GET" },
  ];

  let passed = true;

  for (const test of testEndpoints) {
    try {
      console.log(`\nTesting [${test.method}] ${test.name}...`);
      const res = await fetchUrl(test.url, test.method, test.body);
      console.log(`Status: ${res.status}`);
      if (res.status === 200) {
        console.log(`SUCCESS: Endpoint returned valid response.`);
        // Print snippet of result
        console.log(`Response Snippet: ${JSON.stringify(res.body).substring(0, 120)}...`);
      } else {
        console.error(`FAILED: Returned status code ${res.status}`);
        passed = false;
      }
    } catch (e) {
      console.error(`ERROR querying ${test.name}:`, e.message);
      passed = false;
    }
  }

  // Shut down Next.js dev server
  console.log("\nStopping dev server...");
  devServer.kill();

  await wait(2000);

  if (passed) {
    console.log("\n=============================");
    console.log("ALL BACKEND ENDPOINTS PASSED!");
    console.log("=============================");
    process.exit(0);
  } else {
    console.error("\n=============================");
    console.error("SOME ENDPOINT TESTS FAILED.");
    console.log("=============================");
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Unexpected test failure:", err);
  process.exit(1);
});
