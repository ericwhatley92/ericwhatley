# Docs

Plans, handoffs and image-prompt packs for the lab projects, one folder per project. A project's
unfinished docs sit in its folder; docs whose work is all done move to its `done/` subfolder.
"Unfinished" covers plans with work still open, art packs not yet delivered, and living references
that still steer work (master plans, style guides).

When a doc's work is finished, `git mv` it into `done/` and fix links (`grep -rn "DOC-NAME.md"`).
Code comments cite docs by repo path, so update those too.

| Project | Page | Start here | Unfinished | Done |
|---|---|---|---|---|
| [lab](lab/) | `/lab` | [LAB-PLAN](lab/LAB-PLAN.md) | 1 | 0 |
| [ascend](ascend/) | `/ascend` | [ASCEND-HANDOFF](ascend/ASCEND-HANDOFF.md) | 3 | 0 |
| [butterfly](butterfly/) | `/butterfly` | [BUTTERFLY-PLAN](butterfly/BUTTERFLY-PLAN.md) | 3 (both art packs still to paint) | 0 |
| [failover](failover/) | `/failover` | [FAILOVER-PLAN](failover/FAILOVER-PLAN.md) | 2 | 0 |
| [scapegoat](scapegoat/) | `/scapegoat` | [SCAPEGOAT-ART-PACK02](scapegoat/SCAPEGOAT-ART-PACK02.md) | 1 (sharp scenes and endings to paint) | 1 |
| [recursion](recursion/) | `/recursion` | [RECURSION-PLAN](recursion/RECURSION-PLAN.md) | 9 | 25 |

## How "done" was judged (2026-12-26)

- **Art packs** count as done when their images are in `site/assets/` (sheets are sliced, so the check
  is the sliced files, not the sheets).
- **Plans** count as done when every chunk is marked done and nothing is left open.

What stays in `recursion/` and why:
- MAP and MAP2: M7/MV7, the Multiverse view, is open.
- LOOK: W6 polish is open.
- BALANCE2: the sink bands are still to write.
- TRANSCENDENCE and FINAL-TREE: they have open questions or "not done yet" lists.
- VISUAL: phases are waiting on images.
- PLAN and STYLE: master plan and style guide.
