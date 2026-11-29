import { describe, expect, it } from "vitest";
import net from "node:net";
import tls from "node:tls";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { nodeConn } from "@/lib/lead-intel/server/mail/socket.server";

const dec = new TextDecoder();

function listen(server: net.Server): Promise<number> {
  return new Promise((r) => server.listen(0, "127.0.0.1", () => r((server.address() as net.AddressInfo).port)));
}

describe("nodeConn (real sockets)", () => {
  it("connects over plain TCP and reads the greeting", async () => {
    const srv = net.createServer((s) => s.end("* OK hello\r\n"));
    const port = await listen(srv);
    const c = await nodeConn("127.0.0.1", port, "starttls", 5000);
    expect(dec.decode((await c.read())!)).toContain("* OK hello");
    await c.close();
    srv.close();
  });

  it("connects over implicit TLS", async () => {
    const dir = mkdtempSync(join(tmpdir(), "li-tls-"));
    execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
      "-subj", "/CN=localhost", "-keyout", join(dir, "k.pem"), "-out", join(dir, "c.pem")], { stdio: "ignore" });
    const srv = tls.createServer(
      { key: readFileSync(join(dir, "k.pem")), cert: readFileSync(join(dir, "c.pem")) },
      (s) => s.end("* OK tls\r\n"),
    );
    const port = await listen(srv);
    const prev = process.env["NODE_TLS_REJECT_UNAUTHORIZED"];
    process.env["NODE_TLS_REJECT_UNAUTHORIZED"] = "0";
    try {
      const c = await nodeConn("127.0.0.1", port, "tls", 5000);
      expect(dec.decode((await c.read())!)).toContain("* OK tls");
      await c.close();
    } finally {
      if (prev === undefined) delete process.env["NODE_TLS_REJECT_UNAUTHORIZED"];
      else process.env["NODE_TLS_REJECT_UNAUTHORIZED"] = prev;
      srv.close();
    }
  });

  it("reports which stage failed", async () => {
    const srv = net.createServer();
    const port = await listen(srv);
    srv.close();
    await expect(nodeConn("127.0.0.1", port, "tls", 4000)).rejects.toThrow(/TCP connect to 127\.0\.0\.1:\d+ failed/);
  });
});
