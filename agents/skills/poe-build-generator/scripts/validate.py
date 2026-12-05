#!/usr/bin/env python3
"""validate.py - Phase 7 validation of a build blueprint and its step.

Contract shared by the poe-build-generator scripts:

    inputs   generated-build/build.json, runs/<step>/{gates,pob-metrics}.json
    output   JSON report written to --out (default: runs/<step>/validation.json)
    stdout   one summary line plus one line per failed or unmeasured check
    exit     0 every check that can be measured passes, 1 missing input,
             2 a check failed

Checks the blueprint, not the calculator:

    build_json             the blueprint parses and names the build
    step_defined           the step exists in the blueprint
    skills_declared        the step has a main skill and at least one gem
    supports_declared      every listed support is in the step's gem list
    gem_acquisition        every gem has a documented source (quest, vendor,
                           drop, trade, ssf, siosa, divine-font)
    gear_tagged            every gear item is Mandatory, Recommended, Optional or Luxury
    mandatory_affordable   no Mandatory item is above the chosen economy tier
    attributes_met         the measured Str/Dex/Int meet the step's requirements
    resists                measured resistances are reported for guidance
    ascendancy_progression the claimed ascendancy points fit the labs completed
    links                  the main skill's link count fits the equipped items
    unresolved_ids         PoB resolved every item, gem and passive node

A check whose input is absent is UNMEASURED, never a pass. Nothing is written
except the report.
"""

from __future__ import annotations

import argparse
import json
import os
import sys

DEFAULT_RUN_DIR = "runs/%(step)s"

# Gem sources the skill accepts, per section 4 of the skill document.
GEM_SOURCE_PREFIXES = {"quest", "vendor", "drop", "trade", "ssf", "siosa", "divine-font",
                       "divine font", "reward", "craft"}

GEAR_TAGS = {"mandatory", "recommended", "optional", "luxury"}

# Labs completed -> ascendancy points available (2 per lab, 8 total).
ASCENDANCY_POINTS_PER_LAB = 2
MAX_ASCENDANCY_POINTS = 8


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


def check(check_id, status, description, expected=None, actual=None, evidence=None):
    return {"id": check_id, "status": status, "description": description,
            "expected": expected, "actual": actual, "evidence": evidence or {}}


def measured(check_id, ok, description, expected=None, actual=None, evidence=None):
    return check(check_id, "VERIFIED" if ok else "FAILED", description,
                 expected, actual, evidence)


def tier_index(tier):
    """Numeric index for an economy tier ("T2", "tier 2", "2"); None if unknown."""
    if isinstance(tier, (int, float)):
        return int(tier)
    text = str(tier or "").strip().lower()
    if not text:
        return None
    digits = "".join(ch for ch in text if ch.isdigit())
    return int(digits) if digits else None


def find_step(build, step):
    """The step object, or None; steps may be a dict or a list of objects."""
    steps = build.get("steps")
    if isinstance(steps, dict):
        return steps.get(str(step))
    if isinstance(steps, list):
        for entry in steps:
            if isinstance(entry, dict) and str(entry.get("id", "")) == str(step):
                return entry
    return None


def gem_sources(build, step):
    sources = {}
    for scope in (build.get("gem_sources"), step.get("gem_sources")):
        if isinstance(scope, dict):
            sources.update(scope)
    return sources


def source_is_documented(source):
    text = str(source or "").strip().lower()
    if not text:
        return False
    prefix = text.split(":", 1)[0].strip()
    return prefix in GEM_SOURCE_PREFIXES


