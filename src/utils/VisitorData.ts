const LAST_PING_STORAGE_KEY = 'sm_last_visit_ping_at';
const MIN_PING_INTERVAL_MS = 5 * 60 * 1000;

export interface TrackVisitOptions {
    clientSessionId?: string | null;
    apiBase?: string;
    force?: boolean;
}

export async function logVisit(options: TrackVisitOptions = {}): Promise<void> {
    const apiBase = options.apiBase ?? '/api';
    const clientSessionId = options.clientSessionId?.trim() || undefined;

    if (!options.force) {
        try {
            const lastPingRaw = sessionStorage.getItem(LAST_PING_STORAGE_KEY) || localStorage.getItem(LAST_PING_STORAGE_KEY);
            const lastPingMs = lastPingRaw ? Number(lastPingRaw) : 0;
            if (lastPingMs > 0 && Date.now() - lastPingMs < MIN_PING_INTERVAL_MS) {
                return;
            }
        } catch {
            //Empty to not be blocking on storage errors
        }
    }

    try {
        const response = await fetch(`${apiBase}/visit`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                clientSessionId,
            }),
            keepalive: true,
        });

        if (response.ok) {
            const nowStr = String(Date.now());
            try {
                sessionStorage.setItem(LAST_PING_STORAGE_KEY, nowStr);
                localStorage.setItem(LAST_PING_STORAGE_KEY, nowStr);
            } catch {
                //Empty to not be blocking on storage errors
            }
        }
    } catch {
        //Empty to not be blocking on network errors
    }
}