import fetch from "node-fetch";

const HF_API_KEY = process.env.HF_API_KEY;

export async function callHuggingFace(userMessage, userProfile = {}) {
  const prompt = `
You are an AI Health Assistant.
Use the user's profile below to answer accurately:

User profile: ${JSON.stringify(userProfile)}

Question: ${userMessage}

Answer in a friendly and informative way.
`;

  const response = await fetch("https://api-inference.huggingface.co/models/google/flan-t5-xxl", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${HF_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      inputs: prompt,
      parameters: {
        max_new_tokens: 200,
        temperature: 0.7,
        top_p: 0.9
      }
    })
  });

  const data = await response.json();
  if (data.error) throw new Error(data.error);

  return data[0]?.generated_text || data[0]?.text || "Sorry, I could not generate a response.";
}
