import mongoose from "mongoose";

const activitySchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    category: { type: String, required: true },
    type: { type: String, required: true },
    description: { type: String },
    date: { type: Date, default: Date.now },
    // input details: flexible object depending on category
    input: { type: Object, required: true },
    // calculated output
    co2_kg: { type: Number, required: true },
    source: { type: String, required: true },
    metadata: { type: Object },
}, { timestamps: true });

activitySchema.index({ user: 1, date: -1});

const Activity = mongoose.model("Activity", activitySchema);
export default Activity;