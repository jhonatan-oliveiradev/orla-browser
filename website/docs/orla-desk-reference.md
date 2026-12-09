# Orla Desk: reference audit and design decisions

## What is observable in the reference

Reference: [TasteCode](https://tastecode.dev/). Observed in the rendered document at 1440px and 390px and inspected the CSS and client scripts delivered by the page. This describes public front-end behaviour, not an inference about a private source tree, CMS or release backend.

- The page is prerendered by Next.js and loads its own local Geist fonts. At 1440px the header occupies 61px and the grid caps at 1280px. A viewport-height hero anchors its oversized headline and CTA row near the bottom, with the release badge at the top and a bordered fact strip below.
- The changing headline is keyed React text plus CSS entry animations and a caret. The 3.2s timer does not advance while the headline is out of view or the document is hidden.
- The hero and selected sections use procedural WebGL canvas drawing. The public scripts include ordered Bayer dithering, a low-power context, capped DPR, a roughly 30 fps loop, visibility checks and resize observation. The same visual vocabulary also reveals still pictures and the film poster. The film itself is media behind an explicit play action, not a live 3D scene.
- The desktop product walkthrough is tied to scroll position. Its client script evaluates section bounds and toggles a root attribute to tuck the header away within the tour; regular document scrolling is retained. There are also an ordinary small-screen presentation, anchor-based sections, native questions and content-entry reveals.
- The public Apache-2.0 notice belongs to the **TasteCode desktop app**. Its handoff points to a different landing-page repository that was not publicly accessible during the audit. No TasteCode code, text, logos, font binaries, photography or film were added to Orla. Follow the reference site’s terms if you plan to reuse any of its actual materials.

## Orla implementation

- Monochrome editorial layout with an Orla-blue coastal pattern, existing IBM Plex Sans and an original English headline. The dithered field is new, drawn with a low-resolution 2D canvas instead of the reference’s WebGL. No asset loads for the field, and rendering stops outside the viewport, when the tab is hidden, when ambient motion is paused, or when reduced motion is requested.
- Desktop sticky walkthrough follows the six feature captions using IntersectionObserver, without intercepting wheel or touch input. On mobile, chapter buttons and previous/next controls operate without scroll-driven switching. Product scenes reuse original Orla artwork and GSAP; the interactive lab reuses the existing demo. The lab replaces TasteCode’s launch-film slot: there is no borrowed film or speculative product recording.
- Preview links use the existing configured Windows artefact or the existing GitHub workflow fallback. The page does not imply a stable release or recommend moving passwords.
- The cinematic version is pinned at [archive/cinematic-landing](https://github.com/jhonatan-oliveiradev/orla-browser/tree/archive/cinematic-landing), exact starting point `6e1c17b86bd62f6d600c16c2505b9197795ebb37`. The redesigned app also gives it a direct `/flight-archive` route, excluded from indexing; `/details` and `/orla-v2.html` remain intact.
