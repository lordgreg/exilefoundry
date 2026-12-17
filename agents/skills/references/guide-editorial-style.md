# Guide editorial style

Shared by the build generator and guide reviewer skills for both games. Keep guides useful at a glance:
write for a player who is deciding what to play or what to do next, not for
the agent who researched the build. The gameplay and source contracts still
apply; concise writing is not a substitute for correctness or evidence.

## Public copy

Use the existing guide fields. These are editorial targets, not validation
rules or reasons to omit a necessary instruction.

| Field | Target and purpose |
| --- | --- |
| `summary` | 20–35 words: card description, build identity, core playstyle and meaningful trade-off. |
| `guide.summary.text` | 40–70 words: distinct introduction to how the build plays, what enables it and what to prioritize. Together with the card summary this forms the roughly 60–100-word Overview. |
| `pros` / `cons` | 3–5 distinct entries each, ideally 12 words or fewer per entry. Keep meaningful weights and honest trade-offs; no filler. |
| Other guide sections | Short leveling, mapping and bossing tips; avoid repeating the intro or the checkpoint goals. |
| Facts, checkpoint summary, watch, reason, goals and equipment notes | Short, specific instructions. Lead with the action; state its timing, prerequisites, fallback or risk when needed. |

Use plain English, active verbs and the exact in-game names. Prefer one idea
per sentence and one instruction per bullet. Avoid generic praise, invented
performance claims, marketing language and repeated explanations. Do not
repeat numbers already clearly shown in the gear, gem, tree or rating panels
unless they are a necessary threshold for a decision.

Do not simplify away requirements: retain acquisition timing, skill rotation,
targeting, links, reservations, attributes, weapon-set swaps, mandatory gear,
refunds, affordability and fallback instructions as applicable. Preserve
checkpoint identities and all structured gameplay data on editorial-only edits.
Keep player-facing draft and readiness limitations honest (for example,
"Not yet playtested", "Keep the old setup until you can sustain the new one",
or "The export does not yet include this skill"). Never imply testing that
did not happen.

## Evidence belongs in evidence

Record sources, provenance, reference counts, patch pins, observed/inferred/
validated distinctions, missing coverage, PoB/runtime details, review
diagnostics and validation results in the existing structured evidence and
internal research/review reports. Follow [source rules](sources.md) and
[gameplay correctness](gameplay-correctness.md); keep raw third-party data
local and respect permissions. Retain required public legal attribution and
credits. Do not add a research-methodology paragraph to a guide or turn
source counts and tooling gaps into pros and cons. If a limitation affects a
player's choice, describe its practical impact without narrating the research.

- Instead of "Built from 19 supplied exports; the skills are inferred and
  structurally validated", write "This skill setup is not yet playtested."
- Instead of "Pinned metadata omits the main skill, so PoB is a scaffold",
  write "The PoB export does not include the main skill yet."

## Guide changelog

- Keep exactly one `changelog` entry for each `(date, season)` pair in a guide.
  Different seasons may share a date. Keep the entries oldest first and retain
  distinct historical dates and seasons.
- When generation or review revises a guide on the same date and season, edit
  that existing entry rather than appending another. Consolidate accidental
  duplicates into one entry, preserving distinct historical changes.
- Write concise, non-repetitive notes about the final accepted player-visible
  changes for that date. Do not list each intermediate correction, failed
  attempt, implementation detail or reviewer action. Keep required evidence
  and unresolved gameplay limitations in their appropriate records.
- Review the entire changelog for duplicate keys and redundant notes, not just
  the newest entry. The PoE 2 structural verifier enforces unique date/season
  keys; editorial review checks the meaning of the notes.

## Review

Read the rendered card, Overview/Introduction, trade-offs, phase notes and
each checkpoint as a player. Flag repetition, internal research language,
unsupported claims and missing actionable instructions. Recommend specific
shorter wording, not a word-count gate. Check that the editorial changes
preserve the actual build, ratings, filter behavior, evidence and necessary
limitations. A polished guide with an unresolved gameplay blocker remains
blocked under the gameplay contract.
