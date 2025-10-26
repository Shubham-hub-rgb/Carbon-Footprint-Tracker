
import mongoose from "mongoose";
import dotenv from "dotenv";
import EmissionFactor from "../models/emissionFactorModel.js";

dotenv.config();

await mongoose.connect(process.env.MONGO_URI);

const factors = [
  {
    key: "car_petrol_km",
    category: "vehicle",
    unit: "km",
    factor: 0.192,
    description: "Average petrol car (kg CO2e per km)",
    source: "local",
  },
  {
    key: "electricity_kwh_india",
    category: "elcetricity",
    unit: "kwh",
    factor: 0.82,
    description: "Grid average for India",
    source: "local",
  },
  {
    key: "flight_domestic_passenger_km",
    category: "air_travel",
    unit: "passenger_km",
    factor: 0.254,
    description: "Short-haul domestic flight (kg CO2e per passenger km)",
    source: "local",
  },
];

for(const f of factors) {
    await EmissionFactor.updateOne({ key: f.key }, { $set: f }, { upsert: true });
}

console.log("✅ Emission factors seeded successfully!");
process.exit(0);