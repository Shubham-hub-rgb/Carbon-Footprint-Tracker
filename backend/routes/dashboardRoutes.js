import express from "express";
import Activity from "../models/activityModel.js";

const router = express.Router();

// 📊 Dashboard Summary Route
router.get("/", async (req, res) => {
  try {
    // Use filter if user is logged in, else fetch all
    const filter = req.user?._id ? { user: req.user._id } : {};
    const activities = await Activity.find(filter);

    // Initialize totals
    const totals = {
      vehicle: { count: 0, emission: 0 },
      electricity: { count: 0, emission: 0 },
      food: { count: 0, emission: 0 },
      waste: { count: 0, emission: 0 },
    };

    let totalEmission = 0;

    // Calculate totals per category
    activities.forEach((item) => {
      const cat = item.category?.toLowerCase();
      if (totals[cat]) {
        const value = item.co2_kg || item.emission || 0;
        totals[cat].count += 1;
        totals[cat].emission += value;
        totalEmission += value;
      }
    });

    res.json({
      success: true,
      totalEmission,
      categories: totals,
    });
  } catch (error) {
    console.error("Dashboard API Error:", error);
    res.status(500).json({ error: "Failed to fetch dashboard data" });
  }
});

export default router;
