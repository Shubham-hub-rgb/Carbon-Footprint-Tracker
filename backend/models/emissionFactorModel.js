import mongoose from "mongoose";

const emissionFactorSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  category: { type: String, required: true },
  unit: { type: String, required: true },
  factor: { type: Number, required: true },
  description: { type: String },
  source: { type: String },
  updatedAt: { type: Date, default: Date.now },
});

const EmissionFactor = mongoose.model("EmissionFactor", emissionFactorSchema);
export default EmissionFactor;
