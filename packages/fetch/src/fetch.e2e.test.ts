import * as fs from "node:fs";
import * as http from "node:http";
import * as https from "node:https";
import * as os from "node:os";
import * as path from "node:path";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { fetchwithRequestOptions } from "./fetch.js";

const servers: (http.Server | https.Server)[] = [];

async function listen(server: http.Server | https.Server): Promise<string> {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  servers.push(server);
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Expected a TCP listener");
  }
  const protocol = server instanceof https.Server ? "https" : "http";
  return `${protocol}://localhost:${address.port}`;
}

afterEach(async () => {
  for (const server of servers.splice(0)) {
    const closed = once(server, "close");
    server.close();
    await closed;
  }
});

function generateCertificate(tempDir: string, name: string) {
  const certPath = path.join(tempDir, `${name}.crt`);
  const keyPath = path.join(tempDir, `${name}.key`);
  const configPath = path.join(tempDir, `${name}.conf`);
  const configContent = `
[req]
distinguished_name = req_distinguished_name
prompt = no

[req_distinguished_name]
CN = ${name}

[v3_req]
keyUsage = keyEncipherment, dataEncipherment
extendedKeyUsage = serverAuth
subjectAltName = DNS:localhost, IP:127.0.0.1
`;
  fs.writeFileSync(configPath, configContent);
  execFileSync(
    "openssl",
    [
      "req",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-x509",
      "-keyout",
      keyPath,
      "-out",
      certPath,
      "-days",
      "1",
      "-config",
      configPath,
      "-extensions",
      "v3_req",
    ],
    { stdio: "pipe" },
  );
  return { certPath, keyPath };
}

function startHttpServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url!, "http://localhost");

    if (url.pathname === "/json") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          message: "Hello from HTTP server",
          method: req.method,
        }),
      );
    } else if (url.pathname === "/headers") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ headers: req.headers }));
    } else if (url.pathname === "/body") {
      let body = "";
      req.on("data", (chunk) => {
        body += chunk.toString();
      });
      req.on("end", () => {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ body, headers: req.headers }));
      });
    } else if (url.pathname === "/status/404") {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not Found");
    } else if (url.pathname === "/disconnect") {
      req.socket.destroy();
    } else {
      res.writeHead(404);
      res.end("Not Found");
    }
  });

  return listen(server);
}

function startHttpsServer(certPath: string, keyPath: string) {
  const server = https.createServer(
    {
      cert: fs.readFileSync(certPath),
      key: fs.readFileSync(keyPath),
    },
    (_req, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({ message: "Hello from HTTPS server", secure: true }),
      );
    },
  );
  return listen(server);
}

