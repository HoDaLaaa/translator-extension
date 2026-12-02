# 選取翻譯

在 Chrome 的一般 HTTP 或 HTTPS 網頁上，用滑鼠拖曳選取外文，或雙擊選取一個單字。點擊選取範圍旁的燈泡才會開始翻譯，結果會顯示在選取範圍附近。單字會附上詞義、用法和兩組原文例句及繁體中文對照。按 Esc 或點擊燈泡或浮窗之外即可關閉。

## 安裝

1. 在 Chrome 開啟 `chrome://extensions` 並啟用「開發人員模式」。
2. 按「載入未封裝項目」，選擇含有 `manifest.json` 的專案資料夾。
3. 點擊工具列中的「選取翻譯」圖示開啟設定。選擇服務、填寫模型與所需資訊，然後儲存。
4. 重新整理安裝前已經開啟的網頁，再選取一段外文並點擊燈泡。

## 翻譯服務

| 服務 | 設定 |
| --- | --- |
| OpenAI | OpenAI API 金鑰。預設模型為 `gpt-4o-mini`。 |
| Google Gemini | Gemini Developer API 金鑰。預設模型為 `gemini-3.5-flash-lite`。 |
| 自訂端點 | OpenAI 相容的 Chat Completions 完整網址、模型名稱和選填的 Bearer 金鑰。例如 `http://localhost:11434/v1/chat/completions`。儲存時須授予端點主機存取權限。 |

自訂端點須支援以 POST 接受 `model` 與 `messages`，並在 `choices[0].message.content` 傳回模型文字。使用金鑰的遠端端點須使用 HTTPS。請把金鑰填在獨立欄位，避免把憑證放在網址裡。

服務、模型及端點設定會保留。API 金鑰只在目前 Chrome 工作階段保存，重新啟動 Chrome 後須重新輸入。點擊燈泡後，選取的文字和網頁語言提示才會送到所選服務。

每次最多選取 4,000 個字元。Chrome 內部頁面、網頁商店與表單輸入欄位無法使用。純漢字在網頁未標示日文或韓文時預設視為中文。
