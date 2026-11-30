
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Only POST requests are allowed"
    });
  }

  return res.status(501).json({
    message: "MovieFinder AI recognition is not connected yet."
  });
}
