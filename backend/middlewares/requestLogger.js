import { logger } from '../utils/logger.js';

export const requestLogger = (req, res, next) => {
  // Get request start time
  const start = Date.now();
  
  // Log when request completes/errors
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logInfo = {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip || req.headers['x-forwarded-for'],
      userAgent: req.headers['user-agent']
    };
    
    // Determine log level based on status code
    const level = res.statusCode >= 400 ? 'warn' : 'info';
    
    // Sanitize sensitive information for logging
    if (req.originalUrl.includes('/login') || req.originalUrl.includes('/register')) {
      logger[level](`${req.method} ${req.originalUrl} ${res.statusCode}`, {
        ...logInfo,
        body: { email: req.body.email ? '***@***.com' : undefined }
      });
    } else {
      logger[level](`${req.method} ${req.originalUrl} ${res.statusCode}`, logInfo);
    }
  });
  
  next();
};