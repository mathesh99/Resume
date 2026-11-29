const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = Number(process.env.PORT) || 8000;
const ROOT = __dirname;
const RESUME_DATA_FILE = path.join(ROOT, "resume-data.js");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf"
};

const sendJson = (res, statusCode, payload) => {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
};

const handleSaveResumeData = (req, res) => {
  let rawBody = "";
  let tooLarge = false;

  req.on("data", (chunk) => {
    rawBody += chunk;
    if (rawBody.length > 10 * 1024 * 1024) {
      tooLarge = true;
      req.destroy();
    }
  });

  req.on("end", () => {
    if (tooLarge) return sendJson(res, 413, { error: "Payload too large" });
    try {
      const parsed = JSON.parse(rawBody);
      const content = parsed && typeof parsed.content === "string" ? parsed.content : "";
      if (!content.includes("const resumeData =") || !content.includes("window.resumeData = resumeData;")) {
        return sendJson(res, 400, { error: "Invalid resume-data.js payload" });
      }
      fs.writeFileSync(RESUME_DATA_FILE, content, "utf8");
      return sendJson(res, 200, { ok: true, savedAt: Date.now() });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || "Failed to parse save payload" });
    }
  });
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (req.method === "POST" && urlPath === "/api/save-resume-data") {
    return handleSaveResumeData(req, res);
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405);
    return res.end("Method Not Allowed");
  }

  let targetRel = urlPath === "/" ? "index.html" : urlPath === "/admin" ? "admin.html" : urlPath.replace(/^\/+/, "");
  const resolved = path.resolve(ROOT, targetRel);
  if (!resolved.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    res.writeHead(404);
    return res.end("Not Found");
  }

  const ext = path.extname(resolved).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    "Cache-Control": "no-store"
  });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(resolved).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Portfolio & Admin local server running at http://localhost:${PORT}`);
  console.log(`Admin dashboard: http://localhost:${PORT}/admin`);
});
