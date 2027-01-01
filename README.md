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
