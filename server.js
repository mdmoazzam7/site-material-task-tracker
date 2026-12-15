// Handles API requests and serves the frontend files
const express = require("express");
const path = require("path");
const db = require("./db");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const PRIORITIES = ["Low", "Medium", "High"];
const STATUSES = ["Pending", "In Progress", "Done"];

// ---------- helpers ----------
const clean = (v) => (typeof v === "string" ? v.trim() : "");
const isNonNegNumber = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
const bad = (res, msg) => res.status(400).json({ error: msg });
const missing = (res, what) => res.status(404).json({ error: `${what} not found` });
const siteExists = (id) => db.prepare("SELECT 1 FROM sites WHERE id = ?").get(id);

// ---------- sites ----------
app.get("/api/sites", (req, res) => {
  const rows = db.prepare(`
    SELECT s.id, s.name, s.location,
      (SELECT COUNT(*) FROM tasks t WHERE t.site_id = s.id AND t.status != 'Done') AS open_tasks,
      (SELECT COUNT(*) FROM materials m WHERE m.site_id = s.id AND m.quantity < m.min_level) AS low_stock
    FROM sites s ORDER BY s.id`).all();
  res.json(rows);
});

app.post("/api/sites", (req, res) => {
  const name = clean(req.body.name);
  const location = clean(req.body.location);
  if (!name || !location) return bad(res, "Site name and location are required");
  const info = db.prepare("INSERT INTO sites (name, location) VALUES (?, ?)").run(name, location);
  res.status(201).json({ id: info.lastInsertRowid, name, location });
});

app.delete("/api/sites/:id", (req, res) => {
  const info = db.prepare("DELETE FROM sites WHERE id = ?").run(req.params.id);
  if (!info.changes) return missing(res, "Site");
  res.status(204).end();
});

// ---------- materials ----------
app.get("/api/sites/:id/materials", (req, res) => {
  const rows = db.prepare(`
    SELECT *, (quantity < min_level) AS low
    FROM materials WHERE site_id = ? ORDER BY name`).all(req.params.id);
  res.json(rows);
});

app.post("/api/sites/:id/materials", (req, res) => {
  if (!siteExists(req.params.id)) return missing(res, "Site");
  const name = clean(req.body.name);
  const unit = clean(req.body.unit);
  const { quantity, min_level } = req.body;
  if (!name || !unit) return bad(res, "Material name and unit are required");
  if (!isNonNegNumber(quantity) || !isNonNegNumber(min_level))
    return bad(res, "Quantity and minimum level must be numbers, zero or more");
  const info = db.prepare(
    "INSERT INTO materials (site_id, name, unit, quantity, min_level) VALUES (?, ?, ?, ?, ?)"
  ).run(req.params.id, name, unit, quantity, min_level);
  res.status(201).json({ id: info.lastInsertRowid });
});

// Update stock levels when items are added or used
app.patch("/api/materials/:id/adjust", (req, res) => {
  const change = req.body.change;
  if (typeof change !== "number" || !Number.isFinite(change) || change === 0)
    return bad(res, "change must be a non-zero number");
  const row = db.prepare("SELECT quantity FROM materials WHERE id = ?").get(req.params.id);
  if (!row) return missing(res, "Material");
  if (row.quantity + change < 0) return bad(res, "Not enough stock for this withdrawal");
  db.prepare("UPDATE materials SET quantity = quantity + ? WHERE id = ?").run(change, req.params.id);
  res.json({ quantity: row.quantity + change });
});

app.delete("/api/materials/:id", (req, res) => {
  const info = db.prepare("DELETE FROM materials WHERE id = ?").run(req.params.id);
  if (!info.changes) return missing(res, "Material");
  res.status(204).end();
});

// ---------- tasks ----------
app.get("/api/sites/:id/tasks", (req, res) => {
  const rows = db.prepare(`
    SELECT * FROM tasks WHERE site_id = ?
    ORDER BY (status = 'Done'),
             CASE priority WHEN 'High' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END,
             due_date`).all(req.params.id);
  res.json(rows);
});

app.post("/api/sites/:id/tasks", (req, res) => {
  if (!siteExists(req.params.id)) return missing(res, "Site");
  const title = clean(req.body.title);
  const priority = req.body.priority || "Medium";
  const due = clean(req.body.due_date) || null;
  if (!title) return bad(res, "Task title is required");
  if (!PRIORITIES.includes(priority)) return bad(res, "Priority must be Low, Medium or High");
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return bad(res, "Due date must look like 2026-12-31");
  const info = db.prepare(
    "INSERT INTO tasks (site_id, title, priority, due_date) VALUES (?, ?, ?, ?)"
  ).run(req.params.id, title, priority, due);
  res.status(201).json({ id: info.lastInsertRowid });
});

app.patch("/api/tasks/:id", (req, res) => {
  const { status } = req.body;
  if (!STATUSES.includes(status)) return bad(res, "Status must be Pending, In Progress or Done");
  const info = db.prepare("UPDATE tasks SET status = ? WHERE id = ?").run(status, req.params.id);
  if (!info.changes) return missing(res, "Task");
  res.json({ status });
});

app.delete("/api/tasks/:id", (req, res) => {
  const info = db.prepare("DELETE FROM tasks WHERE id = ?").run(req.params.id);
  if (!info.changes) return missing(res, "Task");
  res.status(204).end();
});

// Handles errors when no other handler is available
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Site tracker running at http://localhost:${PORT}`));
