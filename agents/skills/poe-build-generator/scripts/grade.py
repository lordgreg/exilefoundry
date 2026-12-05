#!/usr/bin/env python3
"""grade.py - deterministic six-category step grading.

Contract shared by the poe-build-generator scripts:

    inputs   runs/<step>/facts.json, runs/<step>/gates.json, optional
             runs/<step>/config.json and generated-build/build.json (gear)
    output   JSON report written to --out (default: runs/<step>/grade.json)
    stdout   one summary line plus one line per category
    exit     0 ok, 1 missing or invalid input, 2 a hard gate failed

The LLM supplies facts only (booleans and counts) in facts.json and gate
results in gates.json; it never supplies a score. Categories and weights
follow the skill document:

    damage             25%  weighted mean of the damage-gate sub-pools
    survivability      25%  pool (per pool profile), resists, max hit
    progression        20%  share of documented progression facts that are true
    gear_accessibility 15%  1 - share of Mandatory items above the economy tier
    playability        10%  share of documented playability facts that are true
    tree_efficiency     5%  share of documented tree facts that are true

A gate carries an explicit ``score`` in [0, 1] once a measurement supplies it.
When it does not, the score is derived from ``actual / expected`` and flagged
``derived`` so no number looks measured when it is not.

Status mapping: >= 8.0 PASS, 7.0-7.9 IMPROVE, < 7.0 BELOW TARGET. A failed
hard gate caps the grade at 4.0 and sets the status to FAILED. A category that
cannot be computed is reported in ``unmeasured_categories`` and the grade is
marked provisional; it is never silently treated as zero.
"""

from __future__ import annotations

import argparse
import json
import os
import sys

# Category weights, per the skill document section 10.
CATEGORY_WEIGHTS = {
    "damage": 25.0,
    "survivability": 25.0,
    "progression": 20.0,
    "gear_accessibility": 15.0,
    "playability": 10.0,
    "tree_efficiency": 5.0,
}

# Sub-pool weights inside damage and survivability (PROPOSED until a
# calibrated gate profile ships with the skill).
SUB_POOL_WEIGHTS = {
    "damage": {
        "primary-key": 0.6,
        "average-hit": 0.2,
        "crit-chance": 0.1,
        "crit-multiplier": 0.1,
    },
    "survivability": {
        "pool": 0.4,
        "resists": 0.35,
        "max-hit": 0.25,
    },
}

# Gate category -> sub-pool. Categories are the gate vocabulary; sub-pools are
# what the grade actually reads. Unknown categories fall back to a prefix
# match so a new gate name never silently disappears from the grade.
GATE_SUB_POOLS = {
    "primary-key": "primary-key",
    "dps": "primary-key",
    "combined-dps": "primary-key",
    "full-dps": "primary-key",
    "damage": "primary-key",
    "average-hit": "average-hit",
    "hit-damage": "average-hit",
    "crit-chance": "crit-chance",
    "crit-multiplier": "crit-multiplier",
    "pool": "pool",
    "life-pool": "pool",
    "energy-shield-pool": "pool",
    "mana-pool": "pool",
    "minion-survival": "pool",
    "ehp": "pool",
    "effective-hit-pool": "pool",
    "resists": "resists",
    "resistances": "resists",
    "max-hit": "max-hit",
    "max-hit-taken": "max-hit",
}

# Prefix fallback for a gate category that is not in GATE_SUB_POOLS.
SUB_POOL_PREFIXES = (
    ("resist", "resists"),
    ("max-hit", "max-hit"),
    ("maxhit", "max-hit"),
    ("crit-chance", "crit-chance"),
    ("crit", "crit-multiplier"),
    ("hit", "average-hit"),
    ("pool", "pool"),
    ("life", "pool"),
    ("energy", "pool"),
    ("mana", "pool"),
    ("minion", "pool"),
    ("ehp", "pool"),
    ("dps", "primary-key"),
    ("damage", "primary-key"),
    ("key", "primary-key"),
)

# Pool profile -> the defence stats its pool sub-pool reads. A pool gate with a
# stat outside the profile is excluded, so a CI build is never graded on life.
POOL_PROFILES = {
    "LIFE_STANDARD": {"life"},
    "CI_ES": {"energy-shield"},
    "LOW_LIFE": {"life", "energy-shield"},
    "MINION_OR_PROXY": {"minion-survival"},
    "MANA_STACKER": {"life", "mana"},
}

