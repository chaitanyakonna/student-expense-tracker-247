const express = require("express");
const path = require("path");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");

const app = express();
const PORT = process.env.PORT || 3000;
const db = new DatabaseSync(path.join(__dirname, "expense_tracker_247.db"));

db.exec(`
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK(role IN ('student','admin')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  amount REAL NOT NULL CHECK(amount > 0),
  category TEXT NOT NULL,
  expense_date TEXT NOT NULL,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS budgets (
  user_id INTEGER PRIMARY KEY,
  monthly_budget REAL NOT NULL DEFAULT 5000,
  alert_threshold INTEGER NOT NULL DEFAULT 80,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS budget_sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  source_name TEXT NOT NULL,
  amount REAL NOT NULL CHECK(amount >= 0),
  source_date TEXT NOT NULL,
  notes TEXT DEFAULT '',
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
`);

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = String(stored).split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedKey = Buffer.from(key, "hex");
  return storedKey.length === derived.length && crypto.timingSafeEqual(derived, storedKey);
}

function clean(value, max = 200) {
  return String(value ?? "").trim().slice(0, max);
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function seedAdmin() {
  const existing = db.prepare("SELECT id FROM users WHERE role='admin' LIMIT 1").get();
  if (!existing) {
    db.prepare(`
      INSERT INTO users (name, email, password_hash, role)
      VALUES (?, ?, ?, 'admin')
    `).run("System Administrator", "admin@247.local", hashPassword("Admin@247"));
  }
}
seedAdmin();
try { db.exec("ALTER TABLE budgets ADD COLUMN alert_threshold INTEGER NOT NULL DEFAULT 80"); } catch {}


app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expires = Date.now() + 1000 * 60 * 60 * 24 * 7;
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)")
    .run(token, userId, expires);
  return token;
}

function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Login required." });

  const row = db.prepare(`
    SELECT u.id, u.name, u.email, u.role
    FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token=? AND s.expires_at>?
  `).get(token, Date.now());

  if (!row) return res.status(401).json({ error: "Session expired. Please login again." });
  req.user = row;
  req.token = token;
  next();
}

function requireAdmin(req, res, next) {
  if (req.user.role !== "admin") return res.status(403).json({ error: "Admin access required." });
  next();
}

function expenseInput(body) {
  const title = clean(body.title, 100);
  const amount = Number(body.amount);
  const category = clean(body.category, 40);
  const expense_date = clean(body.expense_date, 20);
  const notes = clean(body.notes, 500);

  if (!title || !Number.isFinite(amount) || amount <= 0 || amount > 100000000 ||
      !category || !/^\d{4}-\d{2}-\d{2}$/.test(expense_date)) return null;

  return { title, amount: Math.round(amount * 100) / 100, category, expense_date, notes };
}

app.post("/api/auth/register", (req, res) => {
  const name = clean(req.body.name, 80);
  const email = clean(req.body.email, 120).toLowerCase();
  const password = String(req.body.password || "");

  if (name.length < 2 || !validEmail(email) || password.length < 6) {
    return res.status(400).json({ error: "Use a valid name, email and password of at least 6 characters." });
  }

  try {
    const result = db.prepare(`
      INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'student')
    `).run(name, email, hashPassword(password));

    db.prepare("INSERT INTO budgets (user_id, monthly_budget) VALUES (?,5000)").run(result.lastInsertRowid);

    const token = createSession(result.lastInsertRowid);
    res.status(201).json({
      token,
      user: { id: result.lastInsertRowid, name, email, role: "student" }
    });
  } catch (err) {
    if (String(err.message).includes("UNIQUE")) return res.status(409).json({ error: "Email is already registered." });
    res.status(500).json({ error: "Could not create account." });
  }
});

app.post("/api/auth/login", (req, res) => {
  const email = clean(req.body.email, 120).toLowerCase();
  const password = String(req.body.password || "");
  const user = db.prepare("SELECT * FROM users WHERE email=?").get(email);

  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const token = createSession(user.id);
  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  });
});

app.post("/api/auth/logout", auth, (req, res) => {
  db.prepare("DELETE FROM sessions WHERE token=?").run(req.token);
  res.json({ message: "Logged out." });
});

