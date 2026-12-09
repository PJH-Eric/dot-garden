# 點點花園 Dot Garden

四種連點解謎，一個花園：

| 玩法 | 類型 | 關卡 |
|---|---|---|
| 花徑相連 | 網格填滿（同色端點用管線連起來、填滿每一格、不交叉） | 500 關（5 難度 × 100） |
| 點點消消 | 闖關消除（相鄰同色連線消除、圍成方形同色全消；冰塊、石塊、種子落地） | 500 關（5 難度 × 100） |
| 一筆繞園 | 一筆畫（每條線只走一次） | 500 關（5 難度 × 100） |
| 點點成畫 | 數字連點（照順序連完浮現插畫，100 張原創向量插畫；每難度 25 張畫各出現 4 次，點數遞增，並以左右鏡像與倒序編號變化；神話難度沿用困難的 25 張、點數加倍） | 500 關（5 難度 × 100） |

每種玩法分幼幼／簡單／普通／困難／神話五段，依序解鎖、每段第一關都能直接玩。
每個玩法點進去都有四種模式：**闖關**（依序解鎖）、**單機隨機**（選難度，每次一題新的，記最佳時間）、**線上同題競速**（2–6 人、觀戰、邀請連結、房間聊天、大廳聊天室）與**每日挑戰**（台北時間換日，四種各一題）。

## 啟動

```bash
npm install
npm start            # http://localhost:3110（同網段裝置看終端機印出的網址）
```

Windows 可直接雙擊 `啟動遊戲.bat`。

## 測試

```bash
npm test             # 規則測試（2000 關全部可解、可重播）＋線上流程實測
```

## 架構

- `public/js/rules/` 規則核心（瀏覽器與伺服器共用）：關卡由「玩法＋編號／種子」決定性產生，題目一定有解
  - `flow.js` backbite 隨機漢彌頓路徑切段；`line.js` 隨機走線＋Fleury 提示；`dots.js` 可重播的消除盤面；`pix.js`＋`pix-art.js` 插畫取樣
- `public/js/views/` 四種 SVG 盤面；`app.js` 畫面流程；`online.js`／`online-ui.js` 線上
- `server.js`＋`lib/rooms.js` 房間與比賽；伺服器重新驗證每份答案（點點消消整串重播）
- `public/js/config.js` 是唯一的 server URL 入口（`?server=`、建置注入、同源）
- 只有進入線上大廳才會連線；首頁、單機、每日挑戰完全不碰網路，也沒有 `/api/presence`

## 部署（GitHub Pages＋Render）

1. Render：New → Blueprint 指向本 repo（`render.yaml`，region singapore、`/health` 健康檢查）
2. GitHub：Settings → Secrets and variables → Actions → Variables 新增 `GAME_SERVER_URL`（Render 服務的 https 網址）
3. push 到 `main`，`deploy-pages.yml` 會把網址注入 `public/js/config.js` 再發佈 `public/`

免費方案會休眠，第一次進大廳要等喚醒；房間只存在記憶體，重啟會清空。

## 授權與第三方

- 程式與插畫：MIT（插畫全部為本專案原創向量圖）
- 音效與背景音樂：Web Audio 即時合成，沒有外部音檔
- `public/js/vendor/html2canvas.min.js`：html2canvas 1.4.1，MIT 授權
- `public/js/result-share.js`、`public/js/lobby-chat.js`、`lib/lobby-chat.js`、`public/js/server-outage.js`：小遊戲系列共用元件，原樣沿用，請勿在單一遊戲內修改
