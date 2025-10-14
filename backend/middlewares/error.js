import { logger } from '../utils/logger.js';

class ErrorHandler extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const errorMiddleware = (err, req, res, next) => {
  err.message = err.message || "Internal Server Error";
  err.statusCode = err.statusCode || 500;
  
  // Log the error details
  logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, {
    statusCode: err.statusCode,
    stack: err.stack,
    ...(err.code ? { errorCode: err.code } : {})
  });

  // Handle known error types
  if (err.code === 11000) {
    err.message = `Duplicate ${Object.keys(err.keyValue)} Entered`;
    err.statusCode = 400;
  }
  
  if (err.name === "JsonWebTokenError") {
    err.message = `Json Web Token is invalid, Try again!`;
    err.statusCode = 400;
  }
  
  if (err.name === "TokenExpiredError") {
    err.message = `Json Web Token is expired, Try again!`;
    err.statusCode = 400;
  }
  
  if (err.name === "CastError") {
    err.message = `Invalid ${err.path}`;
    err.statusCode = 400;
  }

  // Format error message for response
  const errorMessage = err.errors
    ? Object.values(err.errors)
        .map((error) => error.message)
        .join(" ")
    : err.message;

  return res.status(err.statusCode).json({
    success: false,
    message: errorMessage,
  });
};

export default ErrorHandler;
