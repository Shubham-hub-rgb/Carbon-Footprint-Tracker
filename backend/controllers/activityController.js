import EmissionFactor from "../models/emissionFactorModel.js";
import Activity from "../models/activityModel.js";
import axios from "axios";

/* -------------------- Helper: External API (Climatiq) -------------------- */
const callClimatiq = async (payload) => {
  try {
    const res = await axios.post("https://api.climatiq.io/estimate", payload, {
      headers: { Authorization: `Bearer ${process.env.CLIMATIQ_API_KEY}` },
    });
    return res.data;
  } catch (err) {
    console.error("Climatiq API error:", err.response?.data || err.message);
    throw err;
  }
};

/* -------------------- Create a new activity -------------------- */
export const createActivity = async (req, res) => {
  try {
    const userId = req.user._id;
    const { category, type, input, description, prefer } = req.body;

    let co2_kg = 0;
    let source = "local-factor";
    let metadata = {};

    // ---------------- Local Emission Factor ----------------
    let keyGuess = null;
    if (category === "vehicle" && input.distance_km) keyGuess = `${type}_km`;
    if (category === "electricity" && input.kwh)
      keyGuess = `electricity_kwh_${input.country || "default"}`;

    if ((prefer === "local" || prefer === "auto") && keyGuess) {
      const factorDoc = await EmissionFactor.findOne({ key: keyGuess });
      if (factorDoc) {
        const amount = input.distance_km ?? input.kwh ?? input.unit_amount ?? 0;
        co2_kg = amount * factorDoc.factor;
        metadata.localFactor = factorDoc;
      } else if (prefer === "local") {
        return res
          .status(400)
          .json({ message: "No local factor found for this activity" });
      }
    }

    // ---------------- External API ----------------
    if (co2_kg === 0 && (prefer === "external" || prefer === "auto")) {
      try {
        let payload = {};

        // ✅ Vehicle
        if (category === "vehicle") {
          payload = {
            emission_factor: {
              activity_id: `passenger_vehicle-vehicle_type_${type}-fuel_source_na-distance_na-engine_size_na`,
              data_version: "26.26",
            },
            parameters: {
              passengers: 1,
              distance: Number(input.distance_km ?? 1),
              distance_unit: "km",
            },
          };
        }

        // ✅ Electricity
        else if (category === "electricity") {
          payload = {
            emission_factor: {
              activity_id: "electricity-supply_grid-source_residual_mix",
              data_version: "26.26",
            },
            parameters: {
              energy: Number(input.kwh ?? 1),
              energy_unit: "kWh",
            },
          };
        }

        // ✅ Food
        else if (category === "food") {
          const foodTypeMap = {
            chicken: "food-type_chicken_grilled_fast_food",
            fries: "food-type_french_fries_deepfried_fast_food",
            beef: "food-type_beef_roast_beef_roasted_baked",
            rice: "food-type_rice_cooked_unsalted",
            vegetables: "arable_farming-type_vegetables",
            cheese: "consumer_goods-type_cheese_and_cheese_products",
            egg: "food-type_egg_raw",
            bread: "food-type_bread_french_bread_baguette",
            fish: "fishing_aquaculture-type_fish_curing_small_fish_fish_curing_small_fish",
            fruits:
              "food-type_fruits_dessert_all_types_fruits_desserts_sugar_content_is_lt_fruits_compote_but_more_than_fruits_compote_reduced_sugar",
            soybean_meal:
              "arable_farming-type_soybean_meal_market_for_soybean_meal",
            tofu: "arable_farming-type_tofu_market_for_tofu",
          };

          const selectedActivityId =
            foodTypeMap[type] || "food-type_rice_cooked_unsalted";

          payload = {
            emission_factor: {
              activity_id: selectedActivityId,
              data_version: "26.26",
            },
            parameters: {
              weight: Number(input.mass_kg ?? 1),
              weight_unit: "kg",
            },
          };
        }

        // ✅ Waste
        else if (category === "waste") {
          const wasteTypeMap = {
            mixed_recyclables:
              "waste-type_mixed_recyclables-disposal_method_recycled",
            sewage_sludge_market:
              "waste-type_sewage_sludge_market_for_sewage_sludge-disposal_method_na",
            sewage_sludge_dried:
              "waste-type_sewage_sludge_dried_clinker_production-disposal_method_na",
            waste_remediation:
              "waste-type_na-disposal_method_waste_management_remediation",
            sewerage_services:
              "waste_management-type_sewerage_services_sewage_sludge",
          };

          payload = {
            emission_factor: {
              activity_id:
                wasteTypeMap[type] ||
                "waste-type_na-disposal_method_waste_management_remediation",
              data_version: "26.26",
            },
            parameters: {
              weight: Number(input.mass_kg ?? 1),
              weight_unit: "kg",
            },
          };
        }

        // ✅ Fallback: default to a car journey
        else {
          payload = {
            emission_factor: {
              activity_id:
                "passenger_vehicle-vehicle_type_car-fuel_source_na-distance_na-engine_size_na",
              data_version: "26.26",
            },
            parameters: {
              passengers: 1,
              distance: Number(input.distance_km ?? 1),
              distance_unit: "km",
            },
          };
        }

        console.log("📦 Sending payload:", JSON.stringify(payload, null, 2));

        const external = await callClimatiq(payload);

        co2_kg =
          external.co2e ??
          external.result?.co2e ??
          external.result?.co2_kg ??
          0;
        source = "external-api";
        metadata.external = external;
      } catch (apiErr) {
        console.error(
          "Climatiq API error:",
          apiErr.response?.data || apiErr.message
        );

        // 🩹 Smart fallback for 'Money'-based unit type
        if (
          apiErr.response?.data?.valid_values?.unit_type?.includes("Money")
        ) {
          console.log("💰 Retrying with money_usd parameter...");
          const retryPayload = {
            emission_factor: {
              activity_id: "financial_services-type_general_costs",
              data_version: "26.26",
            },
            parameters: {
              money: 100, // assume $100 spend as default
              money_unit: "usd",
            },
          };
          const retryRes = await callClimatiq(retryPayload);
          co2_kg =
            retryRes.co2e ??
            retryRes.result?.co2e ??
            retryRes.result?.co2_kg ??
            0;
          source = "external-api (fallback: Money)";
          metadata.external = retryRes;
        } else {
          console.warn("External API failed:", apiErr.message);
          if (!co2_kg) {
            return res.status(502).json({
              message:
                "Failed to get emissions estimate from external provider",
            });
          }
        }
      }
    }

    // ---------------- Save Activity ----------------
    const activity = await Activity.create({
      user: userId,
      category,
      type,
      description,
      input,
      co2_kg,
      source,
      metadata,
    });

    return res.status(201).json(activity);
  } catch (err) {
    console.error("Error in createActivity:", err);
    return res
      .status(500)
      .json({ message: "Server error", error: err.message });
  }
};


