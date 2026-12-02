/** 轻量结构化日志（按 LOG_LEVEL 过滤，不引入第三方日志库）。 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const RANK: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function currentLevel(): LogLevel {
  const raw = (process.env.LOG_LEVEL ?? 'info').toLowerCase();
  if (raw === 'debug' || raw === 'info' || raw === 'warn' || raw === 'error') return raw;
  return 'info';
}

export type Logger = {
  debug(msg: string, meta?: unknown): void;
  info(msg: string, meta?: unknown): void;
  warn(msg: string, meta?: unknown): void;
  error(msg: string, meta?: unknown): void;
};

function emit(level: LogLevel, scope: string, msg: string, meta?: unknown): void {
  if (RANK[level] < RANK[currentLevel()]) return;
  const ts = new Date().toISOString();
  const prefix = `${ts} [${level.toUpperCase()}] [${scope}] ${msg}`;
  if (meta === undefined) {
    const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
    fn(prefix);
    return;
  }
  let extra: string;
  if (meta instanceof Error) {
    extra = meta.stack ?? meta.message;
  } else {
    try {
      extra = JSON.stringify(meta);
    } catch {
      extra = String(meta);
    }
  }
  const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
  fn(`${prefix} ${extra}`);
}

export function logger(scope: string): Logger {
  return {
    debug: (msg, meta) => emit('debug', scope, msg, meta),
    info: (msg, meta) => emit('info', scope, msg, meta),
    warn: (msg, meta) => emit('warn', scope, msg, meta),
    error: (msg, meta) => emit('error', scope, msg, meta),
  };
}
