(() => {
  let host;
  let shadow;
  let panel;
  let pending;
  let selectionVersion = 0;
  let anchor;

  function close() {
    clearTimeout(pending);
    selectionVersion += 1;
    host?.remove();
    host = null;
    shadow = null;
    panel = null;
  }

  function position() {
    const gap = 8;
    const { width, height } = host.getBoundingClientRect();
    const above = anchor.top - height - gap;
    const below = anchor.bottom + gap;
    const top = below + height <= innerHeight - gap || above < gap ? below : above;
    host.style.setProperty("top", `${Math.max(gap, Math.min(top, innerHeight - height - gap))}px`, "important");
    host.style.setProperty("left", `${Math.max(gap, Math.min(anchor.left, innerWidth - width - gap))}px`, "important");
  }

  function add(parent, tag, text, className) {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    parent.append(element);
    return element;
  }

  function mount() {
    if (!host) {
      host = document.createElement("div");
      host.style.cssText = "all:initial!important;position:fixed!important;display:block!important;z-index:2147483647!important;";
      shadow = host.attachShadow({ mode: "closed" });
      const style = new CSSStyleSheet();
      style.replaceSync(`
        * { box-sizing: border-box; }
        .panel { max-height: min(420px, calc(100dvh - 16px)); overflow: auto;
          padding: 14px 16px; background: #fff; color: #18273b; border: 1px solid #cbd6e0;
          border-radius: 14px; box-shadow: 0 8px 28px #10273833;
          font: 14px/1.55 system-ui, sans-serif; text-align: start; overflow-wrap: anywhere; }
        header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
        h2 { font-size: 17px; margin: 0; }
        h3 { font-size: 13px; color: #315675; margin: 12px 0 2px; }
        p { margin: 4px 0; white-space: pre-wrap; }
        ol { margin: 4px 0; padding-inline-start: 22px; }
        li + li { margin-top: 8px; }
        .translation { color: #415369; }
        button { font: inherit; cursor: pointer; background: #edf4fa; color: #234969;
          border: 0; border-radius: 6px; padding: 3px 8px; }
        .close { font-size: 18px; line-height: 1; }
        .bulb { display: grid; place-items: center; width: 40px; height: 40px; padding: 0;
          border: 1px solid #cbd6e0; border-radius: 50%; background: #fff8df;
          box-shadow: 0 4px 14px #10273833; font: 20px/1 system-ui, sans-serif; }
        .bulb:hover { background: #ffecab; }
        .bulb:focus-visible { outline: 2px solid #234969; outline-offset: 2px; }
      `);
      shadow.adoptedStyleSheets = [style];
      document.documentElement.append(host);
    }
  }

  function show(title) {
    mount();
    if (!panel) {
      shadow.replaceChildren();
      host.style.setProperty("width", "min(360px, calc(100vw - 16px))", "important");
      panel = add(shadow, "section", "", "panel");
      panel.lang = "zh-Hant";
      panel.dir = "ltr";
      panel.setAttribute("role", "region");
      panel.setAttribute("aria-label", "選取翻譯");
      panel.setAttribute("aria-live", "polite");
    }

    panel.replaceChildren();
    const header = add(panel, "header", "");
    add(header, "h2", title).dir = "auto";
    const dismiss = add(header, "button", "×", "close");
    dismiss.type = "button";
    dismiss.setAttribute("aria-label", "關閉翻譯");
    dismiss.addEventListener("click", close);
  }

  function render(result, text) {
    switch (result?.kind) {
      case "skip":
        close();
        return;
      case "word": {
        show(text);
        add(panel, "h3", "詞義");
        add(panel, "p", result.meaning);
        add(panel, "h3", "用法");
        add(panel, "p", result.usage);
        add(panel, "h3", "例句");
        const list = add(panel, "ol", "");
        for (const example of result.examples) {
          const item = add(list, "li", "");
          add(item, "p", example.original).dir = "auto";
          add(item, "p", example.translation, "translation");
        }
        break;
      }
      case "translation":
        show("繁體中文");
        add(panel, "p", result.translation);
        break;
      case "setup": {
        show("設定翻譯");
        add(panel, "p", result.message ?? (result.invalid
          ? "請確認 API 金鑰和模型存取權限。"
          : "請先在設定中選擇並設定翻譯服務。"));
        const settings = add(panel, "button", "開啟設定");
        settings.type = "button";
        settings.addEventListener("click", () => chrome.runtime.sendMessage({ type: "open-options" }).catch(() => {}));
        break;
      }
      default:
        show("翻譯失敗");
        add(panel, "p", result?.message ?? "請重新整理網頁後再試。");
    }
    position();
  }

  function offerTranslation() {
    const selection = window.getSelection();
    const text = selection?.toString().trim();
    if (!text || !/\p{L}/u.test(text) || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    const start = range.startContainer;
    const element = start.nodeType === Node.ELEMENT_NODE ? start : start.parentElement;
    const languageHint = element?.closest("[lang]")?.lang || document.documentElement.lang;
    const letters = text.replace(/[^\p{L}]/gu, "");
    if (/^\p{Script=Han}+$/u.test(letters) && !/^(ja|ko)(-|$)/i.test(languageHint)) return;

    const bounds = range.getBoundingClientRect();
    anchor = {
      top: Math.max(0, bounds.top),
      bottom: Math.max(0, Math.min(innerHeight, bounds.bottom)),
      left: bounds.left
    };
    mount();
    const bulb = add(shadow, "button", "💡", "bulb");
    bulb.type = "button";
    bulb.title = "翻譯選取文字";
    bulb.setAttribute("aria-label", bulb.title);
    bulb.addEventListener("mousedown", (event) => event.preventDefault());
    bulb.addEventListener("click", () => translateSelection(text, languageHint), { once: true });
    position();
  }

  async function translateSelection(text, languageHint) {
    const version = ++selectionVersion;
    show("查詢中…");
    position();
    let result;
    try {
      result = await chrome.runtime.sendMessage({ type: "translate-selection", text, languageHint });
    } catch {
      result = { kind: "error", message: "請重新整理網頁後再試。" };
    }
    if (selectionVersion === version) render(result, text);
  }

  let selecting = false;
  const isEditable = (event) => event.composedPath().some((node) =>
    node instanceof Element && (node.isContentEditable || node.matches("input, textarea, select")));

  window.addEventListener("pointerdown", (event) => {
    selecting = event.isTrusted && event.pointerType === "mouse" && event.button === 0 &&
      event.target !== host && !isEditable(event);
    if (event.target !== host) close();
  }, true);

  window.addEventListener("pointerup", (event) => {
    if (!selecting || !event.isTrusted || event.pointerType !== "mouse" || event.button !== 0) return;
    selecting = false;
    if (event.target === host || isEditable(event)) return;
    pending = setTimeout(offerTranslation, 160);
  }, true);

  window.addEventListener("pointercancel", () => { selecting = false; }, true);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  }, true);
  window.addEventListener("resize", close);
  window.addEventListener("scroll", (event) => {
    if (event.target !== host) close();
  }, true);
})();
