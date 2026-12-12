type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

function formatError(err: unknown): Record<string, unknown> | string {
  if (err instanceof Error) {
    return {
      name: err.name,
      message: err.message,
      stack: err.stack,
    };
  }
  return String(err);
}

function writeLog(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(meta ? { meta } : {}),
  };

  const line = JSON.stringify(entry, (_key, value) =>
    typeof value === 'bigint' ? value.toString() : value
  );

  if (level === 'ERROR') {
    console.error(line);
  } else if (level === 'WARN') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => writeLog('INFO', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => writeLog('WARN', message, meta),
  error: (message: string, err?: unknown, meta?: Record<string, unknown>) =>
    writeLog('ERROR', message, {
      ...(meta ?? {}),
      ...(err !== undefined ? { error: formatError(err) } : {}),
    }),
  debug: (message: string, meta?: Record<string, unknown>) => {
    if (process.env.LOG_LEVEL?.toLowerCase() === 'debug') {
      writeLog('DEBUG', message, meta);
    }
  },
};
