// Retries network errors, 429 and 5xx responses. Only use it for requests that are safe to repeat.
export async function fetchWithRetry(url: string, options: RequestInit = {}, retries = 3): Promise<Response> {
    for (let attempt = 0; ; attempt++) {
        const isLastAttempt = attempt >= retries;

        try {
            const res = await fetch(url, options);
            const shouldRetry = res.status === 429 || res.status >= 500;

            if (!shouldRetry || isLastAttempt) return res;
            await res.body?.cancel();
        } catch (err) {
            if (isLastAttempt) throw err;
        }
    }
}