# Facts that feed each fact-based category (ids, per the plan).
FACT_CATEGORIES = {
    "progression": [
        "triggers_defined",
        "swaps_documented",
        "gems_verified",
        "points_within_budget",
    ],
    "playability": [
        "mana_sustainable",
        "reservation_fits",
        "config_flags_sourced",
        "apm_fits_playstyle",
    ],
    "tree_efficiency": [
        "points_within_budget",
        "no_dead_travel_nodes",
        "attributes_met",
    ],
}


def load_json(path):
    """Load and parse a JSON file, failing loudly on missing or invalid input."""
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        raise SystemExit(f"missing input: {path}") from None
    except (json.JSONDecodeError, ValueError) as exc:
        raise SystemExit(f"{path} is not valid JSON ({exc})") from None


def clamp(value, low=0.0, high=1.0):
    return max(low, min(high, value))


def gate_sub_pool(category):
    """Sub-pool for a gate category, or None when the category is unknown."""
    name = str(category or "").strip().lower()
    if not name:
        return None
    if name in GATE_SUB_POOLS:
        return GATE_SUB_POOLS[name]
    for prefix, pool in SUB_POOL_PREFIXES:
        if name.startswith(prefix):
            return pool
    return None


def derive_score(gate):
    """Score for a gate without an explicit one: measured ratio, else pass/fail.

    ``actual / expected`` is the honest reading of "how far past the target the
    build got". It is flagged as derived by the caller so it is never confused
    with a PoB measurement.
    """
    expected, actual = gate.get("expected"), gate.get("actual")
    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        if expected > 0:
            return clamp(float(actual) / float(expected))
        if expected < 0:
            return clamp(float(expected) / float(actual)) if actual else 0.0
    return 1.0 if gate.get("pass") else 0.0


def load_gates(gates):
    """Normalise gates.json into scored gates with a category and sub-pool."""
    if not isinstance(gates, list):
        raise SystemExit("gates.json must be an array of gate objects")

    scored, unscored = [], []
    for gate in gates:
        if not isinstance(gate, dict):
            raise SystemExit("each entry of gates.json must be an object")
        sub_pool = gate_sub_pool(gate.get("category"))
        if sub_pool is None:
            unscored.append({"id": str(gate.get("id", "")), "category": gate.get("category"),
                             "reason": "unknown gate category"})
            continue
        explicit = "score" in gate
        score = clamp(float(gate["score"])) if explicit else derive_score(gate)
        scored.append({
            "id": str(gate.get("id", "")),
            "category": "damage" if sub_pool in SUB_POOL_WEIGHTS["damage"] else "survivability",
            "sub_pool": sub_pool,
            "stat": str(gate.get("stat", "")).strip().lower(),
            "score": round(score, 4),
            "derived": not explicit,
            "pass": bool(gate.get("pass")),
            "kind": str(gate.get("kind", "soft")).strip().lower(),
            "threshold": gate.get("threshold"),
            "expected": gate.get("expected"),
            "actual": gate.get("actual"),
        })
    return scored, unscored


def weighted_mean(items):
    """Weighted mean of (value, weight) pairs; None when nothing is available."""
    total = sum(weight for _, weight in items if weight > 0)
    if not total:
        return None
    return round(sum(value * weight for value, weight in items) / total, 4)


def pool_score(scored_gates, sub_pool, pool_profile):
    """Mean score of one sub-pool, honouring the pool profile's defence stats.

    Returns ``(score, gate_ids, excluded)``. Pool gates without a ``stat`` are
    generic and count for every profile; a pool gate whose stat is not in the
    profile is excluded and listed, never scored as a failure.
    """
    profile_stats = POOL_PROFILES.get(pool_profile, POOL_PROFILES["LIFE_STANDARD"])
    included, excluded = [], []
    for gate in scored_gates:
        if gate["sub_pool"] != sub_pool:
            continue
        if sub_pool == "pool" and gate["stat"] and gate["stat"] not in profile_stats:
            excluded.append(gate["id"])
            continue
        included.append(gate)

    if not included:
        return None, [], excluded
    mean = weighted_mean([(gate["score"], 1.0) for gate in included])
    return mean, [gate["id"] for gate in included], excluded