/* -------------------- Get all activities -------------------- */
export const getUserActivities = async (req, res) => {
  try {
    const activities = await Activity.find({ user: req.user._id }).sort({
      createdAt: -1,
    });
    return res.status(200).json(activities);
  } catch (err) {
    console.error("Error fetching activities:", err);
    return res
      .status(500)
      .json({ message: "Failed to fetch activities", error: err.message });
  }
};

/* -------------------- Get summary -------------------- */
export const getUserSummary = async (req, res) => {
  try {
    const activities = await Activity.find({ user: req.user._id });
    const totalCO2 = activities.reduce((sum, a) => sum + (a.co2_kg || 0), 0);

    return res.status(200).json({
      totalCO2,
      activitiesCount: activities.length,
      averageCO2: activities.length ? totalCO2 / activities.length : 0,
    });
  } catch (err) {
    console.error("Error fetching summary:", err);
    return res
      .status(500)
      .json({ message: "Failed to get summary", error: err.message });
  }
};

/* -------------------- Delete an activity -------------------- */
export const deleteActivity = async (req, res) => {
  try {
    const { id } = req.params;

    const activity = await Activity.findOneAndDelete({
      _id: id,
      user: req.user._id,
    });

    if (!activity) {
      return res.status(404).json({ message: "Activity not found" });
    }

    return res.status(200).json({ message: "Activity deleted successfully" });
  } catch (err) {
    console.error("Error deleting activity:", err);
    return res
      .status(500)
      .json({ message: "Failed to delete activity", error: err.message });
  }
};
