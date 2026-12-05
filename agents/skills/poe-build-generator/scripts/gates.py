#!/usr/bin/env python3
"""gates.py - deterministic gate evaluation for poe-build-generator.

Contract shared by the poe-build-generator scripts:

    inputs   runs/<step>/gates.json (frozen gate definitions), optional
             runs/<step>/measurements.json and runs/<step>/gates.frozen.json
    output   JSON report written to --out (default: runs/<step>/gate-results.json)
    stdout   one summary line plus one line per failed or unmeasured gate
    exit     0 every hard gate is measured and passing, 1 missing or invalid
             input, 2 the step cannot pass (a hard gate failed or is unmeasured)

A gate is defined before measuring and never edited to fit a result. Each
definition carries:

    id           stable identifier, e.g. "resists"
    category     what the gate measures; grade.py maps it to a scoring sub-pool
    kind         "hard" (absolute) or "soft" (target)
    direction    "at-least" (default) or "at-most"
    threshold    the value the build must reach
    expected     full-credit target for the 0-1 score (default: threshold)
    actual       the measured value; absent means UNMEASURED
    stat         optional defence stat, e.g. "life" or "energy-shield"
    explanation  optional author note; generated from the numbers otherwise
    revision     {"reason": ..., "by": ...} required when a frozen gate changes

Measurements may arrive in the definition (``actual``) or in a separate
measurements file (``{"gates": {"resists": 40}}`` or ``{"resists": 40}``).
A gate without a measurement is never reported as passing.

Freeze guard: ``--freeze`` writes ``gates.frozen.json`` once; later runs compare
the definitions against it. A changed, removed or re-kinded gate is rejected
unless its ``revision.reason`` is a real explanation. Reasons that only restate
the failure ("the build failed it", "too hard") are rejected.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timezone

DEFAULT_RUN_DIR = "runs/%(step)s"

# Direction aliases.
AT_LEAST = {"at-least", "at least", "min", ">=", "minimum"}
AT_MOST = {"at-most", "at most", "max", "<=", "maximum"}

# A revision reason that only restates the failure is not a reason.
REASON_DENYLIST = (
    "build failed", "failed it", "does not pass", "did not pass", "too hard",
    "could not reach", "cannot reach", "to pass", "raise the grade",
)

# Fields that must not change after a gate is frozen.
FROZEN_FIELDS = ("category", "kind", "direction", "threshold", "expected")

# Defence stat each pool profile is measured with (grade.py reads the same map).
POOL_STATS = {
    "LIFE_STANDARD": "life",
    "CI_ES": "energy-shield",
    "LOW_LIFE": "life",
    "MINION_OR_PROXY": "minion-survival",
    "MANA_STACKER": "mana",
}

# Shipped proposed thresholds, used by --template.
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


def normalize_direction(value):
    text = str(value or "at-least").strip().lower()
    if text in AT_LEAST:
        return "at-least"
    if text in AT_MOST:
        return "at-most"
    fail(f"unknown gate direction {value!r}; expected at-least or at-most")


def normalize_kind(value):
    text = str(value or "soft").strip().lower()
    if text not in ("hard", "soft"):
        fail(f"unknown gate kind {value!r}; expected hard or soft")
    return text


def clamp(value):
    return max(0.0, min(1.0, float(value)))


def measurement_for(gate, measurements):
    """Actual value from the definition, else the measurements file."""
    actual = gate.get("actual")
    if actual is None:
        actual = measurements.get(str(gate.get("id", "")))
    return actual


def score_gate(actual, threshold, expected, direction):
    """0-1 score: how far the measurement got toward full credit."""
    if actual is None:
        return 0.0
    if direction == "at-least":
        if expected > 0:
            return round(clamp(float(actual) / float(expected)), 4)
        return 1.0 if float(actual) >= float(threshold) else 0.0
    if float(actual) <= 0:
        return 1.0 if float(actual) <= float(threshold) else 0.0
    return round(clamp(float(expected) / float(actual)), 4)


def evaluate(gate, measurements):
    """Evaluate one gate; returns the result entry."""
    gate_id = str(gate.get("id", "")).strip()
    if not gate_id:
        fail("every gate needs an id")
    category = str(gate.get("category", "")).strip()
    if not category:
        fail(f"gate {gate_id} has no category")
    kind = normalize_kind(gate.get("kind"))
    direction = normalize_direction(gate.get("direction"))
    threshold = gate.get("threshold")
    if not isinstance(threshold, (int, float)):
        fail(f"gate {gate_id} has no numeric threshold")
    expected = gate.get("expected", threshold)
    if not isinstance(expected, (int, float)):
        fail(f"gate {gate_id} has a non-numeric expected value")

    actual = measurement_for(gate, measurements)
    if actual is not None and not isinstance(actual, (int, float)):
        fail(f"gate {gate_id} has a non-numeric measurement {actual!r}")

    if actual is None:
        status = "UNMEASURED"
        passed = False
        margin = None
        score = 0.0
        explanation = (f"{gate_id}: no measurement; a gate without a measured value "
                       "never passes")
    else:
        passed = float(actual) >= float(threshold) if direction == "at-least" \
            else float(actual) <= float(threshold)
        margin = round(float(actual) - float(threshold), 4) if direction == "at-least" \
            else round(float(threshold) - float(actual), 4)
        score = score_gate(actual, threshold, expected, direction)
        status = "PASS" if passed else "FAIL"
        explanation = (f"{gate_id}: actual {actual} vs threshold {threshold} "
                       f"({direction}), margin {margin:+g}")

    return {
        "id": gate_id,
        "category": category,
        "kind": kind,
        "direction": direction,
        "threshold": threshold,
        "expected": expected,
        "actual": actual,
        "pass": passed,
        "status": status,
        "margin": margin,
        "score": score,
        "stat": str(gate.get("stat", "")).strip().lower(),
        "explanation": str(gate.get("explanation") or explanation),
    }


def load_measurements(path):
    if not path:
        return {}
    data = load_json(path)
    if not isinstance(data, dict):
        fail(f"{path} must contain a JSON object")
    values = data.get("gates", data)
    if not isinstance(values, dict):
        fail(f"{path}: 'gates' must map gate id -> measurement")
    return values


def load_gate_file(path):
    """Return (gates, logged_revisions) from a gate file."""
    data = load_json(path)
    if isinstance(data, dict):
        gates, revisions = data.get("gates", []), data.get("revisions", [])
    elif isinstance(data, list):
        gates, revisions = data, []
    else:
        fail(f"{path} must contain a list of gates or an object with a 'gates' list")
    if not isinstance(gates, list):
        fail(f"{path}: 'gates' must be a list")
    for gate in gates:
        if not isinstance(gate, dict):
            fail(f"{path}: each gate must be an object")
    if not isinstance(revisions, list):
        fail(f"{path}: 'revisions' must be a list")
    return gates, revisions


def load_definitions(path):
    return load_gate_file(path)[0]


def compare_with_frozen(gates, frozen_path, logged_revisions):
    """Diff current definitions against the frozen ones; returns (revisions, problems).

    A change is allowed only with a logged reason, either inline on the gate
    (``revision``) or in the file's top-level ``revisions`` list. Removals can
    only be justified by a top-level entry, since the gate is gone.
    """
    frozen_gates, _ = load_gate_file(frozen_path)
    frozen_by_id = {str(gate.get("id")): gate for gate in frozen_gates}
    current_by_id = {str(gate.get("id")): gate for gate in gates}
    logged_by_id = {}
    for revision in logged_revisions:
        if isinstance(revision, dict) and revision.get("id"):
            logged_by_id.setdefault(str(revision["id"]), []).append(revision)

    def reason_for(gate_id, field, current_gate):
        for revision in logged_by_id.get(gate_id, []):
            if revision.get("field") in (None, field):
                return revision
        if current_gate is not None:
            return current_gate.get("revision")
        return None

    revisions = []
    for gate_id in sorted(frozen_by_id):
        before = frozen_by_id[gate_id]
        after = current_by_id.get(gate_id)
        if after is None:
            revisions.append({"id": gate_id, "field": "removed", "from": True, "to": False,
                              "reason": reason_for(gate_id, "removed", None)})
            continue
        for field in FROZEN_FIELDS:
            if field in before and before[field] != after.get(field):
                revisions.append({"id": gate_id, "field": field, "from": before[field],
                                  "to": after.get(field),
                                  "reason": reason_for(gate_id, field, after)})

    for gate_id in sorted(set(current_by_id) - set(frozen_by_id)):
        after = current_by_id[gate_id]
        revisions.append({"id": gate_id, "field": "added", "from": None, "to": True,
                          "reason": reason_for(gate_id, "added", after)})

    problems = []
    for revision in revisions:
        reason = revision["reason"]
        if not isinstance(reason, dict) or not str(reason.get("reason", "")).strip():
            problems.append(f"{revision['id']}: {revision['field']} changed without a "
                            "logged revision reason")
            continue
        text = str(reason["reason"]).strip().lower()
        if any(phrase in text for phrase in REASON_DENYLIST):
            problems.append(f"{revision['id']}: revision reason {reason['reason']!r} restates "
                            "the failure instead of explaining the change")
    return revisions, problems


def template_gates(defaults, step, pool_profile, profile):
    """Proposed gate definitions for one step and pool profile, never frozen.

    Order: base gate, then the pool profile's metric and bands, then the gate
    profile's override. A profile override applies to every pool profile, so it
    must stay pool-agnostic.
    """
    if not isinstance(defaults, dict):
        fail("the defaults file must contain a JSON object")
    gates = []
    profile_overrides = (defaults.get("profiles") or {}).get(profile) or {}
    for gate_id, base in (defaults.get("gates") or {}).items():
        if not isinstance(base, dict):
            fail(f"defaults: gate {gate_id} is not an object")
        source = dict(base)
        definition = {
            "id": gate_id,
            "category": source.get("category"),
            "kind": normalize_kind(source.get("kind")),
            "direction": normalize_direction(source.get("direction")),
            "metric": source.get("metric"),
            "stat": "",
            "provenance": "PROPOSED",
            "rationale": str(source.get("rationale", "")),
        }
        bands = source.get("by_step") or {}

        pool = (source.get("pool_profiles") or {}).get(pool_profile)
        if isinstance(pool, dict):
            definition["metric"] = pool.get("metric", definition["metric"])
            definition["stat"] = POOL_STATS.get(pool_profile, "")
            bands = pool.get("by_step", bands)

        override = profile_overrides.get(gate_id)
        if isinstance(pool, dict) and pool_profile not in ("LIFE_STANDARD", "LOW_LIFE"):
            # A profile override describes a life build; it must not become an
            # energy-shield, minion or mana threshold.
            override = None
        if isinstance(override, dict):
            if "metric" in override:
                definition["metric"] = override["metric"]
            if "by_step" in override:
                bands = override["by_step"]
            if override.get("rationale"):
                definition["rationale"] = str(override["rationale"])

        threshold = bands.get(str(step))
        if threshold is None:
            continue
        definition["threshold"] = threshold
        definition["expected"] = threshold
        gates.append(definition)
    return gates


def freeze(gates, path, force):
    if os.path.exists(path) and not force:
        fail(f"{path} already exists; gates are frozen. Pass --force only after a logged "
             "review", 2)
    payload = {
        "frozen_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "gates": gates,
    }
    with open(path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(payload, handle, indent=2)
        handle.write("\n")
    print(f"froze {len(gates)} gates -> {path}")


def main(argv=None):
    print(
        "gates.py is deprecated under Build Generation v3; performance gates "
        "cannot determine progression or acceptance.",
        file=sys.stderr,
    )
    return 2

    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--step", required=True, help="step id, e.g. 5")
    parser.add_argument("--run-dir", default=DEFAULT_RUN_DIR,
                        help="directory holding gates.json (default: runs/<step>)")
    parser.add_argument("--definitions", default=None,
                        help="gate definitions (default: runs/<step>/gates.json)")
    parser.add_argument("--measurements", default=None,
                        help="measured values by gate id (default: runs/<step>/measurements.json "
                             "when present)")
    parser.add_argument("--baseline", default=None,
                        help="frozen gates to compare against (default: "
                             "runs/<step>/gates.frozen.json when present)")
    parser.add_argument("--freeze", action="store_true",
                        help="write runs/<step>/gates.frozen.json from the definitions")
    parser.add_argument("--force", action="store_true",
                        help="overwrite an existing frozen file (requires a logged review)")
    parser.add_argument("--out", default=None,
                        help="output report path (default: runs/<step>/gate-results.json)")
    parser.add_argument("--template", action="store_true",
                        help="write proposed gate definitions for a step instead of "
                             "evaluating; never frozen")
    parser.add_argument("--defaults", default=DEFAULT_DEFAULTS,
                        help="proposed thresholds used by --template "
                             "(default: references/gates.default.json)")
    parser.add_argument("--profile", default="standard",
                        help="gate profile for --template: standard or dad")
    parser.add_argument("--pool-profile", default="LIFE_STANDARD",
                        help="pool profile for --template (default: LIFE_STANDARD)")
    args = parser.parse_args(argv)

    run_dir = os.path.abspath(args.run_dir % {"step": args.step})

    if args.template:
        if not os.path.exists(args.defaults):
            raise SystemExit(f"missing input: {args.defaults}")
        defaults = load_json(args.defaults)
        gates = template_gates(defaults, args.step, args.pool_profile, args.profile)
        if not gates:
            fail(f"the defaults file has no gates for step {args.step} and profile "
                 f"{args.profile}/{args.pool_profile}", 2)
        out_path = os.path.abspath(args.out) if args.out else None
        if out_path:
            with open(out_path, "w", encoding="utf-8", newline="\n") as handle:
                json.dump(gates, handle, indent=2)
                handle.write("\n")
        else:
            print(json.dumps(gates, indent=2))
        print(f"step {args.step}: {len(gates)} proposed gates "
              f"({args.profile}, {args.pool_profile})"
              + (f" -> {out_path}" if out_path else ""))
        return 0

    definitions_path = args.definitions or os.path.join(run_dir, "gates.json")
    if not os.path.exists(definitions_path):
        raise SystemExit(f"missing input: {definitions_path}")

    gates, logged_revisions = load_gate_file(definitions_path)

    measurements_path = args.measurements or os.path.join(run_dir, "measurements.json")
    measurements = load_measurements(measurements_path if os.path.exists(measurements_path)
                                     else None)

    frozen_path = args.baseline or os.path.join(run_dir, "gates.frozen.json")
    if args.freeze:
        freeze(gates, frozen_path, args.force)

    revisions, revision_problems = ([], [])
    if os.path.exists(frozen_path) and not args.freeze:
        revisions, revision_problems = compare_with_frozen(gates, frozen_path,
                                                           logged_revisions)

    results = [evaluate(gate, measurements) for gate in gates]

    hard_failures = [item for item in results if item["kind"] == "hard"
                     and item["status"] == "FAIL"]
    unmeasured_hard = [item for item in results if item["kind"] == "hard"
                       and item["status"] == "UNMEASURED"]
    soft_failures = [item for item in results if item["kind"] == "soft"
                     and item["status"] == "FAIL"]

    if hard_failures:
        status = "FAILED"
    elif unmeasured_hard:
        status = "UNMEASURED"
    else:
        status = "PASS"
    ok = status == "PASS" and not revision_problems

    output = {
        "script": "gates.py",
        "step": args.step,
        "ok": ok,
        "status": status,
        "gates": results,
        "hard_failures": [item["id"] for item in hard_failures],
        "unmeasured_hard_gates": [item["id"] for item in unmeasured_hard],
        "soft_failures": [item["id"] for item in soft_failures],
        "revisions": revisions,
        "revision_problems": revision_problems,
        "provenance": {
            "definitions_file": definitions_path,
            "measurements_file": measurements_path if os.path.exists(measurements_path) else None,
            "frozen_file": frozen_path if os.path.exists(frozen_path) else None,
            "weights": "thresholds from the frozen gate definitions",
        },
    }

    out_path = os.path.abspath(args.out) if args.out else os.path.join(run_dir, "gate-results.json")
    with open(out_path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(output, handle, indent=2)
        handle.write("\n")

    print(f"step {args.step}: {status}, {len(results)} gates "
          f"({len(hard_failures)} hard failed, {len(unmeasured_hard)} hard unmeasured, "
          f"{len(soft_failures)} soft failed) -> {out_path}")
    for item in hard_failures + unmeasured_hard + soft_failures:
        print(f"  - {item['id']}: {item['status']} ({item['explanation']})")
    for problem in revision_problems:
        print(f"  - gate change rejected: {problem}")

    if revision_problems:
        return 2
    return 0 if status == "PASS" else 2


if __name__ == "__main__":
    sys.exit(main())