def compute_damage_score(scored_gates, pool_profile):
    """Weighted mean of the damage sub-pools."""
    items, breakdown, excluded = [], {}, []
    for sub_pool, weight in SUB_POOL_WEIGHTS["damage"].items():
        score, ids, excluded_pool = pool_score(scored_gates, sub_pool, pool_profile)
        excluded.extend(excluded_pool)
        if score is None:
            continue
        items.append((score, weight))
        breakdown[sub_pool] = {"score": round(score * 100, 2), "gates": ids, "weight": weight}
    score = weighted_mean(items)
    return (None if score is None else round(score * 100, 2)), breakdown, excluded


def compute_survivability_score(scored_gates, pool_profile):
    """Weighted mean of the survivability sub-pools for the chosen pool profile."""
    items, breakdown, excluded = [], {}, []
    for sub_pool, weight in SUB_POOL_WEIGHTS["survivability"].items():
        score, ids, excluded_pool = pool_score(scored_gates, sub_pool, pool_profile)
        excluded.extend(excluded_pool)
        if score is None:
            continue
        items.append((score, weight))
        breakdown[sub_pool] = {"score": round(score * 100, 2), "gates": ids, "weight": weight}
    score = weighted_mean(items)
    return (None if score is None else round(score * 100, 2)), breakdown, excluded


def fact_is_true(fact):
    """Truth rule for a documented fact.

    Returns True/False, or None when the value carries no usable meaning (for
    example a prose placeholder), so an unusable fact is reported as
    unmeasured instead of counting as true.
    """
    value = fact.get("value")
    if isinstance(value, bool):
        return value
    if isinstance(value, dict) and "count" in value:
        count = value.get("count")
        if not isinstance(count, (int, float)):
            return None
        if "target" not in value:
            return count > 0
        target = value.get("target")
        if not isinstance(target, (int, float)):
            return None
        return count <= target
    if isinstance(value, (int, float)):
        return float(value) > 0
    return None


def normalize_facts(facts):
    """Facts as a list, or wrapped in ``{"facts": [...]}`` by the step writer."""
    if isinstance(facts, dict):
        facts = facts.get("facts", [])
    if not isinstance(facts, (list, tuple)):
        raise SystemExit("facts.json must be an object with a 'facts' array")
    return [fact for fact in facts if isinstance(fact, dict)]


def compute_fact_score(facts, ids):
    """Share of the listed facts that are true, plus the facts that were unusable."""
    present = [fact for fact in normalize_facts(facts) if fact.get("id") in ids]
    if not present:
        return None, []
    usable = [(fact, fact_is_true(fact)) for fact in present]
    unmeasured = [fact.get("id") for fact, truth in usable if truth is None]
    measured = [(fact, truth) for fact, truth in usable if truth is not None]
    if not measured:
        return None, unmeasured
    return round(sum(1.0 for _, truth in measured if truth) / len(measured), 4), unmeasured


def tier_index(tier):
    """Numeric index for an economy tier ("T2", "tier 2", "2"); None if unknown."""
    if isinstance(tier, (int, float)):
        return int(tier)
    text = str(tier or "").strip().lower()
    if not text:
        return None
    digits = "".join(ch for ch in text if ch.isdigit())
    if digits:
        return int(digits)
    names = {"league-start": 0, "league start": 0, "budget": 1, "mid": 2, "endgame": 3}
    return names.get(text)


def find_build_file(run_dir, name):
    """Locate a generated-build file relative to the step's run directory.

    Supports both layouts: ``generated-build/build.json`` beside ``runs/``
    (portable) and ``generated-build/runs/<step>/`` with the blueprint one
    level above the run tree (section 12 of the skill document).
    """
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


def load_gear(run_dir, gear_path=None, build_json_path=None):
    """Locate the step's gear document, or None when nothing usable exists.

    Order: ``--gear``, then the ``gear`` object of build.json, then a ``gear``
    fact. Missing gear leaves the category unmeasured rather than scoring zero.
    """
    if gear_path:
        return load_json(gear_path)

    build_json_path = build_json_path or find_build_file(run_dir, "build.json")
    if os.path.exists(build_json_path):
        build = load_json(build_json_path)
        if isinstance(build, dict) and isinstance(build.get("gear"), dict):
            return build["gear"]

    facts_path = os.path.join(run_dir, "facts.json")
    if os.path.exists(facts_path):
        for fact in normalize_facts(load_json(facts_path)):
            if fact.get("id") == "gear" and isinstance(fact.get("value"), dict):
                return fact["value"]
    return None


