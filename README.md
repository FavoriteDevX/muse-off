# Muse Off

**A simple, mobile-friendly web app that walks you through turning off Muse, Meta's AI agent, in WhatsApp on Android and iPhone.**

It shows exactly where to tap to disconnect Muse, cut its access to your other apps, stop AI training on your chats and erase what it stored. It also covers Meta AI, the separate assistant. Everything is based on WhatsApp's and Meta's official help pages.

- Works on phones, tablets and laptops (Android, iPhone, Windows, Mac, Linux)
- Installable as an app and works offline after the first visit
- No sign-in, no tracking, no server: progress is saved only in your browser
- No dependencies at runtime: plain HTML, CSS and JavaScript

> Muse Off is an independent, open-source project. It is not affiliated with, endorsed by or connected to Meta Platforms or WhatsApp. Muse, Meta AI and WhatsApp are trademarks of their owners.

---

## Contents

- [Why a guided app and not an automatic script?](#why-a-guided-app-and-not-an-automatic-script)
- [What you can do with it](#what-you-can-do-with-it)
- [How to use it](#how-to-use-it)
- [Quick answer without the app](#quick-answer-without-the-app)
- [Run it on your computer](#run-it-on-your-computer)
- [Publish it online (GitHub Pages)](#publish-it-online-github-pages)
- [Tests](#tests)
- [Project structure](#project-structure)
- [Keeping the instructions up to date](#keeping-the-instructions-up-to-date)
- [Privacy and security](#privacy-and-security)
- [Sources](#sources)

---

## Why a guided app and not an automatic script?

Because an automatic script cannot work safely:

1. **There is no API.** Neither WhatsApp nor Meta offers any interface that lets another program disconnect Muse.
2. **WhatsApp Web and the desktop apps cannot do it.** WhatsApp's help center says connecting or disconnecting Muse only works on your primary phone, so tools that control WhatsApp Web cannot reach the switch.
3. **Unofficial WhatsApp clients break the rules.** Bots that log in to your account through unofficial libraries violate WhatsApp's Terms of Service and can get your number banned.

The real off switch is a few taps inside WhatsApp. Muse Off makes those taps impossible to get wrong: the right steps for your phone, the exact button names, copy buttons for the chat commands, a progress checklist and a QR code to move from the laptop to the phone.

## What you can do with it

Pick one of four plans:

| Plan | What it does | Steps |
| --- | --- | --- |
| **Turn Muse off in WhatsApp** (recommended) | Disconnects Muse from WhatsApp and deletes the Muse chat | 2 |
| **Turn off and erase everything** | Saves a copy of your data, stops AI training, disconnects email/calendar/Facebook/Instagram and other apps, deletes saved logins, disconnects WhatsApp, deletes the chat and resets Muse | 7 |
| **Keep Muse, but lock it down** | No AI training on your chats, no access to other apps or saved logins, approval required before every action | 4 |
| **Limit Meta AI (the other assistant)** | Turns on Advanced chat privacy in sensitive chats, deletes Meta AI's copy of your chats (`/reset-ai`, `/reset-all-ais`) and links to Meta's objection forms | 3 |

Every step shows:

- numbered instructions for **Android** or **iPhone** (detected automatically, switchable at the top)
- the exact button labels, as they appear in the app
- **Copy** buttons for chat commands such as `Disconnect my WhatsApp account`
- on phones, a button that opens WhatsApp with the message already typed
- how to check that the step worked, what the step does **not** do, and the official source

Also included: a FAQ (can the icon be hidden? does uninstalling the Muse app turn it off? is Muse the same as Meta AI?), sharing, printing, a copyable checklist and a progress reset.

## How to use it

**On your phone:** open the site, tap **Start now** and follow the steps. Tap **Done, next step** after each one. You can add it to your home screen (Android: browser menu › *Install app* or *Add to Home screen*; iPhone: Share › *Add to Home Screen*).

**On a laptop:** open the site and pick a plan. Because WhatsApp only allows disconnecting Muse on your primary phone, a **QR code** appears: scan it with the phone's camera and the same plan opens there. You can read the steps on the big screen while you tap on the phone.

**Helping someone else:** use **Share this guide**, **Copy checklist** (plain text you can send by message) or **Print**. Links keep the chosen plan and phone type, for example `…/?plan=full&platform=ios`.

## Quick answer without the app

On your **primary phone**, open WhatsApp › open the chat with your Muse agent › tap the agent's picture › tap **Disconnect from …** (your agent's name) › tap **Disconnect**.
Alternative: send `Disconnect my WhatsApp account` in the Muse chat, or in the Muse app go to **Settings › Messaging channels › WhatsApp › ⋮ › Disconnect**.

Things to know:

- After disconnecting, the old conversation stays visible until you delete the chat.
- Deleting the chat alone does **not** turn Muse off, and uninstalling the Muse app does **not** disconnect WhatsApp.
- The Muse icon on the Chats screen cannot be hidden, but it does nothing unless you tap it.
- AI training is **on** by default: Muse app › **Settings › Data controls** › turn off **Help improve our AI models** › **Turn off**.
- To erase everything: Muse app › **Settings › Data controls › Reset Muse** › **Reset** (cannot be undone).

## Run it on your computer

Requirements: [Node.js](https://nodejs.org/) 20 or newer. There is nothing to install to run the app itself.

```bash
npm start
```

Then open <http://127.0.0.1:8080/>. To use another port: `node scripts/serve.mjs --port 3000`.

To open it from a phone on the same Wi-Fi network:

```bash
npm run start:lan
```

Then open `http://<your-computer-ip>:8080/` on the phone. (Offline mode needs HTTPS, so it only turns on when the site is published or opened on `localhost`.)

You can also simply open `public/index.html` in a browser; everything except offline mode works.

## Publish it online (GitHub Pages)

The repository includes a workflow (`.github/workflows/pages.yml`) that tests the app and publishes the `public/` folder every time `main` changes.

One-time setup:

1. On GitHub, open the repository's **Settings › Pages**.
2. Under **Build and deployment › Source**, choose **GitHub Actions**.
3. Merge into `main` (or run the **Deploy to GitHub Pages** workflow manually from the **Actions** tab).

The site will be available at `https://<your-user>.github.io/muse-off/` (for this repository: <https://favoritedevx.github.io/muse-off/>).

Any static host works too (Netlify, Cloudflare Pages, Vercel, your own server): upload the contents of `public/`. All paths are relative, so it also works in a subfolder.

## Tests

```bash
npm install
npx playwright install chromium   # first time only
npm test
```

- `npm run test:unit` checks the guide content (every plan, step, label and source is consistent), the state logic, and the QR encoder: every QR version (1–10) and every mask pattern is decoded with an independent reader ([jsQR](https://github.com/cozmo/jsQR)).
- `npm run test:e2e` runs the app in Chromium as an Android phone, an iPhone, a 320 px phone in dark mode and a laptop. It covers platform detection, the full checklist flow, saved progress, shared links, keyboard navigation, copy to clipboard, the laptop QR code (decoded from the rendered page), offline mode, the install manifest, print view, accessible names, safe external links, tap target sizes and the absence of console errors.

The CI workflow (`.github/workflows/ci.yml`) runs all tests on every push and pull request.

Note: this repository uses Git's SHA-256 object format, which `actions/checkout` cannot fetch, so the workflows check out the commit with plain `git` commands instead.

## Project structure

```
public/                    The app (this is what gets published)
  index.html               Page structure, Content Security Policy, no-JavaScript fallback
  css/styles.css           Mobile-first styles, dark mode, laptop layout, print
  js/guide.js              All instructions, plans, FAQ and sources (edit this when the apps change)
  js/state.js              Progress, platform detection, share links, text checklist (no DOM)
  js/qr.js                 Dependency-free QR code encoder
  js/app.js                User interface
  sw.js                    Service worker for offline use
  manifest.webmanifest     Install as an app
  icons/                   App icons (SVG sources + generated PNGs)
scripts/
  serve.mjs                Small static server (npm start)
  build-icons.mjs          Regenerates the PNG icons from the SVGs (npm run icons)
tests/
  unit.test.mjs            Content, state and QR tests
  e2e.test.mjs             Browser tests with Playwright
.github/workflows/         CI and GitHub Pages deployment
```

## Keeping the instructions up to date

WhatsApp and Meta change their menus from time to time. All text lives in `public/js/guide.js`:

1. Check the official pages listed in [Sources](#sources).
2. Edit the steps in `guide.js`. Inline markup: `[[Label]]` for a button or menu name, `` `text` `` for something to type, `{more}` `{trash}` `{send}` for icons, `**text**` for emphasis. Use `{ android: '…', ios: '…' }` when a line differs between phones.
3. Update `verifiedOn` in `guide.js` to the date you checked.
4. Change `CACHE` in `public/sw.js` (for example `muse-off-v2`) so installed copies update.
5. Run `npm test`.

Found a change? [Open an issue](https://github.com/FavoriteDevX/muse-off/issues).

## Privacy and security

- The app never sends data anywhere and loads nothing from other sites. A strict Content Security Policy blocks any external script, style or connection.
- It has no access to your phone, your WhatsApp or your Meta account. It only shows instructions.
- Progress (which steps you finished, chosen plan and phone type) is stored in your browser's `localStorage` and can be cleared with **Reset progress**.
- External links open in a new tab with `noopener noreferrer`.

## Sources

Checked on December 21, 2026:

- WhatsApp Help Center: [How to connect or disconnect your WhatsApp account from Muse](https://faq.whatsapp.com/1516007700293140/)
- WhatsApp Help Center: [How to create and manage your Muse agent through WhatsApp](https://faq.whatsapp.com/1135041965850388/)
- WhatsApp Help Center: [About chatting with your Muse agent through WhatsApp](https://faq.whatsapp.com/1131618509041969/)
- WhatsApp Help Center: [How to delete your chats with Meta AI](https://faq.whatsapp.com/688464770796037/)
- WhatsApp Blog: [Introducing Advanced Chat Privacy](https://blog.whatsapp.com/introducing-advanced-chat-privacy)
- Meta Help Center: [How to manage your Muse data](https://www.meta.com/help/superintelligence/2225571704857152/)
- Meta Help Center: [How Muse works with Connectors](https://www.meta.com/help/superintelligence/1687253048996149/)
- Meta Help Center: [How Muse works with your guidance and approval](https://www.meta.com/help/superintelligence/1385290430137537/)
- Meta Help Center: [Information for people who don't use Muse](https://www.meta.com/help/superintelligence/4532990443643263/)
- Independent: [What WhatsApp's Advanced Chat Privacy really does](https://www.eff.org/deeplinks/2025/09/what-whatsapps-advanced-chat-privacy-really-does) (EFF)
- Independent: [Muse on WhatsApp: how Meta's AI agent works and how to disable it](https://en.ilsole24ore.com/art/whatsapp-how-the-meta-agent-works-how-to-disable-it-and-how-to-prevent-our-data-from-being-used-AJDxe4nC) (Il Sole 24 Ore)
