# Orla Assembly

A follow-up to the editorial landing. The archived flight and native Tauri app keep their existing code and assets. The website favicon uses the original native mark's silhouette, not a new app icon.

## Motion
- The opening uses the same dot scale for a sampled outline of Orla's mark and its coastal field. A short GSAP timeline assembles the mark, unfolds the field from the center, lands the mark in the header, then reveals the copy in order without clipping the glyphs.
- No recurring hero animation or play/pause button. Ambient texture responds to a fine pointer and otherwise rests; reduced motion, deep links and already-seen openings do not play the entrance. Escape, Tab or a click interrupts the opening without blocking access.
- The footage supplied by Jhonatan (approx. 0:04–0:15) informed the order of the scroll interaction: window enters on the right, expands into the viewport, holds as its content changes, and releases before the next chapter. Desktop uses native scroll and GSAP ScrollTrigger, not a second scrolling runtime. Narrow, short or reduced-motion viewports use the same controls in a normal-flow window.
- The preview follows `ui/index.html` and `ui/orla.css`: toolbar, URL field, vertical workspaces and tabs, Start / Widgets / Resume, and diagonal new-tab artwork. It is an interactive illustration, not an embedded Tauri app or a live web browser. All data is fictional and local to the illustration. No server, browser credentials or storage are connected.
- Smaller sections assemble at their own scroll boundaries. Skiper UI and React Bits are visual references only; no copied shaders, component code, media or fonts.

## Film and mark
Run the Next app locally on port 4180 and run `scripts/render-assembly-film.mjs` from `website/` with Playwright, Chromium and FFmpeg available. It captures the actual desktop scroll geometry and the original Orla preview states, writes muted MP4/WebM fallbacks and a WebP poster. No autoplay or media download before play (apart from the poster). `scripts/render-glass-icon.mjs` regenerates the marketing icon from the traced native silhouette. The Windows package icon remains unchanged.
