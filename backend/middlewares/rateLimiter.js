import rateLimit from 'express-rate-limit';

// adding rate limiter for login attempts-- prevent brute force attacks
export const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 mins

  max: 5, // give 5 login attempts per IP per 15 minutes
  message: {
    success: false,
    message: "Too many login attempts. Please try again after 15 minutes."
  },
  standardHeaders: true, // log the rate limit info in the RateLimit-* headers
  legacyHeaders: false, // Disable the X-RateLimit-* headers

  // only count failed login attempts and skip success ones
  skipSuccessfulRequests: true
});

// Rate limiter for registration - less restrictive
export const registrationRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // give 3 reg. attempts per IP per hour

  message: {
    success: false,
    message: "Too many registration attempts. Please try again after 1 hour."
  },
  standardHeaders: true,
  legacyHeaders: false
});


// genrral rate limiter for other endpoints
export const generalRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 mins
  max: 100, // give 100 requests per IP per 15 minutes
  message: {
    success: false,
    message: "Too many requests. Please try again later."
  },
  standardHeaders: true,
  legacyHeaders: false
});