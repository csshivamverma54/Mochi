# Mochi + Phantom Android agent

Goal: a single Android companion with device interaction inspired by OpenSky, preserving the existing Mochi UI, app package, Groq integration, encrypted memory and floating controls. Phantom (csshivamverma54/phantom) supplies the design and selected action implementations. OpenSky (saadkamal/opensky, MIT) is a reference for operator controls and feedback, not an Android runtime dependency.

## Target architecture

- Companion: character, chat, voice, floating control panel, activity states.
- Orchestrator: classify local command vs conversation vs explicitly requested device task; create bounded structured action plans; pause, cancel and report results.
- Native action adapters: Android intents, system status, accessibility actions, notifications and permitted app integrations.
- Screen perception: local accessibility tree first, opt-in screenshots for visual inference, selected app and visible screen only.
- Policy: per-action capabilities, user-visible previews for consequential actions, reject untrusted screen instructions, block sensitive surfaces, no arbitrary shell or automatic permission changes.
- Verification: refreshed screen observation, expected-state checks, bounded retry, failure reporting and local action history.

## Migration sequence

1. **Native command foundation** — single dispatcher for chat, microphone and floating window; explicit app launch and battery query; avoid guessing ambiguous apps. First adapter implemented.
2. **Phantom adapter migration** — audit and port reversible system actions, app navigation and settings panels; add capability dashboard, per-action permissions, status and cancellation.
3. **Screen perception** — opt-in accessibility service, readable control labels and coordinates, private screen exclusions, user-selected screenshot sharing. No passive screen recording.
4. **Grounded interaction** — actions reference fresh control identifiers, click/scroll/type with bounded targets; explicit confirmation for external messages, payments, deletions and sensitive data; prohibit bypassing protected screens.
5. **Multi-step operator** — structured planner, verify each action, detect unchanged states, stop on ambiguity, retry budget, pause/resume and clear progress in Mochi.
6. **Voice experience** — responsive turn-taking, interruption, visible microphone state, optional user-enabled wake-word service within Android constraints. No silent background capture.
7. **Routines and memory** — opt-in storage, inspect and delete memories, replay approved routines, never execute actions from stored text without a new user command.
8. **Evaluation and beta** — physical Android 15/ColorOS tests, app version changes, screen orientation, error recovery, battery impact, privacy checks and install/update continuity.

## Phase 1 test cases

- Say or type "open YouTube"; after an explicit confirmation, Android launches the uniquely matched installed app.
- "Battery level" runs locally and displays percent; no cloud request.
- Missing apps and multiple matching labels produce explicit errors. Cancel never launches an app.
- Chat, home microphone and floating command dialog share the native adapter.
- Existing AI chat, reminders, notes, memory and appearance continue working.

Physical-device validation is required. Native automation cannot guarantee success across every Android app or OS version. Keep both source repos separate until the migrated adapters have passed their tests.

## Phase 2 device controls

Chat, the home microphone and Float share a generated set of command rules. Settings → Device actions includes shortcuts. Media volume changes support one undo in the running process. Playback requests depend on an active media player. Android handles the final clock, app, search and settings screens. The dispatcher reports handoff separately from completion. No accessibility or always-on microphone permission is needed for this phase.

Test on Android with “volume down” then “undo volume”, “set a timer for 2 minutes”, “alarm at 7:30 am”, “open Wi-Fi settings” and “search YouTube for Python”. Verify the Cancel button before approving external actions. Confirm alarms in Clock and remove any test alarms there.

## Combined Android beta

Start Float and enable Mochi screen controls in Android accessibility settings. Open Settings → Screen controls → Practice, tap the floating character, choose Demo and review the three actions. Check that the practice screen displays Result Hello Mochi. Use Stop during a second run and verify later steps are cancelled. Disable the service when finished.

The service requests interactive windows and reads accessible labels only on demand. It does not capture screenshots or upload screen contents. The supported packages are YouTube, Wikipedia, selected Android calculators and the practice activity. App updates and inaccessible controls can prevent interaction. Avoid private content. Type replaces a single visible editable field. Tap matches exact labels. Scroll requires one exposed scrollable target. Use expect followed by a visible label to check results. Confirm each plan. A plan is limited to six explicit steps separated by then. A saved routine is local, tied to one package, and excludes type steps. Forget deletes it.

In Float, opt into foreground on-device recognition on compatible Android 12+ devices. Say Hey Mochi followed by a question in one phrase. Groq mode sends that question and any enabled Groq context. Recognition restarts after spoken replies when supported. Closing the panel stops the session. Test with your installed speech model, including silence and permission denial. This is a bounded command interpreter. Open-ended visual planning, unattended wake detection and physical-device qualification are outstanding.