def compute_gear_score(gear):
    """1 - share of Mandatory items above the chosen economy tier."""
    if not isinstance(gear, dict):
        return None, None
    economy_tier = tier_index(gear.get("economy_tier"))
    items = [item for item in gear.get("items", []) if isinstance(item, dict)]
    mandatory = [item for item in items if str(item.get("tag", "")).strip().lower() == "mandatory"]
    if not mandatory:
        return None, None
    if economy_tier is None:
        return None, "gear document has no usable economy_tier"

    above = 0
    for item in mandatory:
        item_tier = tier_index(item.get("price_tier"))
        if item_tier is not None and item_tier > economy_tier:
            above += 1
    return round((len(mandatory) - above) / len(mandatory), 4), None


def detect_pool_profile(args, gates, config):
    """Explicit flag, then config.json, then the first gate stat, then life."""
    if args.pool_profile:
        return args.pool_profile.strip().upper()
    configured = str(config.get("pool_profile", "")).strip().upper()
    if configured in POOL_PROFILES:
        return configured
    for gate in gates:
        if not isinstance(gate, dict):
            continue
        stat = str(gate.get("stat", "")).strip().lower()
        for profile, stats in POOL_PROFILES.items():
            if stat in stats and stat != "life":
                return profile
    return "LIFE_STANDARD"


def compute_categories(facts, scored_gates, pool_profile, gear):
    """Six category scores (0-100, or None when the input cannot support them)."""
    categories = {}

    damage, damage_breakdown, damage_excluded = compute_damage_score(scored_gates, pool_profile)
    categories["damage"] = {
        "score": damage, "weight": CATEGORY_WEIGHTS["damage"], "basis": "gate scores",
        "sub_pools": damage_breakdown,
    }

    survivability, survival_breakdown, survival_excluded = compute_survivability_score(
        scored_gates, pool_profile)
    categories["survivability"] = {
        "score": survivability, "weight": CATEGORY_WEIGHTS["survivability"], "basis": "gate scores",
        "sub_pools": survival_breakdown, "pool_profile": pool_profile,
    }

    unmeasured_facts = {}
    for category, ids in FACT_CATEGORIES.items():
        share, unmeasured = compute_fact_score(facts, ids)
        categories[category] = {
            "score": None if share is None else round(share * 100, 2),
            "weight": CATEGORY_WEIGHTS[category],
            "basis": "documented facts",
        }
        if unmeasured:
            unmeasured_facts[category] = unmeasured

    gear_score, gear_problem = compute_gear_score(gear)
    categories["gear_accessibility"] = {
        "score": None if gear_score is None else round(gear_score * 100, 2),
        "weight": CATEGORY_WEIGHTS["gear_accessibility"],
        "basis": "Mandatory items vs economy tier",
    }
    if gear_problem:
        categories["gear_accessibility"]["problem"] = gear_problem

    return categories, sorted(set(damage_excluded + survival_excluded)), unmeasured_facts


def compute_grade(categories):
    """Weighted score (0-100) over the categories that could be computed."""
    available = [(name, data) for name, data in categories.items() if data["score"] is not None]
    weight_covered = sum(data["weight"] for _, data in available)
    if not weight_covered:
        return {"weighted_score": 0.0, "weight_covered": 0.0, "unmeasured_categories":
                sorted(categories), "provisional": True}
    weighted = sum(data["weight"] * data["score"] for _, data in available)
    score = round(weighted / weight_covered, 2)
    unmeasured = sorted(name for name in categories if name not in {c for c, _ in available})
    return {
        "weighted_score": score,
        "weight_covered": round(weight_covered, 2),
        "unmeasured_categories": unmeasured,
        "provisional": bool(unmeasured),
    }


def step_status(grade, hard_failures):
    """Status from the skill document: hard failure wins over every other label."""
    if hard_failures:
        return "FAILED"
    if grade >= 8.0:
        return "PASS"
    if grade >= 7.0:
        return "IMPROVE"
    return "BELOW TARGET"