app.get("/api/auth/me", auth, (req, res) => res.json({ user: req.user }));

app.get("/api/dashboard", auth, (req, res) => {
  const uid = req.user.id;
  const total = db.prepare("SELECT COALESCE(SUM(amount),0) total FROM expenses WHERE user_id=?").get(uid).total;
  const month = db.prepare(`
    SELECT COALESCE(SUM(amount),0) total FROM expenses
    WHERE user_id=? AND strftime('%Y-%m',expense_date)=strftime('%Y-%m','now','localtime')
  `).get(uid).total;
  const count = db.prepare("SELECT COUNT(*) count FROM expenses WHERE user_id=?").get(uid).count;
  const budgetRow = db.prepare("SELECT monthly_budget,alert_threshold FROM budgets WHERE user_id=?").get(uid) || {monthly_budget:5000,alert_threshold:80};
  const budget = budgetRow.monthly_budget;
  const threshold = budgetRow.alert_threshold;
  const sourceTotal = db.prepare("SELECT COALESCE(SUM(amount),0) total FROM budget_sources WHERE user_id=?").get(uid).total;
  const sources = db.prepare("SELECT id,source_name,amount,source_date,notes FROM budget_sources WHERE user_id=? ORDER BY source_date DESC,id DESC").all(uid);
  const percent = budget > 0 ? Math.round(month / budget * 100) : 0;
  const alerts = [];
  if (budget > 0 && percent >= 100) alerts.push({level:"danger",title:"Budget exceeded",message:`You have spent ${percent}% of your monthly budget.`});
  else if (budget > 0 && percent >= 90) alerts.push({level:"warning",title:"Budget almost reached",message:`You have used ${percent}% of your monthly budget.`});
  else if (budget > 0 && percent >= threshold) alerts.push({level:"info",title:"Budget alert",message:`You have used ${percent}% of your monthly budget.`});
  const trend = db.prepare(`SELECT strftime('%Y-%m',expense_date) month, ROUND(SUM(amount),2) total FROM expenses WHERE user_id=? GROUP BY month ORDER BY month DESC LIMIT 6`).all(uid);

  const categories = db.prepare(`
    SELECT category, ROUND(SUM(amount),2) total, COUNT(*) count
    FROM expenses WHERE user_id=? GROUP BY category ORDER BY total DESC
  `).all(uid);

  const recent = db.prepare(`
    SELECT id,title,amount,category,expense_date,notes
    FROM expenses WHERE user_id=? ORDER BY expense_date DESC,id DESC LIMIT 8
  `).all(uid);

  res.json({ total, month, count, budget, threshold, sourceTotal, sources, alerts, percent, trend, categories, recent });
});

app.get("/api/expenses", auth, (req, res) => {
  if (req.user.role === "admin") return res.status(403).json({ error: "Privacy protection: administrators cannot access personal expense records." });
  const rows = db.prepare(`SELECT id,title,amount,category,expense_date,notes,created_at FROM expenses WHERE user_id=? ORDER BY expense_date DESC,id DESC`).all(req.user.id);
  res.json(rows);
});

app.post("/api/expenses", auth, (req, res) => {
  const data = expenseInput(req.body);
  if (!data) return res.status(400).json({ error: "Please enter valid expense details." });

  const result = db.prepare(`
    INSERT INTO expenses (user_id,title,amount,category,expense_date,notes)
    VALUES (?,?,?,?,?,?)
  `).run(req.user.id, data.title, data.amount, data.category, data.expense_date, data.notes);

  res.status(201).json(db.prepare("SELECT * FROM expenses WHERE id=?").get(result.lastInsertRowid));
});

app.put("/api/expenses/:id", auth, (req, res) => {
  const id = Number(req.params.id);
  const data = expenseInput(req.body);
  if (!Number.isInteger(id) || !data) return res.status(400).json({ error: "Invalid expense data." });

  const existing = db.prepare("SELECT * FROM expenses WHERE id=?").get(id);
  if (!existing) return res.status(404).json({ error: "Expense not found." });
  if (req.user.role !== "admin" && existing.user_id !== req.user.id) {
    return res.status(403).json({ error: "You cannot edit this expense." });
  }

  db.prepare(`
    UPDATE expenses SET title=?,amount=?,category=?,expense_date=?,notes=? WHERE id=?
  `).run(data.title,data.amount,data.category,data.expense_date,data.notes,id);

  res.json(db.prepare("SELECT * FROM expenses WHERE id=?").get(id));
});

