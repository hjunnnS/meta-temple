# Votive wall installation

## Milestone / Epic / Implementation

- Milestone: existing M2 offering-space follow-up; no target date added.
- Epic: existing Epic #1 temple experience.
- Implementation: existing #22 votive display follow-up, approved by the user's wall-reference request. No duplicate Issues, numbering, content, approval state or GitHub statuses changed.
- Scope: replace the large divided indeung shelf with a dense wall display; add three interior surfaces in Daeungjeon (back wall split around the altar, left and right walls). Preserve existing personal installations, shrine, doors, practice space, private display and payment deferral.
- Completion: usable geometry within interior bounds, independent rendering per wall, no shrine/door overlap, preserved personal selection/details/ownership, bounded rendering resources, PC/mobile verification and trial publication.

## Result

Indeungjeon: 56 columns x 10 rows = 560 lights, consisting of 548 communal modules and the existing 12 personally selectable records. The twelve original server identities and API coordinates are preserved; presentation anchors place them in the lower central two rows of the new wall. The large dividers/stand are removed. Thin ledges and a timber frame support the wall modules.

Daeungjeon: back-left and back-right panels (12 x 9 each) plus left/right side panels (36 x 9 each), 864 communal lights across three wall surfaces. Back panels start outside the 14.3m altar, leaving the figures and aureoles clear. Side panels start north of the front doors and stay below the ceiling and inside the walls. Communal light state is a deterministic temple display, not invented personal installations, donor names or new purchasable slots. Nameplates use only the localized lamp label. Existing privately submitted names remain limited to the authorized slot response.

Physical modules use low-poly geometry and static thin-instance buffers. Five panels have 25 fixed batches (separate geometry buffers prevent one panel overwriting another panel's instance matrices); 1,412 communal modules total. Submitted vertex work for all communal lamps is 232,980. One shared common nameplate texture and shared glazed materials; no additional per-lamp PointLight, particle system, glow layer, shadow pass, per-lamp transform nodes or per-frame update. Common modules are noninteractive. The existing twelve personal models keep detailed petals and their shared nameplate atlas. Their touch areas are widened without overlapping adjacent cells. Ownership rim/pin and selection band are scaled to the dense cells. Offering popup tracking now follows the presentation anchor rather than the old server coordinate. Default private-room display size remains unchanged.

## Validation

- Canonical unit tests: 144; native trial unit tests: 83. TypeScript/build on both sources passed.
- Layout tests cover the three main-hall surfaces, clearance for altar/doors/ceiling, lamp/label row spacing, and twelve unique reserved presentation anchors.
- Chrome 1440x900 and mobile WebKit 393x852: verified five independent panels/25 batches, distinct first-instance positions, 232,980 submitted communal vertices, no extra wall lights, day/night renders, the original twelve models and authorized names, actual nameplate click/touch, public name removal, private-room display/return and 18 repeated placements. One private model/atlas remains after replacements.
- Initial review caught shared instance-buffer overwrites and the old popup anchor hiding a clicked wall item. Both corrected and the full browser checks rerun successfully in `verified/`. Initial diagnostic captures remain separate.
- Evidence: `evidence/votive-walls-20261203/verified/`, plus day-final/ for clear final screenshots. Fixture names/ownership are isolated browser test values; no server records or payments changed. Known mobile SDK protocol fallback is recorded separately. No real-device temperature or battery measurements; resource counts do not establish absence of heat on physical phones.
