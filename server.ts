import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || "mische-secret-key-123";
const DB_FILE = path.join(process.cwd(), "db.json");

// Initialize DB if not exists
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify({
    users: [],
    modules: [],
    lectures: [],
    attendance: [],
    enrollments: [],
    passwordRequests: [],
    notifications: []
  }, null, 2));
}

const readDB = () => {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const initialData = {
        users: [],
        modules: [],
        lectures: [],
        attendance: [],
        enrollments: [],
        passwordRequests: [],
        notifications: []
      };
      fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));
      return initialData;
    }
    const content = fs.readFileSync(DB_FILE, "utf-8");
    if (!content.trim()) {
      throw new Error("Empty database file");
    }
    const data = JSON.parse(content);
    return {
      users: data.users || [],
      modules: data.modules || [],
      lectures: data.lectures || [],
      attendance: data.attendance || [],
      enrollments: data.enrollments || [],
      passwordRequests: data.passwordRequests || [],
      notifications: data.notifications || []
    };
  } catch (error) {
    console.error("Error reading database:", error);
    return {
      users: [],
      modules: [],
      lectures: [],
      attendance: [],
      enrollments: [],
      passwordRequests: []
    };
  }
};

const writeDB = (data: any) => {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error("Error writing database:", error);
  }
};

app.use(cors());
app.use(express.json());

// Auth Middleware
const authenticateToken = (req: any, res: any, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.sendStatus(401);

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

// --- API Routes ---

// Auth
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  const db = readDB();
  const user = db.users.find((u: any) => u.email === email);

  if (!user) return res.status(400).json({ message: "User not found" });

  const validPassword = await bcrypt.compare(password, user.password);
  if (!validPassword) return res.status(400).json({ message: "Invalid password" });

  const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name, studentId: user.studentId }, JWT_SECRET);
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, studentId: user.studentId } });
});

// Forgot Password Request
app.post("/api/forgot-password", (req, res) => {
  const { email } = req.body;
  const db = readDB();
  const user = db.users.find((u: any) => u.email === email);
  if (!user) return res.status(404).json({ message: "User not found" });

  const request = {
    id: Date.now().toString(),
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    userRole: user.role,
    status: "pending",
    timestamp: new Date().toISOString()
  };
  
  // Prevent duplicate pending requests
  const existing = db.passwordRequests.find((r: any) => r.userId === user.id && r.status === "pending");
  if (existing) return res.json({ message: "Request already pending" });

  db.passwordRequests.push(request);
  writeDB(db);
  res.json({ message: "Reset request sent to admin" });
});

// Admin: Get Password Requests
app.get("/api/admin/password-requests", authenticateToken, (req: any, res) => {
  if (req.user.role !== "admin") return res.sendStatus(403);
  const db = readDB();
  res.json(db.passwordRequests.filter((r: any) => r.status === "pending"));
});

// Admin: Reset Password
app.post("/api/admin/reset-password", authenticateToken, async (req: any, res) => {
  if (req.user.role !== "admin") return res.sendStatus(403);
  const { userId, newPassword, requestId } = req.body;
  const db = readDB();
  
  const userIndex = db.users.findIndex((u: any) => u.id === userId);
  if (userIndex === -1) return res.status(404).json({ message: "User not found" });

  const hashedPassword = await bcrypt.hash(newPassword, 10);
  db.users[userIndex].password = hashedPassword;

  if (requestId) {
    const requestIndex = db.passwordRequests.findIndex((r: any) => r.id === requestId);
    if (requestIndex !== -1) {
      db.passwordRequests[requestIndex].status = "completed";
    }
  }

  writeDB(db);
  res.json({ message: "Password reset successfully" });
});

