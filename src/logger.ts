/**
 * Minimal logger. No screenshots, no log files — just console output with a timestamp
 * and a level so it stays readable in CI logs.
 */
type Level = 'INFO' | 'WARN' | 'ERROR';

function log(level: Level, message: string) {
  console.log(`[${new Date().toISOString()}] [${level}] ${message}`);
}

export const logger = {
  info: (message: string) => log('INFO', message),
  warn: (message: string) => log('WARN', message),
  error: (message: string) => log('ERROR', message),
};