def main(argv=None):
    print(
        "grade.py is deprecated under Build Generation v3; no gate-derived "
        "checkpoint grade is produced.",
        file=sys.stderr,
    )
    return 2

    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--step", required=True, help="step id, e.g. 5")
    parser.add_argument("--run-dir", default="runs/%(step)s",
                        help="directory holding facts.json and gates.json (default: runs/<step>)")
    parser.add_argument("--out", default=None,
                        help="output JSON path (default: runs/<step>/grade.json)")
    parser.add_argument("--pool-profile", default="",
                        help="defence pool profile: " + ", ".join(sorted(POOL_PROFILES)) +
                             " (default: config.json, else the gate stat, else LIFE_STANDARD)")
    parser.add_argument("--gear", default=None,
                        help="gear document with economy_tier and tagged items "
                             "(default: the gear object in build.json, else a gear fact)")
    parser.add_argument("--build-json", default=None,
                        help="blueprint to read gear from (default: generated-build/build.json "
                             "next to --run-dir)")
    parser.add_argument("--gates", default=None,
                        help="gate results or definitions (default: gate-results.json when "
                             "present, else gates.json)")
    args = parser.parse_args(argv)

    run_dir = os.path.abspath(args.run_dir % {"step": args.step})
    facts_path = os.path.join(run_dir, "facts.json")
    gate_results_path = os.path.join(run_dir, "gate-results.json")
    gates_path = (args.gates
                  or (gate_results_path if os.path.exists(gate_results_path)
                      else os.path.join(run_dir, "gates.json")))
    for path in (facts_path, gates_path):
        if not os.path.exists(path):
            raise SystemExit(f"missing input: {path}")

    facts = load_json(facts_path)
    gate_data = load_json(gates_path)
    gates = gate_data.get("gates", gate_data) if isinstance(gate_data, dict) else gate_data

    config_path = os.path.join(run_dir, "config.json")
    config = load_json(config_path) if os.path.exists(config_path) else {}

    pool_profile = detect_pool_profile(args, gates, config)
    if pool_profile not in POOL_PROFILES:
        raise SystemExit(f"unknown pool profile {pool_profile!r}; expected one of "
                         + ", ".join(sorted(POOL_PROFILES)))

    scored_gates, unscored_gates = load_gates(gates)
    gear = load_gear(run_dir, args.gear, args.build_json)
    categories, excluded_gates, unmeasured_facts = compute_categories(
        facts, scored_gates, pool_profile, gear)
    grade_result = compute_grade(categories)

    hard_failures = [gate for gate in scored_gates
                     if not gate["pass"] and gate["kind"] == "hard"
                     and gate["id"] not in excluded_gates]
    grade_before_cap = grade_result["weighted_score"] / 10.0
    grade = round(grade_before_cap, 1)
    if hard_failures:
        grade = round(min(grade, 4.0), 1)
    status = step_status(grade, hard_failures)

    derived = [gate["id"] for gate in scored_gates if gate["derived"]]
    provisional = bool(grade_result["provisional"] or derived or unscored_gates)

    output = {
        "script": "grade.py",
        "step": args.step,
        "ok": not hard_failures,
        "pool_profile": pool_profile,
        "categories": categories,
        "weighted_score": grade_result["weighted_score"],
        "weight_covered": grade_result["weight_covered"],
        "grade": grade,
        "grade_before_hard_gate_cap": round(grade_before_cap, 2),
        "status": status,
        "provisional": provisional,
        "hard_gate_failures": [gate["id"] for gate in hard_failures],
        "excluded_gates": excluded_gates,
        "unscored_gates": unscored_gates,
        "derived_gate_scores": derived,
        "unmeasured_categories": grade_result["unmeasured_categories"],
        "unmeasured_facts": unmeasured_facts,
        "gates": scored_gates,
        "provenance": {
            "facts_file": facts_path,
            "gates_file": gates_path,
            "config_file": config_path if os.path.exists(config_path) else None,
            "gear_source": "argument" if args.gear else ("build.json" if gear else None),
            "weights_source": "grade.py defaults (PROPOSED)",
        },
    }

    out_path = os.path.abspath(args.out) if args.out else os.path.join(run_dir, "grade.json")
    with open(out_path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(output, handle, indent=2, sort_keys=False)
        handle.write("\n")

    print(f"step {args.step}: grade {grade} status {status} "
          f"(weighted {output['weighted_score']}/100, {output['weight_covered']}% of weight)")
    for name in ("damage", "survivability", "progression", "gear_accessibility",
                 "playability", "tree_efficiency"):
        score = categories[name]["score"]
        shown = "UNMEASURED" if score is None else f"{score:6.2f}"
        print(f"  {name:19s} {shown}")
    if hard_failures:
        print("hard gate failures: " + ", ".join(gate["id"] for gate in hard_failures))
    if grade_result["unmeasured_categories"]:
        print("unmeasured categories: " + ", ".join(grade_result["unmeasured_categories"]))
    print(f"report -> {out_path}")
    return 2 if hard_failures else 0


if __name__ == "__main__":
    sys.exit(main())