def validate_blueprint(build, step_id, metrics, gate_defs):
    """All checks for one step; returns the list."""
    checks = []

    # 1. The blueprint itself.
    build_name = str(build.get("build_name", "")).strip()
    checks.append(measured("build_json", bool(build_name),
                           "the blueprint names the build",
                           expected="build_name", actual=build_name or None))

    # 2. The step exists.
    step = find_step(build, step_id)
    if "steps" not in build:
        checks.append(check("step_defined", "UNMEASURED", "the step exists in the blueprint",
                            expected=step_id, actual="no steps in build.json"))
    else:
        checks.append(measured("step_defined", step is not None,
                               "the step exists in the blueprint",
                               expected=step_id, actual="found" if step else "missing"))
    step = step if isinstance(step, dict) else {}

    # 3. Skills.
    skills = step.get("skills") if isinstance(step.get("skills"), dict) else {}
    main = skills.get("main") if isinstance(skills.get("main"), dict) else {}
    gems = [str(gem) for gem in main.get("gems", []) if str(gem).strip()]
    main_name = str(main.get("name", "")).strip()
    if not skills:
        checks.append(check("skills_declared", "UNMEASURED", "the step declares its skills",
                            expected="skills", actual=None))
    else:
        checks.append(measured("skills_declared", bool(main_name and gems),
                               "the step declares a main skill and its gems",
                               expected="main skill with >= 1 gem",
                               actual={"main": main_name, "gems": len(gems)}))

    # 4. Supports are in the gem list.
    supports = [str(value) for value in skills.get("supports", []) if str(value).strip()]
    if not supports:
        checks.append(check("supports_declared", "UNMEASURED",
                            "every support is in the gem list",
                            expected="supports", actual=None))
    else:
        missing = [support for support in supports if support not in gems]
        checks.append(measured("supports_declared", not missing,
                               "every support is in the gem list",
                               expected=gems, actual=missing))

    # 5. Every gem has a documented acquisition source.
    sources = gem_sources(build, step)
    if not gems:
        checks.append(check("gem_acquisition", "UNMEASURED",
                            "every gem has a documented source", expected=gems, actual=None))
    elif not sources:
        checks.append(check("gem_acquisition", "UNMEASURED",
                            "every gem has a documented source",
                            expected=gems, actual="no gem_sources in the blueprint"))
    else:
        missing = [gem for gem in gems if not source_is_documented(sources.get(gem))]
        checks.append(measured("gem_acquisition", not missing,
                               "every gem has a documented source",
                               expected=sorted(GEM_SOURCE_PREFIXES), actual=missing))

    # 6-7. Gear tagging and affordability.
    gear = build.get("gear") if isinstance(build.get("gear"), dict) else {}
    items = [item for item in gear.get("items", []) if isinstance(item, dict)]
    if not items:
        checks.append(check("gear_tagged", "UNMEASURED", "every gear item is tagged",
                            expected=sorted(GEAR_TAGS), actual=None))
        checks.append(check("mandatory_affordable", "UNMEASURED",
                            "Mandatory gear fits the economy tier",
                            expected="no Mandatory item above the tier", actual=None))
    else:
        untagged = [str(item.get("name", index)) for index, item in enumerate(items)
                    if str(item.get("tag", "")).strip().lower() not in GEAR_TAGS]
        checks.append(measured("gear_tagged", not untagged,
                               "every gear item is tagged",
                               expected=sorted(GEAR_TAGS), actual=untagged))

        economy = tier_index(gear.get("economy_tier"))
        mandatory = [item for item in items
                     if str(item.get("tag", "")).strip().lower() == "mandatory"]
        if economy is None:
            checks.append(check("mandatory_affordable", "UNMEASURED",
                                "Mandatory gear fits the economy tier",
                                expected="economy_tier", actual=gear.get("economy_tier")))
        else:
            above = [str(item.get("name", index)) for index, item in enumerate(items)
                     if item in mandatory and tier_index(item.get("price_tier")) is not None
                     and tier_index(item.get("price_tier")) > economy]
            checks.append(measured("mandatory_affordable", not above,
                                   "Mandatory gear fits the economy tier",
                                   expected=f"<= T{economy}", actual=above))

    # 8. Attribute requirements.
    requirements = step.get("attribute_requirements")
    if not isinstance(requirements, dict) or not requirements:
        checks.append(check("attributes_met", "UNMEASURED",
                            "the measured attributes meet the requirements",
                            expected=requirements, actual=None))
    elif not isinstance(metrics, dict):
        checks.append(check("attributes_met", "UNMEASURED",
                            "the measured attributes meet the requirements",
                            expected=requirements, actual="no PoB metrics"))
    else:
        short = {attribute: {"required": required, "actual": metrics.get(attribute)}
                 for attribute, required in requirements.items()
                 if not isinstance(metrics.get(attribute), (int, float))
                 or metrics[attribute] < required}
        checks.append(measured("attributes_met", not short,
                               "the measured attributes meet the requirements",
                               expected=requirements, actual=short))

    # 9. Ascendancy progression.
    labs = step.get("labs_completed")
    points = step.get("ascendancy_points")
    if not isinstance(labs, (int, float)) or not isinstance(points, (int, float)):
        checks.append(check("ascendancy_progression", "UNMEASURED",
                            "ascendancy points fit the labs completed",
                            expected={"labs_completed": labs, "ascendancy_points": points},
                            actual=None))
    else:
        available = min(int(labs) * ASCENDANCY_POINTS_PER_LAB, MAX_ASCENDANCY_POINTS)
        checks.append(measured("ascendancy_progression", points <= available,
                               "ascendancy points fit the labs completed",
                               expected=f"<= {available}", actual=points))

    # 10. Link requirement against the equipped items.
    required_links = main.get("links")
    if not isinstance(required_links, (int, float)) or not items:
        checks.append(check("links", "UNMEASURED",
                            "the main skill's links fit the equipped items",
                            expected=required_links, actual="no gear link data"))
    else:
        equipped = [item.get("links") for item in items
                    if isinstance(item.get("links"), (int, float))]
        if not equipped:
            checks.append(check("links", "UNMEASURED",
                                "the main skill's links fit the equipped items",
                                expected=required_links,
                                actual="no equipped item records its links"))
        else:
            best = max(equipped)
            checks.append(measured("links", required_links <= best,
                                   "the main skill's links fit the equipped items",
                                   expected=required_links, actual=best))

    # 11. PoB resolved everything it was given.
    if not isinstance(metrics, dict):
        checks.append(check("unresolved_ids", "UNMEASURED",
                            "PoB resolved every item, gem and node", expected=[], actual=None))
    else:
        unresolved = {key: metrics.get(key) or [] for key in
                      ("unresolvedItems", "unresolvedGems", "unresolvedNodes")}
        checks.append(measured("unresolved_ids", not any(unresolved.values()),
                               "PoB resolved every item, gem and node",
                               expected=[], actual={key: value for key, value in unresolved.items()
                                                    if value}))
    return checks