describe("fetchwithRequestOptions E2E tests", () => {
  describe("HTTP requests", () => {
    test("should make basic HTTP GET request", async () => {
      const baseUrl = await startHttpServer();

      const response = await fetchwithRequestOptions(`${baseUrl}/json`);

      expect(response.status).toBe(200);
      const data = (await response.json()) as {
        message: string;
        method: string;
      };
      expect(data).toEqual({
        message: "Hello from HTTP server",
        method: "GET",
      });
    });

    test("should make HTTP POST request with body", async () => {
      const baseUrl = await startHttpServer();

      const response = await fetchwithRequestOptions(`${baseUrl}/json`, {
        method: "POST",
        body: JSON.stringify({ test: "data" }),
        headers: { "Content-Type": "application/json" },
      });

      expect(response.status).toBe(200);
      const data = (await response.json()) as {
        message: string;
        method: string;
      };
      expect(data.method).toBe("POST");
    });

    test("should handle custom headers", async () => {
      const baseUrl = await startHttpServer();

      const response = await fetchwithRequestOptions(`${baseUrl}/headers`, {
        headers: { "X-Custom-Header": "test-value" },
      });

      const data = (await response.json()) as {
        headers: Record<string, string>;
      };
      expect(data.headers["x-custom-header"]).toBe("test-value");
    });

    test("should handle error responses", async () => {
      const baseUrl = await startHttpServer();

      const response = await fetchwithRequestOptions(`${baseUrl}/status/404`);

      expect(response.status).toBe(404);
      expect(response.ok).toBe(false);
    });
  });

  describe("Request options integration", () => {
    test("should merge extra body properties", async () => {
      const baseUrl = await startHttpServer();

      const response = await fetchwithRequestOptions(
        `${baseUrl}/body`,
        {
          method: "POST",
          body: JSON.stringify({ original: "data" }),
          headers: { "Content-Type": "application/json" },
        },
        {
          extraBodyProperties: { extra: "property" },
        },
      );

      expect(response.status).toBe(200);
      const data = (await response.json()) as {
        body: string;
        headers: Record<string, string>;
      };
      const body = JSON.parse(data.body);
      expect(body).toEqual({ original: "data", extra: "property" });
    });

    test("should handle RequestOptions headers", async () => {
      const baseUrl = await startHttpServer();

      const response = await fetchwithRequestOptions(
        `${baseUrl}/headers`,
        {},
        {
          headers: { "X-Request-Options-Header": "from-request-options" },
        },
      );

      const data = (await response.json()) as {
        headers: Record<string, string>;
      };
      expect(data.headers["x-request-options-header"]).toBe(
        "from-request-options",
      );
    });

    test("should merge headers from init and requestOptions", async () => {
      const baseUrl = await startHttpServer();

      const response = await fetchwithRequestOptions(
        `${baseUrl}/headers`,
        {
          headers: { "X-Init-Header": "from-init" },
        },
        {
          headers: { "X-Request-Options-Header": "from-request-options" },
        },
      );

      const data = (await response.json()) as {
        headers: Record<string, string>;
      };
      expect(data.headers["x-init-header"]).toBe("from-init");
      expect(data.headers["x-request-options-header"]).toBe(
        "from-request-options",
      );
    });
  });

  describe("Certificate handling", () => {
    let tempDir: string;
    let serverCerts: ReturnType<typeof generateCertificate>;

    beforeAll(() => {
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "fetch-e2e-test-"));
      serverCerts = generateCertificate(tempDir, "localhost");
    });

    afterAll(() => {
      if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
    });

    test("should REJECT self-signed certificates when SSL verification is enabled", async () => {
      const baseUrl = await startHttpsServer(
        serverCerts.certPath,
        serverCerts.keyPath,
      );

      // This simulates the customer's "unable to get local issuer certificate" error
      await expect(
        fetchwithRequestOptions(
          `${baseUrl}/secure`,
          {},
          { verifySsl: true }, // No custom CA provided
        ),
      ).rejects.toMatchObject({ code: "DEPTH_ZERO_SELF_SIGNED_CERT" });
    });

    test("should ACCEPT self-signed certificates when SSL verification is disabled", async () => {
      const baseUrl = await startHttpsServer(
        serverCerts.certPath,
        serverCerts.keyPath,
      );

      const response = await fetchwithRequestOptions(
        `${baseUrl}/secure`,
        {},
        { verifySsl: false },
      );

      expect(response.status).toBe(200);
      const data = (await response.json()) as {
        message: string;
        secure: boolean;
      };
      expect(data.secure).toBe(true);
    });

    test("should ACCEPT self-signed certificates with custom CA bundle", async () => {
      const baseUrl = await startHttpsServer(
        serverCerts.certPath,
        serverCerts.keyPath,
      );

      const response = await fetchwithRequestOptions(
        `${baseUrl}/secure`,
        {},
        {
          caBundlePath: serverCerts.certPath,
          verifySsl: true,
        },
      );

      expect(response.status).toBe(200);
      const data = (await response.json()) as {
        message: string;
        secure: boolean;
      };
      expect(data.secure).toBe(true);
    });

    test("should REJECT certificates when provided WRONG CA bundle", async () => {
      const wrongCaCerts = generateCertificate(tempDir, "wrong-ca");
      const baseUrl = await startHttpsServer(
        serverCerts.certPath,
        serverCerts.keyPath,
      );

      // This should fail because the wrong CA can't validate our server certificate
      await expect(
        fetchwithRequestOptions(
          `${baseUrl}/secure`,
          {},
          {
            caBundlePath: wrongCaCerts.certPath,
            verifySsl: true,
          },
        ),
      ).rejects.toMatchObject({ code: "DEPTH_ZERO_SELF_SIGNED_CERT" });
    });

    test("should REJECT certificates when CA bundle file is corrupted", async () => {
      // Create a corrupted/invalid certificate file
      const corruptedCaPath = path.join(tempDir, "corrupted-ca.pem");
      const corruptedContent = `-----BEGIN CERTIFICATE-----
This is not a valid certificate content
Just some random text that looks like a cert
-----END CERTIFICATE-----`;

      fs.writeFileSync(corruptedCaPath, corruptedContent);

      const baseUrl = await startHttpsServer(
        serverCerts.certPath,
        serverCerts.keyPath,
      );

      // This should fail because the corrupted CA file can't be parsed
      await expect(
        fetchwithRequestOptions(
          `${baseUrl}/secure`,
          {},
          {
            caBundlePath: corruptedCaPath,
            verifySsl: true,
          },
        ),
      ).rejects.toMatchObject({ code: "DEPTH_ZERO_SELF_SIGNED_CERT" });
    });

    test("should REJECT certificates when CA bundle file does not exist", async () => {
      const nonExistentCaPath = path.join(tempDir, "does-not-exist.pem");

      const baseUrl = await startHttpsServer(
        serverCerts.certPath,
        serverCerts.keyPath,
      );

      // This should handle the missing file gracefully but still fail cert validation
      await expect(
        fetchwithRequestOptions(
          `${baseUrl}/secure`,
          {},
          {
            caBundlePath: nonExistentCaPath,
            verifySsl: true,
          },
        ),
      ).rejects.toMatchObject({ code: "DEPTH_ZERO_SELF_SIGNED_CERT" });
    });
  });

  describe("Error handling", () => {
    test("should handle network errors gracefully", async () => {
      const baseUrl = await startHttpServer();
      await expect(
        fetchwithRequestOptions(`${baseUrl}/disconnect`),
      ).rejects.toMatchObject({
        code: "ECONNRESET",
      });
    });

    test("should handle malformed URLs", async () => {
      await expect(
        fetchwithRequestOptions("not-a-valid-url"),
      ).rejects.toThrow();
    });
  });
});
