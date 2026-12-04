# Photo-inspired stone pagoda construction

## Milestone / Epic / Implementation

- Milestone: temple-space/construction visual follow-up; no new deadline or GitHub Milestone created.
- Epic: existing Epic #1 temple experience.
- Implementation task: replace the existing community construction hall with the user's seven-tier stone pagoda, initially approximately one fifth complete, and connect the remaining four milestones to the existing shared trial funding flow. No new GitHub Issue or status change requested/performed.
- Scope: stone plinth, lower Buddha-relief storey, seven curved stepped stone roofs and ringed finial; a scaffold and prepared stone around the unfinished portion; dynamic progress board and donor UI. Preserve the construction site coordinates, shared ledger, privacy/consent, idempotence and existing payment deferral.
- Dependencies: existing community-project endpoint and trial-point ledger; existing map and pedestrian world.
- Completion: approximately 20% physical initial height, five monotonic milestones, scaffold removed on completion, names retained with consent, server persistence/reload, PC/mobile behavior and bounded graphics cost.
- Estimated work: medium, about half a working day; validation and external wait time separate. No target date added.

## Geometry and progress

The old timber hall construction at x=83,z=95 is replaced with native geometry inspired by the attached photo, not a pasted photo. The granite has a single small procedural mineral texture. The broad stepped pedestal, lower seated stone relief, corner ornaments and first curved roof are built initially. Their visible height is 2.56m versus a completed height of 13.25m (19.3%, displayed as the first of five milestones). The remaining height is visibly empty inside the scaffold, with diagonal braces, work platforms, a ladder, low fencing and ready stone blocks. Completed tower geometry remains disabled until its funding milestone.

Construction milestones:

- 20%: plinth and first storey/roof, initial state at zero trial points.
- 40%: second and third storeys, total trial points reach one quarter of the existing goal.
- 60%: fourth and fifth storeys, half the goal.
- 80%: sixth/seventh storeys and lower finial, three quarters of the goal.
- 100%: crown and top finial, full goal; scaffold/work materials removed.

The shared trial goal remains 100,000 points. No money, price, payment gateway or actual donation is introduced. The old endpoint ID/title/stage fields remain backward compatible; the updated presentation derives its own pagoda milestone from total/goal. Existing ledger entries are not reset or replaced. The live ledger was read-only checked before implementation: total=0, participants=0, so the released initial appearance can be 20% without changing records.

The onsite sign updates only at milestone changes; the dialog separately displays construction percentage, trial funding total, points needed for the next milestone and the consent-controlled participant list. The map is named '칠층석탑 건립' and retains the same route. A fixed obstacle protects the stone foundation throughout construction and after completion.

All geometry is merged by milestone and material: 19 meshes / 11,941 vertices including currently disabled stages and scaffold, one granite texture, zero new lights. Enabled stages are changed only when the milestone changes. No new frame animation or per-stone update. Existing site decoration, all other temple functions and graphics remain untouched.

## Validation

- Canonical unit tests 147; native trial unit tests 86; existing shared community-store persistence/idempotence/privacy tests 2 passed. TypeScript and production builds passed in both sources; diff whitespace check passed.
- Progress tests cover all boundaries, the already-completed fifth, remaining funding, clamping and invalid numeric input.
- PC Chrome 1440x900 / mobile WebKit 393x852: isolated temporary ledgers using the existing real communityStore implementation and a local HTTP server. No public/live pledge requests. Browser submissions reached 20/40/60/80/100%, geometry heights increased, scaffold was present until completion and absent afterward, participant name appeared only through consent, the completion button disabled, and reload/file reopening retained completion. The real server ledger is unaffected.
- Actual initial and complete rendered geometry heights were 2.5600001 and 13.2499998m. Both browsers measured 19 meshes, 11,941 vertices and zero added lights. Initial, intermediate, complete and mobile dialog screenshots are in evidence/donation-pagoda-20261203/final/. Test names are fictional.
- Known WebKit SDK protocol fallback is separated from application errors. No physical-device temperature/battery measurements.