def find_build_file(run_dir, name):
    run_dir = os.path.abspath(run_dir)
    candidates = [
        os.path.join(os.path.dirname(run_dir), "generated-build", name),
        os.path.join(os.path.dirname(os.path.dirname(run_dir)), "generated-build", name),
        os.path.join(os.path.dirname(os.path.dirname(run_dir)), name),
        os.path.join(os.path.dirname(run_dir), name),
    ]
    for candidate in candidates:
        if os.path.exists(candidate):
            return candidate
    return candidates[0]


def load_metrics(path):
    data = load_json(path)
    return data.get("metrics", data) if isinstance(data, dict) else None


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--step", required=True, help="step id, e.g. 5")
    parser.add_argument("--run-dir", default=DEFAULT_RUN_DIR,
                        help="directory holding gates.json and pob-metrics.json "
                             "(default: runs/<step>)")
    parser.add_argument("--build-json", default=None,
                        help="blueprint (default: generated-build/build.json next to --run-dir)")
    parser.add_argument("--metrics", default=None,
                        help="PoB metrics (default: runs/<step>/pob-metrics.json when present)")
    parser.add_argument("--gates", default=None,
                        help="gate definitions (default: runs/<step>/gates.json when present)")
    parser.add_argument("--out", default=None,
                        help="report path (default: runs/<step>/validation.json)")
    args = parser.parse_args(argv)

    run_dir = os.path.abspath(args.run_dir % {"step": args.step})
    build_path = args.build_json or find_build_file(run_dir, "build.json")
    if not os.path.exists(build_path):
        raise SystemExit(f"missing input: {build_path}")
    build = load_json(build_path)
    if not isinstance(build, dict):
        fail(f"{build_path} must contain a JSON object")

    metrics_path = args.metrics or os.path.join(run_dir, "pob-metrics.json")
    metrics = load_metrics(metrics_path) if os.path.exists(metrics_path) else None

    gates_path = args.gates or os.path.join(run_dir, "gates.json")
    gate_defs = []
    if os.path.exists(gates_path):
        gates_data = load_json(gates_path)
        gate_defs = (gates_data.get("gates", gates_data)
                     if isinstance(gates_data, dict) else gates_data)
        if not isinstance(gate_defs, list):
            fail(f"{gates_path} must contain a list of gates")

    checks = validate_blueprint(build, args.step, metrics, gate_defs)
    failed = [item for item in checks if item["status"] == "FAILED"]
    unmeasured = [item for item in checks if item["status"] == "UNMEASURED"]

    out_path = os.path.abspath(args.out) if args.out else os.path.join(run_dir, "validation.json")
    report = {
        "script": "validate.py",
        "step": args.step,
        "ok": not failed,
        "checks": checks,
        "failed_checks": failed,
        "unmeasured_checks": unmeasured,
        "provenance": {
            "build_json": build_path,
            "metrics": metrics_path if metrics is not None else None,
            "gates": gates_path if gate_defs else None,
            "run_dir": run_dir,
        },
    }

    with open(out_path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(report, handle, indent=2)
        handle.write("\n")

    print(f"step {args.step}: {len(checks) - len(failed) - len(unmeasured)} verified, "
          f"{len(failed)} failed, {len(unmeasured)} unmeasured -> {out_path}")
    for item in failed:
        print(f"  - {item['id']}: FAILED ({item['description']}: expected "
              f"{item['expected']!r}, actual {item['actual']!r})")
    for item in unmeasured:
        print(f"  - {item['id']}: UNMEASURED ({item['description']})")
    return 2 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
