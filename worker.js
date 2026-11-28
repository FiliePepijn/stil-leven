import { DurableObject } from "cloudflare:workers";

const PER_PAINTING = 20;   // flowers needed to finish one painting
const MAX_IMG = 120000;    // max length of a flower data URL
const WALL_SHOWN = 12;     // finished paintings sent to the gallery wall

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export class Bouquet extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS flowers(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        painting INTEGER NOT NULL,
        img TEXT NOT NULL,
        at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS flowers_painting ON flowers(painting);
      CREATE TABLE IF NOT EXISTS paintings(
        n INTEGER PRIMARY KEY,
        finished_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS meta(
        k TEXT PRIMARY KEY,
        v INTEGER NOT NULL
      );
    `);
  }

  version() {
    return this.sql.exec(`SELECT v FROM meta WHERE k='version'`).toArray()[0]?.v ?? 0;
  }

  wallCount() {
    return this.sql.exec(`SELECT COALESCE(MAX(n),0) AS n FROM paintings`).one().n;
  }

  flowersOf(n) {
    return this.sql
      .exec(`SELECT img FROM flowers WHERE painting=? ORDER BY id`, n)
      .toArray()
      .map((r) => ({ img: r.img }));
  }

  state() {
    const wallCount = this.wallCount();
    const wall = this.sql
      .exec(`SELECT n, finished_at FROM paintings ORDER BY n DESC LIMIT ?`, WALL_SHOWN)
      .toArray()
      .reverse()
      .map((p) => ({ n: p.n, finishedAt: p.finished_at, flowers: this.flowersOf(p.n) }));
    return {
      version: this.version(),
      wallCount,
      current: this.flowersOf(wallCount + 1),
      wall,
    };
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/api/state" && request.method === "GET") {
      const v = this.version();
      if (url.searchParams.get("v") === String(v)) return json({ version: v, unchanged: true });
      return json(this.state());
    }

    if (url.pathname === "/api/flowers" && request.method === "POST") {
      let img;
      try {
        img = (await request.json()).img;
      } catch {
        return json({ error: "bad json" }, 400);
      }
      if (typeof img !== "string" || !img.startsWith("data:image/png;base64,") || img.length > MAX_IMG) {
        return json({ error: "bad image" }, 400);
      }

      const now = Date.now();
      const painting = this.wallCount() + 1;
      this.sql.exec(`INSERT INTO flowers(painting, img, at) VALUES (?,?,?)`, painting, img, now);

      const count = this.sql
        .exec(`SELECT COUNT(*) AS c FROM flowers WHERE painting=?`, painting)
        .one().c;
      const completed = count >= PER_PAINTING;
      if (completed) {
        this.sql.exec(`INSERT INTO paintings(n, finished_at) VALUES (?,?)`, painting, now);
      }
      this.sql.exec(
        `INSERT INTO meta(k,v) VALUES('version',1) ON CONFLICT(k) DO UPDATE SET v=v+1`
      );
      return json({ ...this.state(), completed });
    }

    return json({ error: "not found" }, 404);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      // One shared bouquet for everyone.
      return env.BOUQUET.get(env.BOUQUET.idFromName("main")).fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
};
