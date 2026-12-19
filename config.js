// Global app configuration
window.DUC_CONFIG = {
  // Paste your Cloudflare Worker URL here, for example:
  // "https://username-proxy.yourname.workers.dev"
  // This Worker is already deployed. If this is empty the app starts in demo mode.
  workerUrl: "https://username-checker-proxy.leoneghertu2.workers.dev",

  // Lowest delay allowed between two checks, in milliseconds
  minDelayMs: 1000,

  // How many times a failed check is retried before it stays PENDING
  maxRetries: 3,

  // Maximum number of rows drawn in the results list
  maxRows: 300
};
