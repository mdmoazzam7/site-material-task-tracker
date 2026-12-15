// Sets up the database tables and adds sample data when first started.
const Database = require("better-sqlite3");
const path = require("path");

const db = new Database(path.join(__dirname, "site_tracker.db"));
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS sites (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  name      TEXT NOT NULL,
  location  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS materials (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  site_id    INTEGER NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  unit       TEXT NOT NULL,
  quantity   REAL NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  min_level  REAL NOT NULL DEFAULT 0 CHECK (min_level >= 0)
);

CREATE TABLE IF NOT EXISTS tasks (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  site_id   INTEGER NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  title     TEXT NOT NULL,
  priority  TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low','Medium','High')),
  status    TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','In Progress','Done')),
  due_date  TEXT
);
`);

// Adds some sample records to get the app started.
if (db.prepare("SELECT COUNT(*) AS n FROM sites").get().n === 0) {
  const addSite = db.prepare("INSERT INTO sites (name, location) VALUES (?, ?)");
  const addMat = db.prepare("INSERT INTO materials (site_id, name, unit, quantity, min_level) VALUES (?, ?, ?, ?, ?)");
  const addTask = db.prepare("INSERT INTO tasks (site_id, title, priority, status, due_date) VALUES (?, ?, ?, ?, ?)");

  const seed = db.transaction(() => {
    const a = addSite.run("Metro Viaduct Pier P-14", "Kolkata").lastInsertRowid;
    addMat.run(a, "Cement (OPC 53)", "bags", 120, 200);
    addMat.run(a, "TMT Steel Rebar 16mm", "tonnes", 18, 10);
    addMat.run(a, "River Sand", "cubic m", 40, 25);
    addTask.run(a, "Pour concrete for pier cap", "High", "In Progress", "2026-12-20");
    addTask.run(a, "Inspect rebar cage alignment", "Medium", "Pending", "2026-12-18");
    addTask.run(a, "Submit weekly progress report", "Low", "Done", "2026-12-12");

    const b = addSite.run("Warehouse Block C", "Howrah").lastInsertRowid;
    addMat.run(b, "Bricks", "pieces", 5000, 8000);
    addMat.run(b, "Steel Roof Sheets", "sheets", 60, 30);
    addTask.run(b, "Excavate foundation trench", "High", "Pending", "2026-12-22");
  });
  seed();
}

module.exports = db;
