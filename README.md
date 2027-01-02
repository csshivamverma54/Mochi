# Mochi

A standalone 3D companion built with Three.js. The model, articulated hands, curved visor and facial expressions are generated in the browser. The demo has 14 expressions and five outfits. It runs independently of [AI/ML Island](https://github.com/csshivamverma54/Island).

## Run the viewer

Use Node.js 22.17 or later in the 22 series and a WebGL 2 browser.

```sh
git clone https://github.com/csshivamverma54/Mochi.git
cd Mochi
npm ci
npm run dev
```

Open the localhost address printed by Vite. Drag to rotate, tap to wave or use the arrow keys and Enter with the viewer focused. Select Racer and Wave to see the starting flag. Automatic mode reacts to idle time and pointer movement. The viewer respects reduced motion.

## Add Mochi to a Three.js scene

Import the companion in a Vite application with Three.js installed. The caller owns the camera, renderer and scene lighting.

```js
import { createMochi } from './src/index.js'

const mochi = createMochi({ quality: 2, outfit: 'Researcher' })
scene.add(mochi.root)
mochi.express('wave', 2000)

let last = performance.now()
renderer.setAnimationLoop((time) => {
  mochi.update((time - last) / 1000, { gaze: [0, 0] })
  renderer.render(scene, camera)
  last = time
})
```

Pass quality 0–3, elapsed seconds per frame and normalized gaze coordinates from −1 to 1. Expression duration is in milliseconds. Use `mochi.dress('Reader')` to switch accessories and `mochi.dispose()` when removing the character. The module exports `moods` and `outfits` for constructing controls.

## Production and tests

Run `npm run build` followed by `npm run preview`. With Google Chrome installed, run `npm test` after building. Playwright exercises the production viewer at desktop and phone viewport sizes.

The character is procedural. The local font is Space Grotesk. See [font license](FONT-LICENSE) and [Three.js license](THREE-LICENSE).

## Hybrid companion — Phase 1

The original viewer remains at `/`. The independent companion preview is at
`/companion.html` after `npm ci && npm run dev`.

- Click Mochi or Wave, choose an outfit/graphics level and turn character motion off.
- Expand Talk to Mochi for deterministic local commands: `help`, `hi`, `time`, `date`, `focus 25`, `stop focus`, `note <text>`, `notes`, and `clear notes`.
- Preferences and explicit notes use local WebView/browser storage. The focus timer and conversation reset at restart. No API key, cloud model, microphone or screen access is used in Phase 1.
- In the native window, drag the header and use pin, minimize and close controls. When WebGL is unavailable, local chat remains usable.
- The browser preview is not a transparent native overlay; window control buttons are deliberately hidden there.

### Windows native development

Install Node.js 22 (22.17+), Rust stable with the MSVC toolchain, Microsoft C++ Build Tools,
and WebView2 according to the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
npm ci
npm run desktop:dev
npm run desktop:build
```

The native wrapper is configured for an unsigned Windows NSIS installer. Native compilation,
overlay behavior, installer installation and device performance require actual Windows validation.
The original viewer and companion browser preview do not require Rust.

### Run checks

```sh
npm run test:unit
npm run build
npm test
```

The Playwright suite uses installed Google Chrome by default. Set `MOCHI_CHROME_PATH`
to an installed Chromium executable when using an alternate browser.

Read [the development blueprint](docs/DEVELOPMENT_BLUEPRINT.md) for the road map, architecture,
security boundaries, data model and acceptance gates.

## Phase 2 and 3 preview

Run the companion as above. In Settings enable local AI for this session and enter an installed local Ollama model tag (default qwen2.5:0.5b). Start Ollama on 127.0.0.1 port 11434. If cross-origin access fails, allow only your specific companion origin in Ollama. Use a trusted local model and server. Server data handling is separate from Mochi.

Enter runs commands. Click Ask AI for conversation. Requests include the last four successful AI exchanges at most. Cancel AI stops the current turn. Reset AI context leaves displayed messages intact. Notes are never automatically attached.

Dictate requests confirmation each time and creates an editable draft. Browser recognition may process audio remotely. Cancel mic discards pending recognition. Read reply uses a local English voice, including when the latest response contains notes. Speech features depend on browser and WebView support. Typed commands remain available. Tests use simulated speech and model services. Real hardware testing is pending.

## Streaming and memory preview

Choose Companion, Mentor or Concise in Settings. The selected style persists locally and guides Ask AI responses. In Long-term memory, save up to 64 facts of 160 characters each. Check a fact to include it with every Ask AI request this session. Reloading clears sharing selections. Changing style, model or memory resets model context. Delete removes a saved fact from local storage. It cannot recall data already sent or erase text in visible messages. Avoid secrets. Storage is unencrypted and specific to this browser origin or desktop profile. Clearing site data removes saved facts.

Replies appear progressively as Ollama returns newline-delimited JSON. Cancel AI stops the current turn while retaining earlier completed turns. Stopped or interrupted text stays visible but is excluded from subsequent model history. The 90-second request limit includes generation time.

## Memory and voice preview

Desktop builds migrate the existing WebView facts once into memory.sqlite3 under the app data folder. The browser preview uses localStorage. Both stores are plaintext. The desktop migration commits before removing the legacy copy. Neither chat transcripts nor embeddings are persisted. A local English pattern matcher offers to save personal statements from Ask AI. Review each suggestion before saving. Saved facts remain unchecked by default.

For semantic recall install all-minilm in local Ollama, check facts and turn on Semantic recall. The prompt and all checked facts go to the local embedding endpoint. Cosine similarity ranks up to four matches for chat, including eligible name and preference entries. If unavailable, the first four checked facts are used. Earlier AI exchanges may still reference previous results until context is reset. Context changes clear conversation history. English keyword rules select expressive reactions.

Speak to AI confirms one spoken turn, sends recognized speech automatically and plays the completed reply with a local English voice. Interrupt cancels capture, generation or playback. Use Speak to AI again to take the next turn. Dictate remains review-first. Speech recognition availability and remote processing depend on the host. No background listening.

## Phase 5 — screen and document review

Enable local AI in Settings. Open Talk to Mochi → Review screen, code or document. Choose Capture once (when supported), paste an image, open a file or paste selected text. Screen capture requests a window, tab or display through the host picker and stops after one frame. If the desktop WebView lacks a picker, paste a screenshot or open a saved image.

Review the exact excerpt and image. Redact selected text replaces only text. Crop or mask screenshots before importing them. Removing the source clears both. PNG, JPEG and WebP are re-encoded to JPEG at up to 1600 pixels on the longest edge. Select an installed vision-capable Ollama model for images. A text-only model can review pasted code, errors and document text.

File limit is 5 MiB. The editable preview includes up to 12,000 characters of UTF-8 text, text from the first 20 PDF pages or DOCX body paragraphs. Scans, complex layouts, encrypted files and embedded media may need screenshots. Extraction is local. Check the preview for missing content.

Save project notes explicitly (2,000 characters per project, plaintext localStorage in this profile). Loading a project clears current materials. Check Include project notes to attach only the displayed notes for this request. Project names stay local. Close & clear discards the draft and response. Saved project notes remain until deleted.

Each confirmed review sends a fresh request to the loopback Ollama endpoint with the chosen model, task, style, question and reviewed content. Regular conversations, memory retrieval and voice playback are separate. Use a trusted local model, as provider logging and remote routing are outside Mochi’s control. Review never executes code or applies fixes.

## Phase 6 — Desktop actions

Open Talk to Mochi → Desktop actions. The Windows app can run steps without a language model. Browser preview supports planning only. This is a manual action builder. Model replies have no route to the executor.

1. Choose a trusted project folder. Choosing a new folder, cancelling the picker, Disconnect and Close remove the previous selection. Closing the planner clears the queue and editor. Use a dedicated working copy without secrets or concurrent writers.
2. Choose List folder with a blank path for the root, or specify a relative subfolder. Choose Add step → Review & run → Approve once. Listings show up to 200 supported names. Paths allow at most six slash-separated components, with ASCII letters, numbers, spaces, periods, hyphens and underscores. Hidden names, traversal and symbolic links or Windows reparse points are excluded.
3. Queue Create folder with docs, then Create document with docs/plan.md and your text. Each step has its own approval. A queued step is a snapshot. Remove it and re-add to change it. New documents cannot overwrite an existing file.
4. To edit, run Load document, change its contents in the editor and add the save step. Verify the original and replacement before approving. If the original has changed, reload. Backups are plaintext mochi-backup-*.txt files in the same folder. To restore, load the backup, copy its text, load the original and save the copied text as a new edit. Replacement can change file metadata and line endings. The file checks do not protect against malicious simultaneous filesystem changes.
5. Launch Calculator or Notepad, open an HTTPS URL, or search DuckDuckGo. Confirm the exact destination. Searches disclose the query to the search service. Completion confirms a launch request only. Mochi does not inspect web accounts or control browser tabs.

Up to 12 steps run in order. Denial or failure skips subsequent steps. Stop cannot reverse a completed write or interrupt a native action already in progress. No delete, arbitrary commands or automatic AI actions. Document support is UTF-8 .txt, .md, .csv and .log up to 64 KiB. The last 50 action types, timestamps and outcomes are stored in localStorage and can be cleared. History omits paths, document bodies, queries and URLs. Permissions and previews are managed by the UI. Native code restricts the folder, file types, application names and URL scheme.

## Phase 7 — Tasks and routines

Open Tasks & routines. Preview “Study SQL in 20 minutes”, “Call Alex tomorrow at 18:00” or “Review notes weekly at 09:30”. Check local time and save. Manual dates also work. Edit, pause/resume, snooze, complete or delete tasks. A repeating task keeps one pending occurrence until marked done, then advances to the next future local day/week. Times are stored as timestamps. Recheck times after travel. Up to 100 tasks per profile.

Windows reminders, login startup and focus suggestions are optional. Quiet hours default to 22:00–08:00 local. During focus and quiet hours tasks remain visible but alerts wait. Windows notifications omit titles and group due tasks. The app checks about every 15 seconds while running, also on visibility changes. Hidden windows, OS sleep and notification policies can delay or suppress alerts. Use Hide to tray to keep Mochi running. Quit stops timers. Missed reminders are checked on reopening. This is not a system alarm service.

Plan → Build locally recognizes commands separated by “then” or newlines. Try “open Calculator then search for Python examples”. Supported patterns include create folder docs, create file docs/plan.md with text Hello, list docs, read docs/plan.md and open an HTTPS address. Draft with Ollama requires local AI enabled and sends only the request and planning instructions. Invalid steps are rejected. Check the draft, connect a trusted project folder if needed, and approve each step. No unattended scheduled writes or AI approval.

## Phase 8 — Personalization and data-only plugins

Settings includes Lagoon, Plum and Contrast themes, available local speech voices, speech rate and a preferred installed Ollama model tag. The choice of model persists separately from the session AI switch. Use trusted local models only.

Packs → import JSON (up to 64 KiB), preview, apply appearance or review actions. Example in examples/study.json. Each v1 pack declares its name and optional theme, existing outfit and/or 1–12 planner steps. Each step declares op, target and optional body. No executable scripts, direct model calls or background permissions. Imported packs never run on import. Save routine stores a draft locally. Remove drops the saved copy, without reverting already applied settings. Built-in packs remain available. JSON export uses the browser download mechanism and may depend on WebView support.

Settings, tasks and up to 20 user packs are stored as plaintext in this browser or desktop profile. Keep secrets out of requests, titles, routine bodies and exports. No synchronization or voice cloning. Extensions use the existing action and appearance options. Custom executable plugin loading, model training and new character geometry are outside this version.

## Phase 9 — Android test build and manual device sync

The Android workflow creates a debug APK using Capacitor. Download the Mochi-Android artifact while signed into GitHub, extract the ZIP, and install Mochi-Android.apk. This is a test build. CI uses a temporary debug signing key. Back up your data before uninstalling or changing builds. Future builds signed by another key require uninstalling the prior test version first.

Launch directly into the companion. Try “note mobile test”, “notes”, or “focus 1” with Enter. Tasks & routines → Settings → Android reminders requests notification permission. Scheduling is approximate. The next pending occurrence is scheduled locally and recurring reminders advance when marked done. Desktop automation and live screen capture remain desktop features. Import an image for review. Speech uses Android recognition and installed offline voices. Local commands work without Ollama. For AI, use a trusted private HTTPS Ollama-compatible origin that accepts requests from the Android app origin. The endpoint is session-only. Phone localhost is separate from PC localhost. Do not expose an unauthenticated Ollama server publicly.

Settings → Transfer between devices creates an encrypted text file using PBKDF2-SHA256 (600,000 iterations) and AES-GCM. Use a unique long passphrase. Keep it separate from the file. On the other device select or paste the copy, enter the same passphrase, preview counts and confirm. Import merges distinct notes, saved facts and unfinished tasks, preserving current entries. Newly imported tasks start paused and sharing of facts remains off by default. Updated tasks may appear separately. No automatic deletion sync, accounts, background cloud sync or server storage. Exports omit credentials, conversations, project notes, routines, history and preferences. Local app data is still plaintext. The Windows build must include Phase 9 for transfer.

Rebuild from a clean checkout with npm ci, npm run android:prepare, then run bash gradlew assembleDebug inside android with JDK 21 and Android SDK 35. The generated android directory is disposable. Run npm run build to restore the regular desktop viewer index after mobile packaging.

## Android companion controls

Tap the microphone and try “note buy milk” or “focus 10 minutes”. Android handles recognition and may use the network. Local commands use English. Settings → Speech language → Test voice uses an installed offline Android voice. Chat → Dictate creates a draft. Speak to AI requires the optional configured model and confirms each turn.

Choose Float → Allow overlay, grant Display over other apps for Mochi, return and tap Start. Press Home or dismiss the task. Drag Mochi, tap for quick voice or typed commands, or tap × to stop. The foreground service shows a moving portrait and does not record audio. Force-stop, reboot or system power management can end the service. Start it again manually.

## Android Groq

Settings → Groq AI → Add key opens a native secure dialog. Use a fresh personal key. The Android Keystore protects the AES key used to encrypt credentials and optional history. Saving a key does not verify it until the first request. Chat → Ask Groq or Talk to Groq sends only the prompt, style and optional history to Groq. Enter and the arrow run recognized commands locally. With a saved key, other chat messages go to Groq after a session confirmation. Uncheck Send questions to Groq to keep Enter local. The home mic remains local. In Float enable Groq voice & text before Talk or Ask Groq. Android recognition may use a network service. Spoken replies require an installed offline voice.

History is off by default. If enabled, up to six completed Groq exchanges persist across app restarts and are sent with the next Groq request. Clearing history leaves the visible conversation intact. Removing or replacing the key deletes history. Neither the key nor this history is transferred by export. Groq usage limits and fees depend on your account.

## Android browser

Tap Browse in Chat or say “search the web for Android tutorials” in Float or the home microphone. Confirm once per research task. Groq browser search uses your key and may incur separate charges. It receives the query without Groq chat history. The answer can include model-provided links. Check them before relying on the answer. Stop cancels the local request but may not prevent server charges.

Use “open browser” or “browse https://example.org then find Example” to load an HTTPS page locally. Use Results to return to the answer. This reader disables page JavaScript and downloads, so interactive sites may fail. It does not drive Chrome, use your Chrome login, or automate purchases.

With Float and Accessibility enabled, use Read above the loaded Mochi Browser page. Try “scroll down” or “tap More information” using the exact link label. The operator works on accessible WebView nodes only. Sequences stop when the site changes or the target cannot be verified. Browser controls and Groq responses are outside the page action scope.

## App names and cross-app controls

In Float, Chat or the home microphone, enter the installed launcher label, such as YouTube. Mochi compares names locally, ignoring spaces and case. For partial names use “open” followed by the name. Choose among matches if prompted and confirm the package. Local command words take precedence, so use “open” to disambiguate.

With screen controls enabled, open Float above the target app. Use app grants the current panel permission for one additional launchable app. Closing or leaving the panel clears this grant. Buttons lists accessible labels. Try “click Search then type Python” or “press the Search button”. Review the target package and actions before running. The app must expose appropriate accessible controls. Custom drawing, secure windows, duplicate controls, passwords and changes of window can prevent execution. The package and label filters are heuristics. Avoid sensitive apps and complete consequential actions manually.
