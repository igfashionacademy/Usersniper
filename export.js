// Export helpers: TXT, CSV, JSON and clipboard
(function () {
  "use strict";

  function csvEscape(value) {
    const text = String(value == null ? "" : value);
    return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }

  // One available username per line
  function availableText(results) {
    return results
      .filter(function (r) { return r.status === "AVAILABLE"; })
      .map(function (r) { return r.username; })
      .join("\n");
  }

  function toCsv(results) {
    const lines = ["username,status,checked_at,mode,note"];
    results.forEach(function (r) {
      lines.push([r.username, r.status, r.checkedAt || "", r.mode, r.note || ""].map(csvEscape).join(","));
    });
    return lines.join("\n");
  }

  function toJson(results) {
    return JSON.stringify(results, null, 2);
  }

  function stamp() {
    return new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  }

  // Trigger a file download in the browser
  function download(baseName, extension, text, mime) {
    const blob = new Blob([text], { type: mime + ";charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = baseName + "-" + stamp() + "." + extension;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // Copy text, with a fallback for older browsers
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      area.remove();
      return ok;
    }
  }

  window.DUC_Export = {
    availableText: availableText,
    toCsv: toCsv,
    toJson: toJson,
    download: download,
    copy: copy
  };
})();
