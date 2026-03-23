// server/controllers/ai.controller.js
import dotenv from "dotenv";
import fetch from "node-fetch";

import Profile from "../models/Profile.js";
import HealthRecord from "../models/HealthRecord.js";
import Medication from "../models/Medication.js";

dotenv.config();

/**
 * Groq AI Configuration
 */
const GROQ_CONFIG = {
  url: "https://api.groq.com/openai/v1/chat/completions",
  model: "llama-3.1-8b-instant", // Fast and free
  headers: {
    "Authorization": `Bearer ${process.env.GROQ_API_KEY}`,
    "Content-Type": "application/json"
  }
};

/**
 * Groq Limits:
 * - Free tier: ~10K requests/day
 * - Speed: Very fast (300+ tokens/sec)
 * - No credit card required
 * - Models: Llama, Mixtral available
 */

/**
 * Build User Context for Personalization
 */
const buildUserContext = (profile, medications) => {
  const calculateAge = (dob) => {
    if (!dob) return null;
    try {
      const birth = new Date(dob);
      const today = new Date();
      let age = today.getFullYear() - birth.getFullYear();
      const m = today.getMonth() - birth.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
      return age;
    } catch (e) {
      return null;
    }
  };

  const age = calculateAge(profile?.dateOfBirth);
  const height = profile?.height || "not specified";
  const weight = profile?.weight || "not specified";
  const conditions = profile?.chronicConditions || "None";
  const allergies = profile?.allergies || "None";
  const currentMeds = profile?.currentMedications || "None";
  
  const activeMeds = medications.map(m => 
    `${m.name} ${m.dosage} ${m.frequency}`
  ).join(", ") || "None";

  return {
    age,
    height,
    weight, 
    conditions,
    allergies,
    currentMeds,
    activeMeds
  };
};

/**
 * AI Chat Controller - Groq Only
 */
