(() => {
  const THEME_KEY = "monaa_co_theme";
  const AUTH_HEALTH_URL = "https://auth.monaafor.me/health";
  const MCP_EDGE_URL = "https://monaa.dev/mcp";
  const CURSOR_CONFIG_JSON = JSON.stringify({ url: MCP_EDGE_URL });

  const root = document.documentElement;
  const toggleBtn = document.getElementById("theme-toggle");
  const toggleLabel = document.getElementById("theme-label");
  const metaTheme = document.getElementById("meta-theme-color");
  const toast = document.getElementById("copy-toast");
  const cursorLink = document.getElementById("cursor-deeplink");

  let toastTimer = null;

  function applyTheme(theme) {
    const resolved = theme === "dark" ? "dark" : "light";
    root.setAttribute("data-theme", resolved);
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", String(resolved === "dark"));
    }
    if (toggleLabel) {
      toggleLabel.textContent = resolved === "dark" ? "Light" : "Dark";
    }
    if (metaTheme) {
      metaTheme.setAttribute("content", resolved === "dark" ? "#0E0E0D" : "#FAF9F5");
    }
  }

  function initTheme() {
    let saved = null;
    try {
      saved = window.localStorage.getItem(THEME_KEY);
    } catch (_err) {
      saved = null;
    }
    if (saved === "dark" || saved === "light") {
      applyTheme(saved);
      return;
    }
    const prefersDark =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(prefersDark ? "dark" : "light");
  }

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        window.localStorage.setItem(THEME_KEY, next);
      } catch (_err) {
        // ignore storage errors in restricted contexts
      }
    });
  }

  if (cursorLink) {
    const encoded = window.btoa(CURSOR_CONFIG_JSON);
    cursorLink.href = `cursor://anysphere.cursor-deeplink/mcp/install?name=monaa&config=${encodeURIComponent(encoded)}`;
  }

  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, 2200);
  }

  async function copyValue(value, label) {
    try {
      await navigator.clipboard.writeText(value);
      showToast(`Copied ${label}`);
    } catch (_err) {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showToast(`Copied ${label}`);
      } catch (_e2) {
        showToast("Copy failed — select text manually");
      }
      document.body.removeChild(ta);
    }
  }

  document.querySelectorAll("[data-copy-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-copy-target");
      const el = id ? document.getElementById(id) : null;
      if (!el) return;
      copyValue(el.textContent.trim(), "config");
    });
  });

  document.querySelectorAll("[data-copy-text]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const text = btn.getAttribute("data-copy-text") || "";
      if (!text) return;
      copyValue(text, "URL");
    });
  });

  function setBadge(pillId, textId, state, label) {
    const pill = document.getElementById(pillId);
    const text = document.getElementById(textId);
    if (pill) pill.setAttribute("data-state", state);
    if (text) text.textContent = label;
  }

  async function pollAuthGateway() {
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(AUTH_HEALTH_URL, {
        cache: "no-store",
        signal: ctrl.signal,
      });
      window.clearTimeout(timer);
      if (!res.ok) {
        setBadge("badge-auth", "badge-auth-text", "offline", `HTTP ${res.status}`);
        setBadge("badge-google", "badge-google-text", "offline", "Unavailable");
        return;
      }
      const data = await res.json();
      setBadge("badge-auth", "badge-auth-text", data.ok ? "online" : "offline", data.ok ? "Online" : "Degraded");
      if (data.google_gis_ready || data.google_configured) {
        setBadge("badge-google", "badge-google-text", "online", "Ready (1-click)");
      } else {
        setBadge("badge-google", "badge-google-text", "pending", "Client ID pending");
      }
      const kidEl = document.getElementById("badge-kid");
      if (kidEl && typeof data.jwks_kid === "string" && data.jwks_kid.length > 0) {
        kidEl.textContent = `kid ${data.jwks_kid.slice(0, 8)}`;
      }
    } catch (_err) {
      setBadge("badge-auth", "badge-auth-text", "offline", "Unreachable");
      setBadge("badge-google", "badge-google-text", "pending", "Awaiting gateway");
    }
  }

  async function pollMcpEdge() {
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(MCP_EDGE_URL, {
        method: "OPTIONS",
        cache: "no-store",
        signal: ctrl.signal,
      });
      window.clearTimeout(timer);
      if (res.status >= 200 && res.status < 500) {
        setBadge("badge-mcp", "badge-mcp-text", "online", "Edge reachable");
      } else {
        setBadge("badge-mcp", "badge-mcp-text", "offline", `HTTP ${res.status}`);
      }
    } catch (_err) {
      setBadge("badge-mcp", "badge-mcp-text", "offline", "Unreachable");
    }
  }

  initTheme();
  pollAuthGateway();
  pollMcpEdge();
})();
