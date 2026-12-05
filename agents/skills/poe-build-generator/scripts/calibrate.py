#!/usr/bin/env python3
"""calibrate.py - calibrate references/gates.default.json against measured builds.

Contract shared by the poe-build-generator data scripts:

    inputs   src/generated/builds/*.json (the repository's verified builds)
    output   a calibration report (default: reports/gate-calibration.json)
    stdout   one summary line plus one line per step
    exit     0 ok, 1 missing input, 2 no usable gate data

Threshold origin follows the skill document: existing BuildPath gate
definitions come first, measured percentiles second. This script reads the
`gates` block each verified build already carries:

    * Standard and Dad thresholds per checkpoint, mapped to the skill's steps
    * measured p10 for gates the repository does not gate directly (elemental
      and chaos resistance)

`--write` updates the defaults file. A gate whose corpus does not exist (a CI,
minion or mana-stacker pool) is left as PROPOSED and labelled
``not calibrated``; it is never invented from life builds.

Checkpoint -> step: 28-38 -> 1, 38-68 -> 2, maps-white -> 3, maps-red -> 4,
endgame-pinnacle -> 5.
"""

from __future__ import annotations

import argparse
import glob
import json
import os
import sys
from collections import Counter
from datetime import datetime, timezone

CHECKPOINT_STEP = {
    "leveling-1-12": 1,
    "leveling-12-28": 1,
    "leveling-28-38": 1,
    "leveling-38-68": 2,
    "maps-white": 3,
    "maps-red": 4,
    "endgame-pinnacle": 5,
    "endgame-minmax": 5,
}

# Checkpoint used for each step when several map to the same step.
STEP_CHECKPOINT = {
    1: "leveling-28-38",
    2: "leveling-38-68",
    3: "maps-white",
    4: "maps-red",
    5: "endgame-pinnacle",
}

# Gates the repository defines, and the defaults gate they calibrate.
GATE_SOURCES = {
    "life": "life-pool",
    "dps": "dps",
    "maxHit": "max-hit",
    "ehp": "ehp",
    "chaosResist": "chaos-resist",
}

# Metrics used for the p10 fallback, by defaults gate id.
MEASURED_METRICS = {
    "resists": ("fireResist", "coldResist", "lightningResist"),
    "chaos-resist": ("chaosResist",),
}

# Base fields for a gate the defaults file does not have yet (e.g. ehp).
GATE_META = {
    "life-pool": {"category": "pool", "kind": "hard", "direction": "at-least",
                  "metric": "life", "rationale": "PROPOSED: calibrated pool floor per step."},
    "max-hit": {"category": "max-hit", "kind": "soft", "direction": "at-least",
                "metric": "physicalMaxHit", "rationale": "PROPOSED: calibrated max hit per step."},
    "dps": {"category": "primary-key", "kind": "soft", "direction": "at-least",
            "metric": "dps", "rationale": "PROPOSED: calibrated damage floor per step."},
    "ehp": {"category": "ehp", "kind": "soft", "direction": "at-least",
            "metric": "ehp", "rationale": "PROPOSED: calibrated effective hit pool per step."},
    "resists": {"category": "resists", "kind": "hard", "direction": "at-least",
                "metric": "fireResist", "rationale": "PROPOSED: measured resistance floor."},
    "chaos-resist": {"category": "resists", "kind": "soft", "direction": "at-least",
                     "metric": "chaosResist",
                     "rationale": "PROPOSED: measured chaos resistance floor."},
}

DEFAULT_BUILDS = "src/generated/builds"
DEFAULT_DEFAULTS = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "references", "gates.default.json")


def load_json(path):
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        raise SystemExit(f"missing input: {path}") from None
    except (json.JSONDecodeError, ValueError) as exc:
        raise SystemExit(f"{path} is not valid JSON ({exc})") from None


def fail(message, code=1):
    print(message, file=sys.stderr)
    raise SystemExit(code)


def build_files(directory):
    return sorted(path for path in glob.glob(os.path.join(directory, "*.json"))
                  if os.path.basename(path) not in
                  ("index.json", "calibration.json", "pob-links.json"))


def p10(values):
    values = sorted(values)
    if not values:
        return None
    index = max(0, int(len(values) * 0.1) - 1)
    return values[index]


