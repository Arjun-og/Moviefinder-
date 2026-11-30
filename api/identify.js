import database from "../data/movies-data.js";

const MODEL = "gemini-3.5-flash-lite";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Only POST requests are allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Movie recognition is not configured yet." });
  }

  const { imageBase64, mimeType } = req.body || {};
  if (!imageBase64 || !["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    return res.status(400).json({ error: "Please upload a JPG, PNG, or WebP screenshot." });
  }
  if (typeof imageBase64 !== "string" || imageBase64.length > 5_000_000) {
    return res.status(413).json({ error: "Image is too large. Please try a smaller screenshot." });
  }

  const movies = Array.isArray(database.movies) ? database.movies : [];
  const catalogue = movies.map(movie => ({
    title: movie.title,
    year: movie.year,
    aliases: movie.aliases || []
  }));

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [{
            parts: [
              {
                inline_data: {
                  mime_type: mimeType,
                  data: imageBase64
                }
              },
              {
                text: "Identify the Telugu movie shown in this screenshot. Compare it ONLY against this catalogue: " +
                  JSON.stringify(catalogue) +
                  '. Return only valid JSON: {"found":true,"title":"exact catalogue title","year":2020,"confidence":0.0,"reason":"short visual clue"}. ' +
                  'If you cannot confidently identify a catalogue movie, return {"found":false,"title":null,"year":null,"confidence":0,"reason":"Could not identify this movie from the screenshot"}. Never invent a title.'
              }
            ]
          }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
            maxOutputTokens: 300
          }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      console.error("Gemini API error:", response.status, data?.error?.status || "unknown");
      return res.status(502).json({ error: "The AI service could not analyse this screenshot. Please try again." });
    }

    const text = data?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
    if (!text) {
      return res.status(502).json({ error: "The AI returned an empty result. Please try another screenshot." });
    }

    let identified;
    try {
      identified = JSON.parse(text);
    } catch {
      return res.status(502).json({ error: "The AI response could not be read. Please try again." });
    }

    const match = movies.find(movie =>
      movie.title === identified.title &&
      Number(movie.year) === Number(identified.year)
    );

    if (!identified.found || !match) {
      return res.status(200).json({
        found: false,
        reason: identified.reason || "No confident match found in our Telugu movie catalogue."
      });
    }

    return res.status(200).json({
      found: true,
      movie: {
        title: match.title,
        year: match.year,
        genre: match.genre,
        language: match.language
      },
      confidence: Math.max(0, Math.min(1, Number(identified.confidence) || 0)),
      reason: identified.reason || "Matched against the MovieFinder Telugu catalogue."
    });
  } catch (error) {
    console.error("Movie recognition error:", error.message);
    return res.status(500).json({ error: "Something went wrong while identifying the movie." });
  }
}
