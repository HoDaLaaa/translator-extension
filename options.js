const defaults = {
  openai: { model: "gpt-4o-mini" },
  gemini: { model: "gemini-3.5-flash-lite" },
  custom: { model: "" }
};

const form = document.querySelector("form");
const provider = document.querySelector("#provider");
const model = document.querySelector("#model");
const apiKey = document.querySelector("#api-key");
const endpoint = document.querySelector("#endpoint");
const endpointField = document.querySelector("#endpoint-field");
const keyLabel = document.querySelector("#key-label");
const status = document.querySelector("#status");
const save = document.querySelector("button");
let settings;
let displayedProvider;

function showProvider() {
  displayedProvider = provider.value;
  const custom = displayedProvider === "custom";
  const config = settings.providers[displayedProvider] ?? defaults[displayedProvider];
  model.value = config.model;
  apiKey.value = config.apiKey ?? "";
  apiKey.required = !custom;
  endpoint.value = config.endpoint ?? "";
  endpointField.hidden = !custom;
  endpoint.disabled = !custom;
  endpoint.required = custom;
  keyLabel.textContent = custom ? "API 金鑰（選填）" : "API 金鑰";
  status.textContent = "";
}

provider.addEventListener("change", showProvider);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const active = displayedProvider;
  const config = { model: model.value.trim(), apiKey: apiKey.value.trim() };
  if (!config.model || (active !== "custom" && !config.apiKey)) {
    status.textContent = "請填寫模型和所需的 API 金鑰。";
    return;
  }
  if (active === "custom") {
    const url = new URL(endpoint.value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.hash) {
      status.textContent = "請輸入 HTTP 或 HTTPS 網址，並將金鑰填在獨立欄位。";
      return;
    }
    if (config.apiKey && (url.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) {
      status.textContent = "帶有金鑰的遠端自訂端點須使用 HTTPS。";
      return;
    }
    config.endpoint = url.href;
    config.permission = `${url.protocol}//${url.hostname}/*`;
  }

  save.disabled = true;
  provider.disabled = true;
  try {
    if (config.permission && !await chrome.permissions.request({ origins: [config.permission] })) {
      status.textContent = "尚未授權自訂端點，設定未儲存。";
      return;
    }
    const providers = { ...settings.providers, [active]: config };
    const publicProviders = Object.fromEntries(Object.entries(providers).map(([name, entry]) => {
      const { apiKey: secret, ...publicConfig } = entry;
      return [name, publicConfig];
    }));
    await chrome.storage.local.set({ settings: { active, providers: publicProviders } });
    const next = { active, providers };
    await chrome.storage.session.set({ settings: next });
    settings = next;
    status.textContent = "已儲存。回到網頁選取文字即可使用。";
  } catch {
    status.textContent = "無法儲存設定或取得端點權限，請再試一次。";
  } finally {
    save.disabled = false;
    provider.disabled = false;
  }
});

async function load() {
  const { settings: session } = await chrome.storage.session.get("settings");
  const { settings: saved } = await chrome.storage.local.get("settings");
  settings = session ?? saved ?? { active: "openai", providers: {} };
  provider.value = settings.active;
  showProvider();
  provider.disabled = false;
  save.disabled = false;
}

load().catch(() => { status.textContent = "無法讀取設定，請重新開啟此頁。"; });