def floor_to(value, step):
    if value is None:
        return None
    return int(value // step * step)


def collect(directory):
    """-> (thresholds, metrics, builds, inconsistent)."""
    files = build_files(directory)
    if not files:
        fail(f"no build JSON in {directory}")
    thresholds = {}   # (step, profile) -> {metric: Counter}
    metrics = {}      # step -> {metric: [values]}
    inconsistent = []

    for path in files:
        build = load_json(path)
        for checkpoint, gate in (build.get("gates") or {}).items():
            step = CHECKPOINT_STEP.get(checkpoint)
            if step is None or STEP_CHECKPOINT.get(step) != checkpoint:
                continue  # one checkpoint per step: the highest level in the band
            if not isinstance(gate, dict):
                continue
            profile = str(gate.get("gateProfile") or "standard").lower()
            for metric, value in (gate.get("thresholds") or {}).items():
                if isinstance(value, bool) or not isinstance(value, (int, float)):
                    continue
                thresholds.setdefault((step, profile), {}).setdefault(
                    metric, Counter())[value] += 1

            entry = gate.get("metrics") or {}
            values = metrics.setdefault(step, {})
            for metric in ("life", "energyShield", "maxHit", "dps", "ehp",
                           "chaosResist", "manaUnreserved"):
                if isinstance(entry.get(metric), (int, float)):
                    values.setdefault(metric, []).append(entry[metric])
            resists = entry.get("resists") or []
            for index, metric in enumerate(("fireResist", "coldResist", "lightningResist")):
                if index < len(resists) and isinstance(resists[index], (int, float)):
                    values.setdefault(metric, []).append(resists[index])

    for (step, profile), counters in sorted(thresholds.items()):
        for metric, counter in counters.items():
            if len(counter) > 1:
                inconsistent.append({"step": step, "profile": profile, "metric": metric,
                                     "values": sorted(counter)})

    return thresholds, metrics, len(files), inconsistent


def pick(counter):
    return counter.most_common(1)[0][0] if counter else None


def standard_value(thresholds, step, metric, profile="standard"):
    return pick(thresholds.get((step, profile), {}).get(metric, Counter()))


def measured(metrics, step, metric):
    return p10(metrics.get(step, {}).get(metric, []))


def calibrate(thresholds, metrics, build_count):
    """-> (report, defaults patch)."""
    report_steps, life, max_hit, dps, ehp, chaos = {}, {}, {}, {}, {}, {}

    for step in range(1, 6):
        entry = {"step": step, "checkpoint": STEP_CHECKPOINT[step]}
        entry["standard"] = {
            metric: standard_value(thresholds, step, metric)
            for metric in ("life", "dps", "maxHit", "ehp", "chaosResist")}
        entry["dad"] = {
            metric: standard_value(thresholds, step, metric, "dad")
            for metric in ("life", "dps", "maxHit", "ehp", "chaosResist")}
        entry["measured_p10"] = {
            metric: measured(metrics, step, metric)
            for metric in ("life", "energyShield", "maxHit", "dps", "ehp",
                           "fireResist", "coldResist", "lightningResist",
                           "chaosResist", "manaUnreserved")}
        report_steps[step] = entry

        if entry["standard"]["life"] is not None:
            life[step] = entry["standard"]["life"]
        if entry["standard"]["maxHit"] is not None:
            max_hit[step] = entry["standard"]["maxHit"]
        if entry["standard"]["dps"] is not None:
            dps[step] = entry["standard"]["dps"]
        if entry["standard"]["ehp"] is not None:
            ehp[step] = entry["standard"]["ehp"]

        chaos_value = entry["standard"]["chaosResist"]
        if chaos_value is None:
            chaos_value = measured(metrics, step, "chaosResist")
            chaos_value = floor_to(chaos_value, 5)
        if chaos_value is not None:
            chaos[step] = chaos_value

    resist_p10 = {
        step: min((value for value in (
            measured(metrics, step, "fireResist"),
            measured(metrics, step, "coldResist"),
            measured(metrics, step, "lightningResist")) if value is not None),
            default=None)
        for step in range(1, 6)}
    resists = {step: floor_to(value, 5) for step, value in resist_p10.items()
               if value is not None}

    dad = {}
    for step in range(1, 6):
        values = report_steps[step]["dad"]
        dad[step] = {key: value for key, value in values.items() if value is not None}

    report = {
        "script": "calibrate.py",
        "ok": True,
        "builds": build_count,
        "steps": report_steps,
        "suggested": {"resists": resists, "chaos-resist": chaos, "life-pool": life,
                      "max-hit": max_hit, "dps": dps, "ehp": ehp},
        "dad": dad,
        "inconsistent": [],
        "notes": [
            "Standard thresholds come from the verified builds' own gates.json blocks.",
            "Elemental and chaos resist floors are the measured p10 across the corpus.",
            "CI_ES, MINION_OR_PROXY and MANA_STACKER pools are not calibrated: the "
            "corpus is life-based.",
        ],
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    return report, {"resists": resists, "chaos-resist": chaos, "life-pool": life,
                    "max-hit": max_hit, "dps": dps, "ehp": ehp, "dad": dad}


def apply_patch(defaults, patch, report):
    """Write calibrated values into the defaults structure."""
    gates = defaults.setdefault("gates", {})
    for gate_id, by_step in patch.items():
        if gate_id == "dad":
            continue
        gate = gates.setdefault(gate_id, {})
        for field, value in GATE_META.get(gate_id, {}).items():
            gate.setdefault(field, value)
        gate["by_step"] = {str(step): value for step, value in sorted(by_step.items())}
        gate["calibration"] = {
            "source": ("verified builds' gates.json" if gate_id in
                       ("life-pool", "max-hit", "dps", "ehp") else "measured p10"),
            "builds": report["builds"],
        }
        if gate_id == "life-pool":
            profiles = gate.setdefault("pool_profiles", {})
            for profile in ("LIFE_STANDARD", "LOW_LIFE"):
                profiles.setdefault(profile, {})["by_step"] = gate["by_step"]

    dad = defaults.setdefault("profiles", {}).setdefault("dad", {})
    # Resist floors are measured, not profile-specific; the old proposal is stale.
    dad.pop("resists", None)
    mapping = {"life-pool": "life", "max-hit": "maxHit", "dps": "dps",
               "ehp": "ehp", "chaos-resist": "chaosResist"}
    for gate_id, metric in mapping.items():
        values = {str(step): entry[metric]
                  for step, entry in patch["dad"].items() if metric in entry}
        if values:
            dad.setdefault(gate_id, {})["by_step"] = values

    defaults["note"] = (
        "Calibrated from the repository's verified builds. Standard and Dad floors come from "
        "the builds' own gates.json thresholds; elemental and chaos resistance floors are the "
        "measured p10. CI, minion and mana-stacker pools remain PROPOSED: the corpus is "
        "life-based. Review, then freeze per step with `gates.py --freeze`.")
    defaults["profiles"].setdefault("dad", {})["note"] = (
        "PROPOSED: Dad overrides apply to life-based pool profiles (LIFE_STANDARD, LOW_LIFE); "
        "a pool gate's own profile thresholds win for CI, minion and mana pools.")
    defaults["calibration"] = {
        "source": "src/generated/builds (verified builds)",
        "builds": report["builds"],
        "percentile": 10,
        "note": ("Standard/Dad floors from the builds' own gates; resist floors from the "
                 "measured p10. Profile overrides for a pool gate apply only to life-based "
                 "pool profiles."),
    }
    return defaults


def main(argv=None):
    print(
        "calibrate.py is deprecated under Build Generation v3; performance "
        "floors are not calibrated or enforced.",
        file=sys.stderr,
    )
    return 2

    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--builds", default=DEFAULT_BUILDS,
                        help=f"compiled build directory (default: {DEFAULT_BUILDS})")
    parser.add_argument("--defaults", default=DEFAULT_DEFAULTS,
                        help="defaults file to read and optionally write")
    parser.add_argument("--out", default="reports/gate-calibration.json",
                        help="calibration report (default: reports/gate-calibration.json)")
    parser.add_argument("--write", action="store_true",
                        help="write the calibrated values into --defaults")
    args = parser.parse_args(argv)

    if not os.path.isdir(args.builds):
        fail(f"missing input: {args.builds}")
    defaults = load_json(args.defaults)

    thresholds, metrics, count, inconsistent = collect(args.builds)
    if not thresholds:
        fail("no usable gate thresholds in the build corpus", 2)

    report, patch = calibrate(thresholds, metrics, count)
    report["inconsistent"] = inconsistent

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(report, handle, indent=2)
        handle.write("\n")

    if args.write:
        defaults = apply_patch(defaults, patch, report)
        with open(args.defaults, "w", encoding="utf-8", newline="\n") as handle:
            json.dump(defaults, handle, indent=2)
            handle.write("\n")

    print(f"calibrated from {count} builds -> {args.out}"
          + (" (defaults updated)" if args.write else ""))
    for step in range(1, 6):
        entry = report["steps"][step]
        print(f"  step {step} ({entry['checkpoint']}): "
              f"life {entry['standard']['life']}, dps {entry['standard']['dps']}, "
              f"maxHit {entry['standard']['maxHit']}, ehp {entry['standard']['ehp']}, "
              f"resists {report['suggested']['resists'].get(step)}, "
              f"chaos {report['suggested']['chaos-resist'].get(step)}")
    for item in inconsistent:
        print(f"  - inconsistent {item['metric']} at step {item['step']} "
              f"({item['profile']}): {item['values']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
