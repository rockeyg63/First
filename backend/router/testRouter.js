// backend/router/testRouter.js
import express from "express";
const router = express.Router();

router.post("/xss-demo", (req, res) => {
  // Simulate saving & displaying user input
  const { name, message } = req.body;
  res.json({
    success: true,
    received: { name, message },
  });
});

export default router;
