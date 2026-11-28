# Hack Western Judging — Handcrafted Design System

## Direction: Handcrafted Editorial Minimalism ("Human UI")

Calm, uncluttered, tactile interface engineered with tinted mineral neutrals,
subtle SVG paper grain, fluid `clamp()` typography, asymmetric layouts, and
weighted custom easing.

## Custom Tinted Palette (Zero `#000000`, `#FFFFFF`, or `#F3F4F6`)
- **Canvas (`#F3F5F8`)**: Cool mineral-mist off-white with a fixed 3.2% SVG fractalNoise grain overlay (`mix-blend-multiply`).
- **Paper surface (`#FCFDFE`)**: Porcelain white cards with translucent `rgba(22, 25, 36, 0.08)` borders and inset top highlights (`inset 0 1px 0 rgba(252, 253, 254, 0.92)`).
- **Recessed surface (`#E7ECF2`)**: Soft mist inset for segmented controls and skeleton shimmers.
- **Primary ink (`#161924`)**: Deep midnight-plum ink.
- **Secondary / muted ink (`#464C5E` / `#6D7487`)**: High-legibility body and metadata.
- **Accents**: Western plum `#4D247D`, pine `#186646`, amber `#A86214`, crimson `#B8253C`.

## Typography & Fluidity
- **Display & Numerals**: `Newsreader` optical serif (`--fluid-title`, `--fluid-clock`, `--fluid-table` via CSS `clamp()`).
- **Body & Controls**: `Plus Jakarta Sans`.
- **Fluid spacing**: `--fluid-px` and `--fluid-py` via CSS `clamp()`.

## Layout, Motion & Edge Cases
- **Asymmetric grids**: 4/8 Organizer Control Room (offset floor sheet) and 7/5 Participant Portal (staggered checklist).
- **Custom easing**: `cubic-bezier(0.22, 1, 0.36, 1)` (`ease-snappy`) and `cubic-bezier(0.16, 1, 0.3, 1)` (`ease-spring`) on every `:hover`, `:focus-visible`, and `:active` state.
- **Organic imperfections**: Hand-drawn SVG squiggle underlines (`HandSquiggle`), subtle `-rotate-[0.7deg]` stage tag, `-rotate-2` emblem hover straighten.
- **Edge cases**: `ErrorBoundary` recovery screen, `FloorSkeleton` paper shimmer, and bespoke `EmptyStatePanel` SVG illustration.
