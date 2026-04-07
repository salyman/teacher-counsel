import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs/promises";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Simple data storage (in-memory for now, could be a file or database)
  // In a real app, you'd use Firebase or a proper DB.
  const DATA_FILE = path.join(__dirname, "consultations.json");

  // Ensure data file exists
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, JSON.stringify([]));
  }

  // API Routes
  app.get("/api/sessions", async (req, res) => {
    try {
      const data = await fs.readFile(DATA_FILE, "utf-8");
      res.json(JSON.parse(data));
    } catch (error) {
      res.status(500).json({ error: "Failed to load sessions" });
    }
  });

  app.post("/api/sessions", async (req, res) => {
    try {
      const { title, messages, categoryId } = req.body;
      const data = await fs.readFile(DATA_FILE, "utf-8");
      const sessions = JSON.parse(data);
      
      const newSession = {
        id: Date.now().toString(),
        title: title || "새로운 상담",
        date: new Date().toISOString(),
        messages,
        categoryId: categoryId || null
      };
      
      sessions.push(newSession);
      await fs.writeFile(DATA_FILE, JSON.stringify(sessions, null, 2));
      res.status(201).json(newSession);
    } catch (error) {
      res.status(500).json({ error: "Failed to save session" });
    }
  });

  app.delete("/api/sessions/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const data = await fs.readFile(DATA_FILE, "utf-8");
      let sessions = JSON.parse(data);
      
      const initialLength = sessions.length;
      sessions = sessions.filter((s: any) => s.id !== id);
      
      if (sessions.length === initialLength) {
        return res.status(404).json({ error: "Session not found" });
      }
      
      await fs.writeFile(DATA_FILE, JSON.stringify(sessions, null, 2));
      res.json({ message: "Session deleted successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete session" });
    }
  });

  // Vite middleware for development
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

startServer();
