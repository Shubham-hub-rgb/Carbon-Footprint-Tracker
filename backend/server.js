import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import connectDB from "./config/db.js";

// Import routes & middleware
import testRoutes from "./routes/testRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import activityRoutes from "./routes/activityRoutes.js";
import protect from "./middleware/authMiddleware.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";


dotenv.config();
console.log(
  "Climatiq API Key:",
  process.env.CLIMATIQ_API_KEY ? "✅ Loaded" : "❌ Missing"
);

connectDB();

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Root route
app.get("/", (req, res) => {
  res.send("🌱 Carbon Footprint Tracker API is running...");
});

// Routes
app.use("/api/test", testRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/activities", activityRoutes);
app.use("/api/dashboard", dashboardRoutes);


// Protected route (example)
app.get("/api/user/dashboard", protect, (req, res) => {
  res.json({ message: `Welcome ${req.user.name}! You are authorized.` });
});

// Server listen
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
