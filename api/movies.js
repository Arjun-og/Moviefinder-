import database from "../data/movies-data.js";

export default function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Only GET requests are allowed" });
  }

  return res.status(200).json(database);
}