export const chat = async (req, res) => {
  try {
    const { messages = [], language = "en" } = req.body;
    const userMessage = messages.filter(m => m.role === "user").pop()?.content || "";

    if (!userMessage.trim()) {
      return res.json({ 
        success: true, 
        reply: language === "ta" ? 
          "தயவு செய்து ஒரு கேள்வியை கேளுங்கள்." : 
          "Please ask a question." 
      });
    }

    console.log(`🤖 AI Request: ${userMessage}`);

    let profile = null;
    let medications = [];

    try {
      profile = await Profile.findOne({ userId: req.user.id });
      medications = await Medication.find({ userId: req.user.id, active: true });
      console.log("✅ Fetched user profile for personalization");
    } catch (dbError) {
      console.warn("⚠️ Database fetch error:", dbError.message);
    }

    // Build user context
    const userContext = buildUserContext(profile, medications);
    const userName = profile?.fullName || "there";

    // Clean system prompt - no symbols, short and sweet
    const systemPrompt = `
You are EmergyLink AI Health Assistant. Respond in ${language === "ta" ? "Tamil" : "English"}.

USER PROFILE:
Name: ${userName}
Age: ${userContext.age || "Not specified"} years
Height: ${userContext.height} cm
Weight: ${userContext.weight} kg
Conditions: ${userContext.conditions}
Allergies: ${userContext.allergies}
Medications: ${userContext.activeMeds}

GUIDELINES:
- Keep responses short, practical and conversational
- No markdown, no symbols like * or #
- Use the user's profile to personalize answers
- For diet: suggest simple Indian food ideas
- For exercise: suggest based on age, height, weight
- Be friendly but professional
- Always remind this is guidance, not medical advice
- If user asks about height/weight, use their actual data
- For vegetarians: suggest vegetarian options only
- Keep it simple and easy to understand

Answer the specific question directly and helpfully.
`.trim();

    let reply = "";

    try {
      console.log("🔄 Calling Groq API...");
      
      const payload = {
        model: GROQ_CONFIG.model,
        messages: [
          {
            role: "system",
            content: systemPrompt
          },
          {
            role: "user", 
            content: userMessage
          }
        ],
        max_tokens: 500,
        temperature: 0.7,
        stream: false
      };

      const response = await fetch(GROQ_CONFIG.url, {
        method: "POST",
        headers: GROQ_CONFIG.headers,
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`Groq API error: ${response.status}`);
      }

      const data = await response.json();
      reply = data.choices[0]?.message?.content || "I recommend consulting your doctor for detailed advice.";
      
      console.log("✅ Groq response successful");
      
    } catch (error) {
      console.error("❌ Groq API error:", error.message);
      
      // Simple fallback responses
      const lowerMessage = userMessage.toLowerCase();
      
      if (language === "ta") {
        if (lowerMessage.includes("breakfast")) {
          reply = `வணக்கம் ${userName}! உங்களுக்கான காலை உணவு: 2 இட்லி/தோசை, சாம்பார், தயிர், ஒரு பழம். இது சர்க்கரை அளவை சீராக வைக்கும்.`;
        } else if (lowerMessage.includes("dinner")) {
          reply = `வணக்கம் ${userName}! இரவு உணவு: 2 சப்பாத்தி, காய்கறி கறி, பருப்பு, பச்சை காய்கறிகள். இரவு எளிதாக சாப்பிடுங்கள்.`;
        } else if (lowerMessage.includes("exercise")) {
          reply = `வணக்கம் ${userName}! உங்கள் வயது ${userContext.age}, உயரம் ${userContext.height}cm - நடைபயிற்சி 30 நிமிடங்கள், யோகா 15 நிமிடங்கள் செய்யுங்கள்.`;
        } else if (lowerMessage.includes("diet")) {
          reply = `வணக்கம் ${userName}! உங்கள் நிலைக்கு ஏற்ற உணவு: காய்கறிகள், பழங்கள், முழு தானியங்கள். நிறைய தண்ணீர் குடிக்கவும்.`;
        } else {
          reply = `வணக்கம் ${userName}! தயவு செய்து உங்கள் கேள்வியை மீண்டும் கேட்கவும்.`;
        }
      } else {
        if (lowerMessage.includes("breakfast")) {
          reply = `Hi ${userName}! Breakfast for you: 2 idlis/dosas, sambar, curd, one fruit. This helps maintain stable blood sugar.`;
        } else if (lowerMessage.includes("dinner")) {
          reply = `Hi ${userName}! Dinner idea: 2 chapatis, vegetable curry, dal, green vegetables. Keep dinner light and easy to digest.`;
        } else if (lowerMessage.includes("exercise")) {
          reply = `Hi ${userName}! For your age ${userContext.age}, height ${userContext.height}cm: Walking 30 minutes, yoga 15 minutes daily.`;
        } else if (lowerMessage.includes("diet")) {
          reply = `Hi ${userName}! Diet for your condition: Vegetables, fruits, whole grains. Drink plenty of water throughout the day.`;
        } else {
          reply = `Hi ${userName}! Please ask your question again.`;
        }
      }
      
      reply += language === "ta" ? " மருத்துவரை சந்திக்கவும்." : " Please consult your doctor.";
    }

    // Final cleanup - remove any remaining symbols
    reply = reply.replace(/[#*•\-]/g, '').replace(/\n\s*\n/g, '\n').trim();

    return res.json({ success: true, reply });
    
  } catch (error) {
    console.error("🔥 AI chat error:", error);
    
    const fallbackReply = language === "ta" ? 
      "மன்னிக்கவும், தற்போது தொழில்நுட்ப சிக்கல் உள்ளது. தயவு செய்து சிறிது நேரம் கழித்து முயற்சிக்கவும்." : 
      "Sorry, there's a technical issue right now. Please try again later.";
    
    return res.json({ success: true, reply: fallbackReply });
  }
};

export default chat;