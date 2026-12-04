// Conservative account sub-budgets. All counters reset in UTC, except stored bytes.
export const STORAGE_BYTES = 2_500_000_000;
export const MONTHLY_A = 25_000;
export const MONTHLY_B = 2_000_000;
const READ_BATCH = 64;

export function month(now = new Date()) {
    return now.toISOString().slice(0, 7);
}

export class MediaBudget {
    constructor(ctx) {
        this.storage = ctx.storage;
        this.sql = ctx.storage.sql;
        this.sql.exec('CREATE TABLE IF NOT EXISTS counts (name TEXT PRIMARY KEY, value INTEGER NOT NULL)');
        this.sql.exec('CREATE TABLE IF NOT EXISTS reserved (key TEXT PRIMARY KEY, size INTEGER NOT NULL)');
    }

    value(key) {
        return [...this.sql.exec('SELECT value FROM counts WHERE name = ?', key)][0]?.value ?? 0;
    }

    set(key, value) {
        this.sql.exec('INSERT INTO counts VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET value=excluded.value', key, value);
    }

    fetch(request) {
        const url = new URL(request.url);
        const type = url.pathname;
        const period = month();
        const result = this.storage.transactionSync(() => {
            if (type === '/reads') {
                const key = period + ':B';
                const count = this.value(key);
                const granted = Math.max(0, Math.min(READ_BATCH, MONTHLY_B - count));
                if (granted) this.set(key, count + granted);
                return { period, granted };
            }
            if (type === '/inventory') {
                const bytes = Number(url.searchParams.get('bytes'));
                if (Number.isSafeInteger(bytes) && bytes >= 0 && url.searchParams.has('bytes')) {
                    this.set('bytes', Math.max(bytes, this.value('bytes')));
                    this.set('initialized', 1);
                    return { allowed: true };
                }
            }
            const key = period + ':A';
            const count = this.value(key);
            if (count >= MONTHLY_A) return { allowed: false };
            if (type === '/put') {
                const digest = url.searchParams.get('key');
                const size = Number(url.searchParams.get('size'));
                const reserved = [...this.sql.exec('SELECT size FROM reserved WHERE key = ?', digest)][0];
                if (!this.value('initialized') || !Number.isSafeInteger(size) || size < 1 ||
                    (reserved && reserved.size !== size)) return { allowed: false };
                if (!reserved) {
                    const bytes = this.value('bytes') + size;
                    if (bytes > STORAGE_BYTES) return { allowed: false };
                    this.sql.exec('INSERT INTO reserved VALUES (?, ?)', digest, size);
                    this.set('bytes', bytes);
                }
            }
            this.set(key, count + 1);
            return { allowed: true };
        });
        return Response.json(result);
    }
}

export async function budget(env, action, params = {}) {
    const object = env.BUDGET.getByName('pages-media');
    const result = await object.fetch('https://budget.internal/' + action + '?' + new URLSearchParams(params));
    if (!result.ok) throw new Error('Media budget unavailable');
    return result.json();
}

let lease;
let pending;
let retryAt = 0;
export async function canRead(env) {
    const period = month();
    if (!lease || lease.period !== period || !lease.granted) {
        if (Date.now() < retryAt) return false;
        if (!pending) pending = budget(env, 'reads').then(next => {
            lease = next;
            if (!next.granted) retryAt = Date.now() + 60000;
        }).catch(() => { retryAt = Date.now() + 60000; }).finally(() => { pending = null; });
        await pending;
    }
    if (lease?.period !== period || !lease.granted) return false;
    lease.granted--;
    return true;
}
