// routes/activityRoutes.js
import express from "express";
import {
  createActivity,
  getUserActivities,
  getUserSummary,
  deleteActivity,
} from "../controllers/activityController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", protect, createActivity); // Add new activity
router.get("/", protect, getUserActivities); // Get all activities
router.get("/summary", protect, getUserSummary); // Get summary
router.delete("/:id", protect, deleteActivity); // Delete activity

export default router;
