# Infinite flight

The Next.js homepage contains one live Three.js canvas. The transparent hatch is a foreground plane **inside** that scene, not a separate loading video. Before the title fully appears, the camera crosses the opening from inside; the same star field and Theia remain in view. The black hole animation continues independently from input and tilts, drifts and exposes a different disk angle in response to mouse position. Its procedural substitute is used only on model failure.

Wheel, swipes, arrow keys, Page Up/Down and the two accessible flight buttons move the camera rather than the document. The route wraps in either direction without resetting the document, renderer or opening. Details trap focus in a native dialog; the flight does not consume scroll inside it or intercept browser zoom. Reduced-motion, low-data and unsupported WebGL users can still use the reading experience (also explicitly available via `/?view=static`).

## Model provenance

All three user-provided GLBs self-identify CC BY 4.0 in their original glTF metadata. The optimized copies preserve these details and their public credits:
- [Nebula skybox 16k](https://sketchfab.com/3d-models/nebula-skybox-16k-0d1e380993a842e6a0111f09c5cb6bdc), Jungle Jim: texture max dimension 3,072 pixels; still a sky shell, not a volume.
- [Galaxy](https://sketchfab.com/3d-models/galaxy-dbb2f075329747a09cc8add2ad05acad), 991519166: image optimization; geometry and animation retained. Instanced at two positions inside the flight.
- [Galaxy Collision 1: Milky Way × Andromeda](https://sketchfab.com/3d-models/galaxy-collision-1-milky-way-x-andromeda-0ec6b1f811684bfca7abe3ea78221fe5), ADITYA 3D: original 30,000 particles and 45 frames sampled to 4,800 particles and 13 frames; relative positions and the collision animation are retained.

The shell is distant ambience; visible near/far separation comes from the world geometry of the galaxy, collision and star field along the camera route. Existing NASA views remain as some station layers/fallback, not as a substitute for the uploaded models. The [earlier preview](orla-closed-orbit.md) documents those images, the portal plate and Theia.