app.delete("/api/expenses/:id", auth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT * FROM expenses WHERE id=?").get(id);
  if (!existing) return res.status(404).json({ error: "Expense not found." });
  if (req.user.role !== "admin" && existing.user_id !== req.user.id) {
    return res.status(403).json({ error: "You cannot delete this expense." });
  }

  db.prepare("DELETE FROM expenses WHERE id=?").run(id);
  res.json({ message: "Expense deleted." });
});

app.put("/api/budget", auth, (req, res) => {
  const budget = Number(req.body.monthly_budget);
  const threshold = Number(req.body.alert_threshold ?? 80);
  if (!Number.isFinite(budget) || budget < 0 || budget > 100000000 || !Number.isInteger(threshold) || threshold < 50 || threshold > 100) {
    return res.status(400).json({ error: "Enter a valid budget and alert threshold between 50% and 100%." });
  }
  db.prepare(`
    INSERT INTO budgets(user_id,monthly_budget,alert_threshold) VALUES(?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET monthly_budget=excluded.monthly_budget,alert_threshold=excluded.alert_threshold
  `).run(req.user.id, Math.round(budget * 100) / 100, threshold);

  res.json({ monthly_budget: budget, alert_threshold: threshold });
});

app.get("/api/budget-sources", auth, (req, res) => {
  const rows = db.prepare("SELECT id,source_name,amount,source_date,notes FROM budget_sources WHERE user_id=? ORDER BY source_date DESC,id DESC").all(req.user.id);
  res.json(rows);
});

app.post("/api/budget-sources", auth, (req, res) => {
  const source_name = clean(req.body.source_name, 80);
  const amount = Number(req.body.amount);
  const source_date = clean(req.body.source_date, 20);
  const notes = clean(req.body.notes, 300);
  if (!source_name || !Number.isFinite(amount) || amount < 0 || amount > 100000000 || !/^\d{4}-\d{2}-\d{2}$/.test(source_date)) return res.status(400).json({error:"Enter valid budget source details."});
  const r = db.prepare("INSERT INTO budget_sources(user_id,source_name,amount,source_date,notes) VALUES(?,?,?,?,?)").run(req.user.id, Math.round(amount*100)/100, source_date, notes);
  res.status(201).json(db.prepare("SELECT id,source_name,amount,source_date,notes FROM budget_sources WHERE id=?").get(r.lastInsertRowid));
});

app.delete("/api/budget-sources/:id", auth, (req, res) => {
  const id=Number(req.params.id); if(!Number.isInteger(id)) return res.status(400).json({error:"Invalid source."});
  db.prepare("DELETE FROM budget_sources WHERE id=? AND user_id=?").run(id, req.user.id);
  res.json({message:"Budget source deleted."});
});

app.get("/api/admin/overview", auth, requireAdmin, (req, res) => {
  const students = db.prepare("SELECT COUNT(*) count FROM users WHERE role='student'").get().count;
  const users = db.prepare("SELECT COUNT(*) count FROM users").get().count;
  const recent = db.prepare("SELECT COUNT(*) count FROM users WHERE created_at >= datetime('now','-30 day')").get().count;
  res.json({ students, users, recentRegistrations: recent, privacy: "Personal financial data is hidden from administrators." });
});

app.get("/api/admin/users", auth, requireAdmin, (req, res) => {
  const rows = db.prepare("SELECT id,name,email,role,created_at FROM users ORDER BY created_at DESC").all();
  res.json(rows);
});

app.delete("/api/admin/users/:id", auth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const user = db.prepare("SELECT id,role FROM users WHERE id=?").get(id);
  if (!user || user.role === "admin") return res.status(400).json({ error: "That account cannot be deleted." });
  db.prepare("DELETE FROM users WHERE id=?").run(id);
  res.json({ message: "Student account deleted." });
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, () => {
  console.log(`Student Expense Tracker 24/7 running at http://localhost:${PORT}`);
  console.log(`Demo admin: admin@247.local / Admin@247`);
});