// Admin: Create User
app.post("/api/admin/users", authenticateToken, async (req: any, res) => {
  if (req.user.role !== "admin") return res.sendStatus(403);
  const { name, email, password, role, studentId } = req.body;
  const db = readDB();

  if (db.users.find((u: any) => u.email === email)) {
    return res.status(400).json({ message: "User already exists" });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const newUser = { 
    id: Date.now().toString(), 
    name, 
    email, 
    password: hashedPassword, 
    role,
    studentId: role === "student" ? studentId : undefined
  };
  db.users.push(newUser);
  writeDB(db);

  res.status(201).json({ id: newUser.id, name, email, role, studentId: newUser.studentId });
});

app.get("/api/admin/users", authenticateToken, (req: any, res) => {
  // Allow admin to see everyone, staff to see everyone (to find students), 
  // and students to see everyone (to find professors)
  const db = readDB();
  res.json(db.users.map((u: any) => ({ 
    id: u.id, 
    name: u.name, 
    email: u.email, 
    role: u.role,
    studentId: u.studentId 
  })));
});

// Admin: Modules
app.post("/api/admin/modules", authenticateToken, (req: any, res) => {
  if (req.user.role !== "admin") return res.sendStatus(403);
  const { name, code } = req.body;
  const db = readDB();
  const newModule = { id: Date.now().toString(), name, code };
  db.modules.push(newModule);
  writeDB(db);
  res.status(201).json(newModule);
});

app.get("/api/admin/modules", authenticateToken, (req: any, res) => {
  const db = readDB();
  res.json(db.modules);
});

// Admin: Enroll Student
app.post("/api/admin/enroll", authenticateToken, (req: any, res) => {
  if (req.user.role !== "admin") return res.sendStatus(403);
  const { studentId, moduleId } = req.body;
  const db = readDB();
  const enrollment = { id: Date.now().toString(), studentId, moduleId };
  db.enrollments.push(enrollment);
  writeDB(db);
  res.status(201).json(enrollment);
});

// Admin: Lectures
app.post("/api/admin/lectures", authenticateToken, (req: any, res) => {
  if (req.user.role !== "admin") return res.sendStatus(403);
  const { moduleId, staffId, room, startTime, endTime } = req.body;
  const db = readDB();
  const newLecture = { id: Date.now().toString(), moduleId, staffId, room, startTime, endTime };
  db.lectures.push(newLecture);
  writeDB(db);
  res.status(201).json(newLecture);
});

app.get("/api/admin/lectures", authenticateToken, (req: any, res) => {
  const db = readDB();
  res.json(db.lectures);
});

app.delete("/api/admin/lectures/:id", authenticateToken, (req: any, res) => {
  if (req.user.role !== "admin") return res.sendStatus(403);
  const db = readDB();
  db.lectures = db.lectures.filter((l: any) => l.id !== req.params.id);
  writeDB(db);
  res.sendStatus(204);
});

// Staff: My Schedule
app.get("/api/staff/lectures", authenticateToken, (req: any, res) => {
  if (req.user.role !== "staff") return res.sendStatus(403);
  const db = readDB();
  const lectures = db.lectures.filter((l: any) => l.staffId === req.user.id);
  res.json(lectures);
});

// Attendance
app.post("/api/attendance", authenticateToken, (req: any, res) => {
  if (req.user.role !== "staff") return res.sendStatus(403);
  const { lectureId, studentId, status } = req.body;
  const db = readDB();
  
  // Upsert attendance
  const index = db.attendance.findIndex((a: any) => a.lectureId === lectureId && a.studentId === studentId);
  const record = { lectureId, studentId, status, timestamp: new Date().toISOString() };
  
  if (index > -1) {
    db.attendance[index] = record;
  } else {
    db.attendance.push(record);
  }
  
  writeDB(db);
  res.json(record);
});

app.get("/api/attendance", authenticateToken, (req: any, res) => {
  const db = readDB();
  res.json(db.attendance);
});

// Student: My Timetable
app.get("/api/student/timetable", authenticateToken, (req: any, res) => {
  if (req.user.role !== "student") return res.sendStatus(403);
  const db = readDB();
  const myEnrollments = db.enrollments.filter((e: any) => e.studentId === req.user.id);
  const myModuleIds = myEnrollments.map((e: any) => e.moduleId);
  const timetable = db.lectures.filter((l: any) => myModuleIds.includes(l.moduleId));
  res.json(timetable);
});

app.get("/api/student/modules", authenticateToken, (req: any, res) => {
  if (req.user.role !== "student") return res.sendStatus(403);
  const db = readDB();
  const myEnrollments = db.enrollments.filter((e: any) => e.studentId === req.user.id);
  const myModuleIds = myEnrollments.map((e: any) => e.moduleId);
  const modules = db.modules.filter((m: any) => myModuleIds.includes(m.id));
  res.json(modules);
});

// Student: Enroll in Module
app.post("/api/student/enroll", authenticateToken, (req: any, res) => {
  if (req.user.role !== "student") return res.sendStatus(403);
  const { moduleId } = req.body;
  const db = readDB();
  
  // Check if module exists
  const module = db.modules.find((m: any) => m.id === moduleId);
  if (!module) return res.status(404).json({ message: "Module not found" });

  // Check if already enrolled
  const existing = db.enrollments.find((e: any) => e.studentId === req.user.id && e.moduleId === moduleId);
  if (existing) return res.status(400).json({ message: "Already enrolled in this module" });

  const enrollment = { id: Date.now().toString(), studentId: req.user.id, moduleId };
  db.enrollments.push(enrollment);
  writeDB(db);
  res.status(201).json(enrollment);
});

// Notifications
app.get("/api/notifications", authenticateToken, (req: any, res) => {
  const db = readDB();
  // Filter notifications based on role or recipient if needed
  // For now, everyone sees all system notifications
  res.json(db.notifications.sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
});

app.post("/api/admin/notifications", authenticateToken, (req: any, res) => {
  if (req.user.role !== "admin") return res.sendStatus(403);
  const { title, message, type } = req.body;
  const db = readDB();
  const newNotification = {
    id: Date.now().toString(),
    title,
    message,
    type: type || "info", // info, warning, success
    timestamp: new Date().toISOString(),
    author: req.user.name
  };
  db.notifications.push(newNotification);
  writeDB(db);
  res.status(201).json(newNotification);
});

// Analytics
app.get("/api/analytics/stats", authenticateToken, (req: any, res) => {
  const db = readDB();
  const stats = {
    present: db.attendance.filter((a: any) => a.status === "present").length,
    late: db.attendance.filter((a: any) => a.status === "late").length,
    absent: db.attendance.filter((a: any) => a.status === "absent").length,
  };
  res.json(stats);
});

// --- Vite Middleware ---
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

// Global error handler
app.use((err: any, req: any, res: any, next: any) => {
  console.error("Unhandled Error:", err);
  res.status(500).json({ message: "Internal Server Error", error: err.message });
});

startServer();
