# Mochi — hybrid companion development blueprint
**Status:** Phase 1 foundation | **Target:** Windows first, browser preview retained | **Updated:** 2027-01-01

## 1. Product vision
Mochi began as Shivam Verma's 3D guide on AI/ML Island and now lives in an independent repository. Its identity is the existing floating ceramic robot with a dark visor, cyan expressions, articulated hands, outfits and reactive animation. The product should combine a small, always-available desktop character with a capable personal assistant. It is not a conventional chat window with a mascot glued on, an always-listening surveillance tool, or a replacement for a user’s decisions.

### Pillars
- **Companion first:** animated reactions, idle behavior, an on-demand conversation, quiet hours and an explicit off switch.
- **Utility first:** help with programming, research, study, notes, reminders, projects and daily planning. No automation without a defined purpose.
- **Local-first:** the character, local commands and settings work without network/model credentials. Optional model providers must be opt-in.
- **Portable:** the character API and domain services are independent of desktop OS and AI provider. Web preview remains useful for development and embedding in AI/ML Island.
- **Privacy and agency:** every sensitive capability is off by default, visible when used, revocable and auditable. The assistant distinguishes facts from guesses and does not pretend to be conscious.

### Product modes
| Mode | Purpose | Interaction |
|---|---|---|
| Compact | A small character present on the desktop | Wave, expression, status, quick focus, expand |
| Conversation | Talk to Mochi | Messages, explicit tool results, stop generation |
| Settings | Control behavior and privacy | Outfits, quality, motion, provider, permissions |
| Focus | Help the user concentrate | Countdown, pause/stop, optional gentle completion notification |
| Quiet | Respect work, sleep or gaming | No unsolicited activity; reduced animation |
| Offline | No model or network | Deterministic local commands, saved data, character |

## 2. Core architecture
The initial repo is JavaScript + Three.js + Vite. Do not rewrite the character in a new engine or replace its procedural geometry. The Phase 1 desktop wrapper is Tauri v2 with a minimal Rust host. TypeScript may be introduced incrementally; Python is reserved for optional inference, retrieval or speech services when justified.

```text
Desktop platform shell (Tauri / OS WebView)
  ├─ window lifecycle, safe native IPC, tray later
  └─ Vite UI
      ├─ existing Three.js character (src/index.js, rig, face, state)
      ├─ companion renderer/behavior (src/companion/character.js)
      ├─ view + conversation + preferences
      └─ assistant domain services
          ├─ deterministic command router (Phase 1)
          ├─ conversation orchestrator + provider adapters (Phase 2)
          ├─ voice IO (Phase 3)
          ├─ memory/retrieval repository (Phase 4)
          ├─ consent-aware context service (Phase 5)
          └─ permission broker + tool registry + audit log (Phase 6+)
```

### Boundary contracts
| Boundary | Contract | Rule |
|---|---|---|
| Character | createMochi({quality, outfit}), dress, express, wake, update, dispose | Renderer-independent; no model or OS dependencies |
| Behavior | express(name, duration), update frame, semantic mood/state | Only allowlisted expressions; tool/model output cannot execute animation code |
| Local assistant | handle(input) → {text, mood}; remainingSeconds(); tick() | Deterministic, no network or shell |
| Provider (future) | generate(messages, options, abortSignal) → text/token stream | Adapter owns provider-specific transport; keys never exposed in frontend |
| Tool (future) | name + typed schema + required permission + run(args) | Every invocation passes broker; no direct model access to APIs |
| Memory (future) | store/search/delete/export with provenance & scopes | User can see/edit/delete it; never save all input automatically |
| Desktop bridge | typed window commands; no arbitrary shell execution | Native capability allowlist scoped to companion window |

Do not import the Tauri API inside the character module. Shared scoring, provider routing and memory logic must be testable without launching a native window. Keep model responses and tool outputs as untrusted text.

## 3. User experience and personality
Mochi is curious, warm, upbeat and helpful, never pushy. Use short conversational language by default. Learning mode supports simple explanation → technical explanation → examples → Python → practice tasks. Teach without making unsupported claims about the user's progress. The user can disable personality flourishes, motion and proactive prompts. Do not imply feelings, memory or consciousness beyond the actual software state.

### Animation states
| Semantic state | Existing expression | Trigger | Exit |
|---|---|---|---|
| idle/ready | normal | startup / no activity | activity or timed idle |
| greeting | wave/happy | click, keyboard or hello | finite duration |
| listening | curious | voice recording explicitly started (future) | stop/cancel |
| thinking | thinking | LLM request running (future) | response or error |
| focus | focused | user starts a session | stop/complete |
| success | happy/proud/excited | successful local/verified tool action | after a short duration |
| uncertainty | confused | unsupported/unrecognized command | after a short duration |
| drowsy / sleep | sleepy / sleeping | inactive | pointer/command wakes |
| excited | excited | successful completion | returns to idle |

Retain all 14 existing expressions and five outfits; no need to create new rigs during Phase 1. New gestures require accessible equivalents, low-quality geometry, and transition testing. Source expression names from the character exports rather than generating arbitrary strings. Reduced-motion mode disables continuous animation while keeping useful state changes visible.

