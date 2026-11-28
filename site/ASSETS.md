# Third-party assets and libraries

## 3D model
- **Trees** by Quaternius, via Poly Pizza: https://poly.pizza/m/etFGNvsiFv
  - File: `src/assets/trees.glb` (downloaded from https://static.poly.pizza/53a83125-e16a-4024-b8f6-1e72679c7ddf.glb)
  - Licence: CC0 1.0 (public domain), as listed on the Poly Pizza model page. Credit given anyway.
  - Use: five tree sizes; the site swaps between them by growth stage (seed/sprout/sapling use the smallest, then larger trees).

## Fonts (self-hosted, no CDN)
- Instrument Serif (`@fontsource/instrument-serif`), SIL Open Font License 1.1.
- Manrope variable (`@fontsource-variable/manrope`), SIL Open Font License 1.1.

## UI libraries
- shadcn/ui components (MIT), copied into `src/components/ui` by the shadcn CLI (style `radix-nova`), on Radix UI primitives (MIT).
- motion (Framer Motion, MIT): page transitions, scroll reveal, year wheel, book page-turn.
- @react-three/fiber + @react-three/drei (MIT), three.js (MIT): tree scene.
- lucide-react icons (ISC), sonner toasts (MIT).

No Magic UI / Aceternity code is included.
