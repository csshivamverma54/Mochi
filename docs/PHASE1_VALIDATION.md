# Phase 1A validation — 2027-01-01

## Results
- 8/8 Node.js unit tests passed: preference validation, reduced-motion default, storage failure, local commands, timer correctness and note persistence.
- 5/5 browser tests passed in headless Chromium: companion desktop and phone, WebGL fallback, plus unchanged original viewer desktop and phone. The test environment lacked its default Chrome binary; a temporary compatible Chromium was used instead. This test dependency is not added to the project.
- Vite production build passed with both `index.html` and `companion.html`. Vite reports the shared Three.js chunk above its default 500 kB warning threshold (about 550 kB minified, 139 kB gzip). It is a size warning, not a build error.
- Tauri configuration validated against the installed Tauri CLI configuration schema.
- Reviewed the captured compact, conversation, settings and phone layouts. No native desktop screenshot is claimed.

## Native status
Tauri's environment check reports no Rust/Cargo or Linux WebKitGTK development libraries in the local execution environment.
Windows executable creation, transparent/always-on-top behavior, drag/minimize/close, DPI and hardware performance are therefore not certified here.
The branch provides a Windows CI build workflow; a successful compile/installer job is useful but does not replace a manual Windows runtime test. Native installer is unsigned and not a release.

## Remaining gates
1. Run the Windows CI build and resolve build/package errors.
2. Launch `npm run desktop:dev` on a Windows machine with WebView2, Rust stable and MSVC C++ Build Tools.
3. Validate native window controls and install the unsigned package in a test environment.
4. Benchmark quality 0/1 on Intel UHD Graphics 600; tune window size/render loop as needed.
5. Add tray, explicit startup and recovery controls before marking desktop usability complete.
6. Implement the Phase 2 mock model-provider interface after native shell validation.

See [development blueprint](DEVELOPMENT_BLUEPRINT.md).
