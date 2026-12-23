# Magick Entertainments Live Quiz — Render deployment starter

A browser-based live quiz with three pages:
- `/host.html` — quizmaster dashboard
- `/screen.html` — projector / TV display
- `/player.html` — audience join and answer page

Players need only a web browser. No app installation or account is required.

## Deploy to Render (no custom domain needed)

1. Sign in to GitHub and create a **private** repository named `magick-entertainments-quiz`.
2. Upload **all the files inside this project folder** to the top level of that repository. Make sure `server.js`, `package.json`, and `render.yaml` are at the repository root (not inside another folder).
3. Sign in to Render and choose **New → Blueprint**. Connect your GitHub account and select `magick-entertainments-quiz`.
4. Render will read `render.yaml`. When prompted, set `HOST_PIN` to a private password of at least 8 characters. Do not send this password to anyone or put it in the GitHub files.
5. Start the deployment. Render will give you a public `https://...onrender.com` address.
6. Open that address followed by `/host.html` for the quizmaster, `/screen.html` on the projector/TV computer, and `/player.html` for players. Players use the same player page and enter the game code.

## Important

- The included Render blueprint uses the free service plan. Free services can spin down when idle, so they may take time to wake. For a live event, use an always-on paid instance.
- This is a deployment-ready **starter**, not the full product brief or a production-certified commercial platform.
- Live game state is held in memory. Restarting/redeploying the service loses the current game and players. Do not deploy multiple instances of this version.
- Use HTTPS (Render provides it) and keep the host PIN private. The correct answer is withheld from public game state until the host reveals it.
- Before commercial use, add persistent storage, stronger host authentication/rate limiting, privacy and retention controls, backups, and a full security/load test.

## Local testing

Requires Node.js 18 or newer:

```bash
npm install
HOST_PIN=2468 npm start
```

Open `http://localhost:3000/host.html`. The local development PIN is `2468` unless overridden.
