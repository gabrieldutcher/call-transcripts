# Call Transcripts – Auto-save Krisp transcripts

Save Krisp meeting transcripts automatically whenever they’re generated, using Krisp’s webhook and (optionally) Cursor MCP.

**Save location (local):** `C:\Users\GabrielWeeks\Desktop\Cursor Projects\Call Transcripts\transcripts\`

---

## Deploy to the cloud (set-and-forget, no windows to keep open)

Deploy the webhook server to **Render** (free tier). You get a permanent URL; set it once in Krisp and transcripts save 24/7. No need to keep any windows open on your PC.

### 1. Push this project to GitHub

If you haven’t already:

- Create a new repo on [GitHub](https://github.com/new) (e.g. `call-transcripts`).
- In your project folder:
  ```bash
  git init
  git add .
  git commit -m "Krisp transcript webhook"
  git remote add origin https://github.com/YOUR_USERNAME/call-transcripts.git
  git push -u origin main
  ```
  (Use your repo URL and branch name if different.)

### 2. Deploy on Render

1. Go to [Render](https://render.com) and sign up or log in.
2. **Dashboard** → **New** → **Web Service**.
3. Connect your **GitHub** account and select the **call-transcripts** repo (or the repo you pushed).
4. Use these settings:
   - **Name:** `krisp-transcripts` (or any name).
   - **Runtime:** Node.
   - **Build command:** `npm install`
   - **Start command:** `npm start`
   - **Instance type:** Free.
5. Click **Create Web Service**. Wait for the first deploy to finish.
6. Copy your service URL (e.g. `https://krisp-transcripts-xxxx.onrender.com`).

### 3. Set the webhook in Krisp

1. In Krisp: **Integrations** → **Webhook** → Create or edit your webhook.
2. **Webhook URL:** `https://YOUR-RENDER-URL.onrender.com/krisp-webhook`  
   (Replace with your actual Render URL.)
3. **Trigger events:** Transcript created.
4. Save.

From now on, every new transcript is sent to your Render app and saved there. You don’t need to keep any windows open on your computer.

### 4. Store transcripts locally (sync to your PC)

Krisp sends transcripts to Render 24/7. To **save them into your local folder** (`C:\Users\GabrielWeeks\Desktop\Cursor Projects\Call Transcripts\transcripts\`), run the sync script from your project folder:

```bash
npm run sync
```

This pulls any new transcripts from Render into your local `transcripts/` folder. Run it whenever you want local copies (e.g. after a meeting, or once a day).

**Optional – run sync automatically:** You can run `npm run sync` on a schedule (e.g. Windows Task Scheduler every 30 minutes or at logon) so new transcripts appear locally without opening a browser or Render.

**Custom Render URL:** If your app is at a different URL, set it before running sync:
```bash
set RENDER_URL=https://your-app.onrender.com
npm run sync
```
(Or create a `.env` file with `RENDER_URL=https://call-transcripts.onrender.com`; the script uses that URL by default.)

### 5. View transcripts in the browser (optional)

- Open **https://YOUR-RENDER-URL.onrender.com/transcripts** to list and download transcripts from Render.  
- Prefer local copies? Use **npm run sync** (above) so everything lives in your project’s `transcripts/` folder.

---

## Run the automation (one-click, on your PC)

To save every new transcript to the folder above:

1. **Run the automation script** (starts webhook server + tunnel in two windows):
   ```powershell
   .\start-automation.ps1
   ```
   Or right-click `start-automation.ps1` → **Run with PowerShell**.

2. **Copy the public URL** from the **Tunnel** window (e.g. `https://something.loca.lt`).

3. **In Krisp:** Integrations → Webhook → Create/Edit webhook:
   - **Webhook URL:** `https://<that-url>/krisp-webhook`
   - **Trigger events:** Transcript created  
   - Save.

4. **Leave both windows open.** Every time Krisp creates a transcript, it’s saved to `transcripts\` automatically.

To stop: close both PowerShell windows.

---

## Option 1: Webhook (manual start)

Krisp sends a POST to your URL when a transcript is created. This project runs a small server that receives that webhook and writes each transcript to the `transcripts/` folder.

### 1. Start the webhook server

```bash
npm start
```

Server runs at **http://localhost:3847**.  
Webhook path: **http://localhost:3847/krisp-webhook**

### 2. Expose the server to the internet (required for Krisp)

Krisp can’t reach `localhost`, so expose your machine with a tunnel, e.g. [ngrok](https://ngrok.com):

```bash
ngrok http 3847
```

Use the HTTPS URL ngrok gives you, e.g. `https://abc123.ngrok.io`, and set your webhook URL to:

**https://&lt;your-ngrok-host&gt;/krisp-webhook**

### 3. Configure the webhook in Krisp

1. In Krisp, go to **Integrations** → **Webhook** → **Connect** (or **Create Webhook**).
2. **Webhook name:** e.g. `Save transcripts to Cursor`
3. **Webhook URL:** `https://<your-ngrok-host>/krisp-webhook`
4. **Trigger events:** leave as **Transcript created**.
5. **Request headers:** only if your endpoint requires auth (this server does not).
6. Click **Create**.

Each time a transcript is created, Krisp will POST to that URL. The server will:

- Save the full JSON to `transcripts/<date>_<title>.json`
- If it can detect transcript text, also save `transcripts/<date>_<title>.md`

---

## Option 2: Cursor MCP (fetch and save transcripts on demand)

Add Krisp’s MCP in Cursor so the AI can **fetch transcripts and save them locally** when you ask (e.g. “save my Krisp transcripts” or “pull the Revenue Team transcript”).

### 1. Add the Krisp MCP in Cursor

- **Cursor** → **Settings** → **MCP** → add a new MCP server:
  - **Server URL:** `https://mcp.krisp.ai/mcp`
  - **Client ID:** `cursor`

### 2. Ask to save transcripts

Once the MCP is connected, you can say:

- “Save my Krisp transcripts” / “Pull my Krisp transcripts”
- “Save the Revenue Team - Weekly Pulse transcript”

The AI will use the Krisp MCP to list/fetch transcript data and write each one into `transcripts/` (same folder and naming as the webhook: `<date>_<title>.json` and optionally `.md`).

- **MCP** = on-demand: you ask, and the AI fetches and saves. No tunnel or server needed.
- **Webhook** = automatic: every new transcript is pushed to your server and saved. Requires the server and a public URL (e.g. ngrok).

---

## Files

| File / folder           | Purpose |
|-------------------------|--------|
| `render.yaml`           | Optional Render deployment config |
| `sync-transcripts.js`   | Pulls transcripts from Render into local `transcripts/` (run `npm run sync`) |
| `start-automation.ps1`  | One-click: starts webhook server + tunnel (run this for auto-save on your PC) |
| `server.js`             | Webhook HTTP server; receives POSTs and writes to `transcripts/` |
| `transcripts/`          | Saved transcript JSON and Markdown (local copies after sync) |
| `package.json`           | Scripts to run the server and sync |

---

## Tips

- Keep the **ngrok** window open while you want auto-save to work. Restarting ngrok changes the URL, so update the webhook URL in Krisp if you get a new ngrok host.
- For a permanent URL without running ngrok on your PC, deploy `server.js` to a host that accepts HTTP POST (e.g. a small Node app on Railway, Render, or a VPS) and use that URL in Krisp.
- If Krisp’s payload shape changes, the server still saves the raw JSON; only the optional `.md` extraction might need updating.
