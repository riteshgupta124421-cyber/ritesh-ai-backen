
const express = require("express");
const cors = require("cors");
const { GoogleGenAI } = require("@google/genai");

const app = express();

app.use(cors());
app.use(express.json({ limit: "15mb" }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

const CHAT_MODEL = "gemini-2.5-flash";
const IMAGE_MODEL = "gemini-3.1-flash-lite-image";

function getImage(dataUrl) {
  if (!dataUrl || typeof dataUrl !== "string") return null;

  const match = dataUrl.match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/
  );

  if (!match) return null;

  return {
    mimeType: match[1],
    data: match[2]
  };
}

app.get("/", (req, res) => {
  res.send("Ritesh.AI Backend is Running!");
});

// AI CHAT + PHOTO UNDERSTANDING
app.post("/api/chat", async (req, res) => {
  try {
    const { message, history = [], files = [] } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Message required" });
    }

    const contents = [];

    for (const item of history.slice(-12)) {
      if (!item || !item.content) continue;

      contents.push({
        role: item.role === "assistant" || item.role === "model"
          ? "model" : "user",
        parts: [{ text: String(item.content) }]
      });
    }

    const parts = [{ text: message }];

    for (const file of files.slice(0, 3)) {
      const image = getImage(
        typeof file === "string"
          ? file
          : file.dataUrl || file.data || file.url
      );

      if (image) {
        parts.push({ inlineData: image });
      }
    }

    contents.push({
      role: "user",
      parts
    });

    const result = await ai.models.generateContent({
      model: CHAT_MODEL,
      contents
    });

    res.json({
      reply: result.text || "माफ़ कीजिए, जवाब नहीं मिल पाया।"
    });

  } catch (error) {
    console.error("CHAT ERROR:", error.message);
    res.status(500).json({
      error: "AI Chat में समस्या आई। API Key और मॉडल चेक करें।"
    });
  }
});

// AI IMAGE GENERATION + IMAGE EDITING
app.post("/api/image", async (req, res) => {
  try {
    const { prompt, imageData } = req.body;

    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({
        error: "Please enter an image prompt"
      });
    }

    const parts = [{ text: prompt }];

    if (imageData) {
      const image = getImage(imageData);

      if (!image) {
        return res.status(400).json({
          error: "Invalid image format"
        });
      }

      parts.push({ inlineData: image });
    }

    const result = await ai.models.generateContent({
      model: IMAGE_MODEL,
      contents: [{ role: "user", parts }],
      config: {
        responseModalities: ["IMAGE", "TEXT"]
      }
    });

    const outputParts =
      result.candidates?.[0]?.content?.parts || [];

    const imagePart = outputParts.find(
      part => part.inlineData?.data
    );

    if (!imagePart) {
      return res.status(500).json({
        error: "AI did not return an image"
      });
    }

    const mimeType =
      imagePart.inlineData.mimeType || "image/png";

    res.json({
      imageData: `data:${mimeType};base64,${imagePart.inlineData.data}`
    });

  } catch (error) {
    console.error("IMAGE ERROR:", error.message);
    res.status(500).json({
      error: "Image generation failed. Check API Key and billing."
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("Ritesh.AI Backend running on port " + PORT);
});
                     
