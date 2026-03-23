// listGeminiModelsRest.js
import fetch from "node-fetch";
import dotenv from "dotenv";

dotenv.config();

const API_KEY = process.env.GEMINI_API_KEY;

async function listModels() {
  try {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models",
      {
        headers: {
          "Authorization": `Bearer ${API_KEY}`,
        },
      }
    );
    const data = await res.json();
    console.log("✅ Gemini Models:");
    console.log(JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("❌ Error listing models:", err.message);
  }
}

listModels();
