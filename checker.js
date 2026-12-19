// Availability checks: live (through the Worker proxy) and demo (simulated)
(function () {
  "use strict";

  // Wait for a number of milliseconds, cancelable with an AbortSignal
  function sleep(ms, signal) {
    return new Promise(function (resolve, reject) {
      if (signal && signal.aborted) {
        reject(new DOMException("Aborted", "AbortError"));
        return;
      }
      const timer = setTimeout(resolve, ms);
      if (signal) {
        signal.addEventListener("abort", function () {
          clearTimeout(timer);
          reject(new DOMException("Aborted", "AbortError"));
        }, { once: true });
      }
    });
  }

  // Live check. Returns { state: "AVAILABLE" | "TAKEN" | "RATE_LIMITED" | "ERROR" }
  async function live(username, workerUrl, signal) {
    const res = await fetch(workerUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: username }),
      signal: signal
    });

    if (res.status === 429) {
      const data = await res.json().catch(function () { return {}; });
      const seconds = Number(data.retry_after || data.retryAfter || 5);
      return { state: "RATE_LIMITED", retryAfter: isFinite(seconds) ? seconds : 5 };
    }

    if (!res.ok) {
      return { state: "ERROR", message: "Request failed (" + res.status + ")" };
    }

    const body = await res.json().catch(function () { return null; });
    if (body && typeof body.taken === "boolean") {
      return { state: body.taken ? "TAKEN" : "AVAILABLE" };
    }
    return { state: "ERROR", message: "Unexpected response" };
  }

  // Demo check. Results are random and not real.
  async function demo(username, signal) {
    await sleep(150 + Math.random() * 250, signal);
    return { state: Math.random() < 0.92 ? "TAKEN" : "AVAILABLE" };
  }

  window.DUC_Checker = { sleep: sleep, live: live, demo: demo };
})();
