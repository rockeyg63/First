import express from "express";
import { dbConnection } from "./database/dbConnection.js";
import { config } from "dotenv";
import cookieParser from "cookie-parser";
import cors from "cors";
import fileUpload from "express-fileupload";
import { errorMiddleware } from "./middlewares/error.js";
import messageRouter from "./router/messageRouter.js";
import userRouter from "./router/userRouter.js";
import appointmentRouter from "./router/appointmentRouter.js";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import mongoSanitize from "express-mongo-sanitize";
import hpp from "hpp";
import { requestLogger } from "./middlewares/requestLogger.js";
import { logger } from "./utils/logger.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { xssSanitizer } from "./middlewares/xssSanitizer.js";
import os from "os";
import testRouter from "./router/testRouter.js";

// Create logs directory if it doesn't exist
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const logsDir = path.join(__dirname, "logs");
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir);
}

const app = express();
config({ path: "./config.env" });

// trust proxy for accurate IP detection in rate limiting
app.set("trust proxy", 1);

// Security headers
app.use(helmet());
// Optional CSP (tune as needed; relax for dev if it breaks tooling)
app.use(
  helmet.contentSecurityPolicy({
    useDefaults: true,
    directives: {
      "default-src": ["'self'"],
      "img-src": ["'self'", "data:", "blob:", "https://res.cloudinary.com"],
      "style-src": [
        "'self'",
        "'unsafe-inline'",
        "https://fonts.googleapis.com",
      ],
      "font-src": ["'self'", "https://fonts.gstatic.com"],
      "connect-src": [
        "'self'",
        process.env.FRONTEND_URL_ONE,
        process.env.FRONTEND_URL_TWO,
        "http://localhost:5001",
        "http://localhost:5173",
        "http://localhost:5174",
      ].filter(Boolean),
    },
  })
);

// Prevent parameter pollution and basic NoSQL injection vectors
app.use(mongoSanitize());
app.use(hpp());

app.use(
  cors({
    origin: [process.env.FRONTEND_URL_ONE, process.env.FRONTEND_URL_TWO],
    methods: ["GET", "POST", "DELETE", "PUT"], // fixed key name

    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Add request logging middleware
app.use(requestLogger);

app.use(
  fileUpload({
    useTempFiles: true,
    tempFileDir: path.join(os.tmpdir(), "uploads"),
    limits: { fileSize: 5 * 1024 * 1024 },
    abortOnLimit: true,
  })
);

// Sanitize all incoming inputs (now also covers multipart/form-data bodies)
//app.use(xssSanitizer);
app.use((req, res, next) => {
  console.log(">>> sanitized body:", JSON.stringify(req.body));
  next();
});

// Rate limiting (global for all API routes)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

// Tighter limiter for auth-sensitive endpoints
const authLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please wait 5 minutes before trying again.",
  },
});

// Apply global limiter
app.use("/api/", apiLimiter);

// (If you have explicit login/register routes under /api/v1/user)
app.use("/api/v1/user/login", authLimiter);
app.use("/api/v1/user/register", authLimiter);
app.use("/api/v1/message", messageRouter);
app.use("/api/v1/user", userRouter);
app.use("/api/v1/appointment", appointmentRouter);
app.use("/api/test", testRouter);

dbConnection();

app.use(errorMiddleware);

// Log when server is ready
process.on("SIGINT", () => {
  logger.info("Application shutting down");
  process.exit(0);
});

export default app;