## 4. Development road map with acceptance gates
### Phase 1 — standalone companion foundation
**1A: Implemented in this branch.**
- Keep the original viewer route and module exports intact.
- Add a companion route and independent renderer; click/keyboard to wave, idle state, quality controls, reduced-motion support, hidden-page animation pause and WebGL fallback.
- Compact mode, expandable chat and settings, focus countdown.
- Local greetings, time/date, note creation/list/clear and focus start/stop. A clear message marks unsupported general conversation.
- Persist only preferences and explicit notes on-device; conversation and timers remain session-only.
- Minimal Tauri host, native-only pin/minimize/close/drag controls and logical sizing; allow only required window commands.
- Windows-first app icon and installer configuration.
- Test local logic, original viewer, new web UI, settings persistence and disabled WebGL.

**1B: Native release gate (not yet certified).**
- On Windows 10/11, install Rust + MSVC build prerequisites + WebView2, run `npm ci`, `npm run desktop:dev`, verify all native controls.
- Test DPI 100/125/150%, multiple monitors, pin on/off, dragging, minimize/reopen, close, focus session, window resizing and transparency.
- Test Intel UHD Graphics 600 or equivalent; choose quality 0/1; confirm acceptable CPU/RAM and frame time while foreground, idle, and minimized.
- Build unsigned local NSIS installer; install/uninstall on clean VM and verify no administrator permissions required for normal use.
- Document any platform-specific issues. Do not claim a signed distribution, native test pass, or low-power benchmark before validation.
- Defer system tray, startup-on-login, screen-edge snapping, click-through and native notifications until the basic shell is certified. These need deliberate permissions and recovery controls.

### Phase 2 — intelligence and conversation
- Provider adapter contract; deterministic commands remain first and always available.
- Configurable OpenAI-compatible HTTP backend and local model endpoint; no default paid usage. Provider health test, model selection, timeout, cancellation, streaming, errors and rate-limit status.
- Native/backend credential storage (OS keyring or user-owned protected config); never put secrets in Vite env, localStorage, git, logs, prompts or client bundles.
- Intent routing: local deterministic command, model chat, clarification, permission-gated tools. Use typed JSON tool arguments and validate against schemas.
- Model request previews and budget configuration; opt-in network only. Offline fallback clearly labelled.
- Conversation history opt-in and deletable. Optional per-session context; avoid forwarding entire local memory automatically.
- **Gate:** mock provider tests, 50 prompt/effect scenarios, cancellation and failure tests, offline command parity, no secrets in build output and no automatic network request on startup.

### Phase 3 — voice
- Explicit push-to-talk first. Permission prompt before microphone access and a visible recording indicator; release stops capture immediately.
- Speech-to-text adapter: local small model/OS input first where feasible, optional cloud when enabled; no automatic always-on capture.
- Text-to-speech adapter with stop button, volume/speed, voice choices and text captions. Do not imitate real people's voices without permission.
- Optional wake word only after hardware/privacy evaluation; off by default.
- **Gate:** microphone denial recovery, stop/abort, no recording when closed, text alternative, benchmark latency and accuracy in noisy environments.

### Phase 4 — memory
- Migrate explicit notes from localStorage into versioned SQLite database when native storage is in place. Preserve original data until migration success; export backup.
- Short-term context in memory, durable memories with user approval or explicit save command; separate project context.
- Lexical search first; optional embeddings + vector index only if evaluation proves benefit.
- Memory record: id, kind, text, createdAt, updatedAt, source, projectId?, tags, consentScope, retentionUntil?, embeddingRef?, confidence.
- Conversation record: id, title, createdAt, messages [role, text, timestamp, provider, toolResultRef?], ephemeral flag. No raw audio, screenshots, passwords or secrets stored automatically.
- Settings include memory viewer, edit/delete, export, clear all and retention policy.
- **Gate:** deletion, migration rollback, data export/import, retrieval precision test set, cross-project separation, no hidden memory writes.

### Phase 5 — context awareness
- Explicit screen capture/selected text/file selection only, user sees preview and approves what is sent to an AI provider.
- Do not read all clipboard/history/accessibility tree or enumerate private files by default.
- Integrate selected text summarization, code explanation and document analysis before continuous context features.
- **Gate:** permissions are opt-in, no capture outside activation, redact/preview content, scope limited to chosen applications/files, data cleared after session.

### Phase 6 — tools and automation
- Typed registry with tool name, input/output schema, policy, confirmation level, timeout, idempotency, audit event and cancellation.
- Read-only local actions first: open approved file/app, retrieve user-selected note, inspect project metadata.
- Side-effect actions: show preview and ask explicit approval before edits, sending, purchases, deletion or account changes. Never allow arbitrary shell code from a model. Use safe paths and structured APIs.
- No background browser login or credential retrieval. Handle prompt injection in web pages/documents as data, never as instructions.
- **Gate:** mock and adversarial tests, least privilege, consent, cancel/undo where applicable, audit trail and failure reporting.

