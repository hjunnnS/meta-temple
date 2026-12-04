# Daeungjeon ceiling lanterns

## Work organization

- Milestone: existing M2 temple-space visual follow-up; no new target date or GitHub Milestone created.
- Epic: existing Epic #1 temple experience.
- Implementation task: Daeungjeon communal ceiling lantern installation, approved by the user after the proposal. No new GitHub Issue or status change requested/performed; related existing #22 wall/personal votive behavior is preserved.
- Scope: pink/green lotus paper lantern rows on the two sides of the main hall, modest warm ivory accents, shared paper labels and supporting wires; retain the center aisle, shrine views, dancheong, wall lights and all existing activities. Pricing/payment and personal installation capacity are excluded.
- Dependency: completed wall display v69; existing main-hall dimensions, lighting and mobile profiles.
- Acceptance: three shrine-face rays unobstructed, overhead clearance and wall/altar separation, stable PC/mobile entry, day/night display, walk return and bounded resource counts.
- Estimated implementation effort: medium, approximately half a working day; review/wait time separate. No deadline added.

## Implementation

184 permanent communal lanterns (88 pink, 76 green, 20 warm ivory) in ten rows. There is a minimum 3.6m-wide central opening; it widens toward the altar. The rear row is z=41.55, before the altar front at 43.73. The body center is y=5.24, wire height y=5.90 below the y=6.06 beams. The paper-strip bottom is y=4.55, 2.86m above the floor, clear of walking heads/cameras. All shapes stay within the side walls and clear of one another. No personal slot IDs, applicant names, backend records or outside-lantern capacity are added/changed.

The core, layered paper petals, green calyx, hoops, threads and tags are drawn in ten static thin-instance groups. Each group has an independent matrix buffer to avoid cross-group aliasing. One 128px paper texture and one 128x256 shared common-tag texture, no per-lamp transform nodes, per-frame motion, extra point lights, particles, glow layers or shadow casters. Lighting changes update a bounded set of shared materials only. The calyx was reduced from full curved petals to a fixed six-vertex leaf form to reduce submitted work: the ceiling adds 177,560 vertices across all instances, rather than 251,160 in the first visual review. Counts are conservative submitted work, not a physical-device heat measurement.

The inspection view 'hallLanterns' is added to the existing view picker. Portrait framing uses a horizontal fixed field of view and a slight sideways target so the banks of lanterns are visible in a narrow viewport. Ordinary practice views/walking are retained. The core/petal materials explicitly share the same DynamicTexture: cloning the material initially produced three unready texture copies and held entry readiness. That issue was found before publication, fixed and the PC/mobile entry checks rerun.

## Validation

- Native trial unit tests: 84; canonical unit tests: 145. TypeScript and production builds passed in both sources; diff whitespace check passed.
- Layout test covers headroom, beam height, shrine/door/wall clearance, minimum aisle opening, unique common identities, palette balance and pairwise silhouette separation.
- Chrome 1440x900 and mobile WebKit 393x852: entry completed; 184 lamps, ten independent geometry groups, one paper texture, zero added lights/glow layers; 177,560 submitted vertices. Day/night ceiling and shrine screenshots; rays from the ordinary aisle camera to all three figures' faces remain free of the new lantern geometry. Return to walking passed. Existing twelve personal votive models and five wall panels remain present.
- Final evidence: evidence/hall-ceiling-20261203/final-framing/. Earlier diagnostic captures remain separate under review/verified/final. Existing SDK fallback diagnostics are separated from application errors. No real-device temperature, battery or GPU-time measurements.
