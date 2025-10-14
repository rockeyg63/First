import winston from 'winston';
import 'winston-daily-rotate-file';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const logsDirectory = path.join(__dirname, '../logs');

// Define log formats
const { combine, timestamp, printf, colorize } = winston.format;

// Custom format for logs
const logFormat = printf(({ level, message, timestamp, ...metadata }) => {
  let metaStr = '';
  if (Object.keys(metadata).length > 0) {
    metaStr = JSON.stringify(metadata);
  }
  return `[${timestamp}] [${level}]: ${message} ${metaStr}`;
});

// Transport for all logs
const fileRotateTransport = new winston.transports.DailyRotateFile({
  filename: path.join(logsDirectory, 'application-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxFiles: '14d',
  maxSize: '20m',
});

// Transport for error logs only
const errorFileRotateTransport = new winston.transports.DailyRotateFile({
  filename: path.join(logsDirectory, 'error-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxFiles: '14d',
  maxSize: '20m',
  level: 'error',
});

// Create the logger
const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: combine(
    timestamp(),
    logFormat
  ),
  transports: [
    new winston.transports.Console({
      format: combine(
        colorize(),
        logFormat
      )
    }),
    fileRotateTransport,
    errorFileRotateTransport
  ],
});

// Create security logger for auth events
const securityLogger = winston.createLogger({
  level: 'info',
  format: combine(
    timestamp(),
    logFormat
  ),
  transports: [
    new winston.transports.Console({
      format: combine(
        colorize(),
        logFormat
      )
    }),
    new winston.transports.DailyRotateFile({
      filename: path.join(logsDirectory, 'security-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxFiles: '30d',
      maxSize: '20m',
    })
  ],
});

export { logger, securityLogger };