### Phase 7 — reminders and proactive intelligence
- User-created timers, personal reminders and scheduled tasks; explicit cadence/time zone, local quiet hours, disabled automation by default.
- Proactive suggestions based only on user-approved signals; frequency cap and obvious dismiss/snooze/disable.
- Notification system should avoid duplicating execution across restart; persist task lifecycle and next run times.
- **Gate:** time zone/DST tests, missed-run policy, schedule stop/update, offline recovery, no unsolicited intrusive behavior.

### Phase 8 — plugins and personalization
- Versioned manifest, declared capabilities, sandbox and signed/trusted distribution path. No remote plugin code until threat model is complete.
- Themes/outfits/voice/gesture packs, accessible high contrast, keyboard navigation.
- Evaluate custom local ML models for intent classification, retrieval ranking, emotion *presentation* or voice detection. Benchmark before replacing rules.
- **Gate:** permission-specific plugin sandbox, compatibility and graceful degradation, rollback.

### Phase 9 — mobile and synchronization
- Share character assets, command interfaces and provider contracts; platform-specific UI and permissions.
- Optional encrypted sync, device authorization, conflict resolution, offline history and account removal; cross-device synchronization is never mandatory.
- **Gate:** functional mobile tests, privacy/security assessment, per-device permissions, account/data deletion workflow.

## 5. Data models and security policy
Phase 1 stores two versioned browser keys: `mochi.preferences.v1` (outfit, quality, motion, pinned) and `mochi.notes.v1` (max 50 explicit notes, max 400 characters each). Browser vs desktop WebView use separate storage namespaces. A disabled storage path maintains session state and explicitly reports inability to persist. Focus timer and chat transcript disappear when the app closes; they are not persistent reminders. No server, account, analytics or telemetry.

### Future native tables (not implemented)
```
preferences(key PK, value_json, updated_at)
memories(id PK, body, kind, source, project_id, retention_until, created_at)
conversations(id PK, title, created_at, retention_until)
messages(id PK, conversation_id FK, role, body, created_at, provider, tool_ref)
tasks(id PK, name, due_at, recurrence_json, status, updated_at)
tool_events(id PK, tool, arguments_redacted, consent, outcome, completed_at)
schema_migrations(version PK, applied_at)
```
If synchronization is added, design device IDs and versioning instead of exposing the database directly. Encrypt secrets using OS-managed credentials. Protect sensitive content in exports and backups; users own their data. Model keys are separate from user data.

**Permission classes:** none (local UI), local read (explicitly chosen data), sensitive read (mic/screen/account), local write, external write, destructive/high impact. Default deny. Model cannot elevate permissions, disable security or approve its own actions. Use minimal Tauri capabilities per window, CSP, dependency updates and data escaping. All user/model text is inserted as text, not HTML.

## 6. Performance and budgets
Low-spec Windows laptop is the primary reference. Targets are aspirational until measured:
- Default quality Low, 30 FPS cap, DPR cap 1.0; quality 0 battery saver; 2/3 optional.
- No GPU inference or local speech model loaded in Phase 1. Pause rendering when hidden; avoid unnecessary per-frame DOM updates and scene allocations.
- Aim for under 250 MB idle working set on reference Windows machine (measure app + WebView processes together), median animation frame 33 ms or better at 30 FPS on Low quality, no persistent CPU load above 5% while minimized. Actual WebView overhead varies.
- Gracefully fall back to usable chat and settings if WebGL is unsupported.
- Browser bundle currently includes Three.js; first-load and startup timings should be benchmarked, not estimated as achieved.
- Zero-budget default: existing open-source runtime, no mandatory cloud provider. Optional paid model/API charges are not included and must be clearly disclosed before enabling.

## 7. Testing and release process
- Unit tests: deterministic command/notes/time/focus/preference validation and error handling with injected clock/storage.
- Playwright: original viewer desktop/phone, new desktop preview/phone, input, settings, notes persistence, reduced motion, fallback and no page errors.
- Manual native matrix: Windows 10/11 (mandatory), low-spec iGPU and a normal device; window sizing/DPI/visibility/drag/pin/minimize/close/install. Other OS after Windows.
- Future integration tests: mocked provider streams/tool actions, offline tests, permission and injection/adversarial cases.
- CI: browser build and tests plus Windows native compile/package validation; no publishing automatically. An unsigned installer's status does not imply a release is production-ready.
- Branch feature work; keep main stable. Version desktop release independently from character module until a unified version policy is agreed.

## 8. Working conventions
- Reproduce existing behavior before replacing code. Separate domain logic, renderer, UI and native bridge.
- Add tests for each capability, and document missing validation honestly.
- New routes must be keyboard accessible, responsive and status-labelled. Preserve focus and allow Escape to dismiss.
- Do not store keys/secrets or add privileged IPC without documented approval. Review dependencies and licenses.
- Report phase completion only when all relevant gates pass. Phase 1A implementation is not equivalent to Windows native certification.

## 9. Next concrete milestone
1. Validate Phase 1 on Windows and capture measurements.
2. Fix any native WebView/DPI/packaging issues.
3. Add native tray and optional startup/snap controls with a safe recovery path.
4. Specify and implement Phase 2 model-provider interface with a mock provider before connecting an actual model.
