import jwt from "jsonwebtoken";

export const authClient = (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ error: "No token provided" });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // CLIENT_ID comes from here

    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
};
