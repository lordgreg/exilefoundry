#!/usr/bin/env python3
"""optimize.py - the Phase 6 optimization loop for poe-build-generator.

Contract shared by the poe-build-generator scripts:

    inputs   runs/<step>/optimization.json (candidates and budget), the baseline
             build XML and its PoB metrics, and runs/<step>/gates.json
    output   JSON report written to --out (default: runs/<step>/optimization.json)
             and the winning XML copied to --out-xml (default: runs/<step>/optimized.xml)
    stdout   one summary line plus one line per iteration
    exit     0 loop completed, 1 missing input or tooling, 2 invalid configuration

The LLM proposes the changes; this script measures them and enforces the
stopping rules. Local candidates are single changes. Candidates with an
``architecture`` family may combine coordinated changes. They run before
local candidates, and their count must fit the iteration budget. Set
``require_architectures`` to require at least two families and frozen hard
gates.

A candidate must improve the objective by at least
``min_improvement_percent`` and preserve passing hard gates. Architecture
candidates must pass every hard gate. The report includes rejected and
unexplored candidates and the reason the run stopped.

`optimization.json`:

    {
      "objective": "dps",
      "max_iterations": 15,
      "min_improvement_percent": 1.0,
      "max_stalls": 3,
      "candidates": [
        {"id": "close-combat", "area": "supports",
         "change": "Swap Faster Attacks for Close Combat",
         "xml": "candidates/close-combat.xml"}
      ]
    }

Candidate ``xml`` paths are relative to the run directory. Each candidate is
measured with `pob_calc.py` (headless PoB), so the loop stops rather than
guesses when PoB is unavailable. Gate measurements are read from the metric
named by each gate's ``metric`` field (default: the gate id).
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import os
import shutil
import sys

DEFAULT_RUN_DIR = "runs/%(step)s"

DEFAULT_OPTIONS = {
    "objective": "dps",
    "max_iterations": 15,
    "min_improvement_percent": 1.0,
    "max_stalls": 3,
    "candidates": [],
}

# Directions for objectives that are better when lower.
LOWER_IS_BETTER = {"manaCost"}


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


def load_sibling(module_name):
    """Import a sibling script (hyphen-free name) from this directory."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), module_name + ".py")
    if not os.path.exists(path):
        fail(f"missing input: {path}")
    spec = importlib.util.spec_from_file_location(module_name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def measurements_from_metrics(gate_defs, metrics):
    """Gate id -> measured value, using each gate's ``metric`` (default: its id)."""
    values = {}
    for gate in gate_defs:
        metric = str(gate.get("metric") or gate.get("id") or "")
        if metric in metrics and isinstance(metrics[metric], (int, float)):
            values[str(gate.get("id"))] = metrics[metric]
    return values


def evaluate_gates(gates_module, gate_defs, metrics):
    """Evaluated gate results for one candidate."""
    values = measurements_from_metrics(gate_defs, metrics)
    return [gates_module.evaluate(gate, values) for gate in gate_defs]


def hard_gate_state(results):
    """Hard gate id -> pass; unmeasured counts as not passing."""
    return {item["id"]: bool(item["pass"]) for item in results if item["kind"] == "hard"}


def percent_change(before, after):
    if not isinstance(before, (int, float)) or not isinstance(after, (int, float)):
        return None
    if before == 0:
        return None
    change = (after - before) / abs(before) * 100.0
    return round(change, 4)


def is_improvement(delta, objective):
    if delta is None:
        return False
    return delta < 0 if objective in LOWER_IS_BETTER else delta > 0


def optimize_loop(baseline_metrics, candidates, measure, gates_module, gate_defs, options):
    """Pure loop: measure candidates in order and keep the best valid one.

    ``measure(candidate)`` returns a metrics dict. Returns a report with the
    baseline, the best result, the full history and the stopping reason.
    """
    objective = options["objective"]
    min_improvement = float(options["min_improvement_percent"])
    max_iterations = int(options["max_iterations"])
    max_stalls = int(options["max_stalls"])

    baseline_results = evaluate_gates(gates_module, gate_defs, baseline_metrics)
    baseline_hard = hard_gate_state(baseline_results)

    best = {
        "source": "baseline",
        "xml": options.get("baseline_xml"),
        "metrics": baseline_metrics,
    }
    history, stalls, iterations = [], 0, 0
    stopping_reason = "candidates exhausted"

    architectures = [candidate for candidate in candidates if candidate.get("architecture")]
    refinements = [candidate for candidate in candidates if not candidate.get("architecture")]
    if len(architectures) > max_iterations:
        raise ValueError("the iteration budget must cover every architecture candidate")
    ordered_candidates = architectures + refinements
    for candidate in ordered_candidates:
        if iterations >= max_iterations:
            stopping_reason = f"max iterations reached ({max_iterations})"
            break
        iterations += 1
        architecture = candidate.get("architecture")

        metrics = measure(candidate)
        results = evaluate_gates(gates_module, gate_defs, metrics)
        candidate_hard = hard_gate_state(results)
        regressions = sorted(gate_id for gate_id, passed in baseline_hard.items()
                             if passed and not candidate_hard.get(gate_id, False))

        delta = percent_change(best["metrics"].get(objective), metrics.get(objective))
        improved = (is_improvement(delta, objective)
                    and abs(delta) >= min_improvement)

        accepted = bool(improved and not regressions and (
            not architecture or all(candidate_hard.values())
        ))
        if accepted:
            best = {
                "source": str(candidate.get("id", f"candidate-{iterations}")),
                "xml": candidate.get("xml"),
                "metrics": metrics,
            }
            stalls = 0
            reason = f"accepted: {delta:+.2f}% on {objective}"
        else:
            if not architecture:
                stalls += 1
            if regressions:
                reason = "rejected: hard gate regression " + ", ".join(regressions)
            elif architecture and not all(candidate_hard.values()):
                reason = "rejected: architecture failed a hard gate"
            elif delta is None:
                reason = f"rejected: {objective} is not measured"
            elif not improved:
                moving_backwards = (delta > 0) if objective in LOWER_IS_BETTER else (delta < 0)
                if moving_backwards:
                    reason = f"rejected: {delta:+.2f}% regression on {objective}"
                else:
                    reason = (f"rejected: {delta:+.2f}% is below the "
                              f"{min_improvement:g}% minimum")
            else:
                reason = "rejected: no measurable gain"

        history.append({
            "iteration": iterations,
            "candidate": str(candidate.get("id", "")),
            **({"architecture": architecture} if architecture else {}),
            "area": str(candidate.get("area", "")),
            "change": str(candidate.get("change", "")),
            "xml": candidate.get("xml"),
            "objective_value": metrics.get(objective),
            "delta_percent": delta,
            "accepted": accepted,
            "reason": reason,
            "hard_gate_regressions": regressions,
            "failed_gates": [item["id"] for item in results
                             if item["kind"] == "hard" and item["status"] == "FAIL"],
            "metrics": metrics,
        })

        if not architecture and stalls >= max_stalls:
            stopping_reason = f"no improvement for {max_stalls} consecutive iterations"
            break
    else:
        if iterations == 0:
            stopping_reason = "no candidates"

    return {
        "baseline": {"source": "baseline", "xml": options.get("baseline_xml"),
                     "metrics": baseline_metrics},
        "best": best,
        "iterations": iterations,
        "stopping_reason": stopping_reason,
        "improvement_percent": percent_change(baseline_metrics.get(objective),
                                              best["metrics"].get(objective)),
        "history": history,
        "unexplored_candidates": [
            str(candidate.get("id", "")) for candidate in ordered_candidates[iterations:]
        ],
    }


def main(argv=None):
    print(
        "optimize.py is deprecated under Build Generation v3; its gate-regression "
        "rejection loop is disabled. Use bounded PoB comparisons without "
        "performance pass/fail criteria.",
        file=sys.stderr,
    )
    return 2

    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--step", required=True, help="step id, e.g. 5")
    parser.add_argument("--run-dir", default=DEFAULT_RUN_DIR,
                        help="directory holding optimization.json and the build XML "
                             "(default: runs/<step>)")
    parser.add_argument("--config", default=None,
                        help="optimization config (default: runs/<step>/optimization.json)")
    parser.add_argument("--baseline", default=None,
                        help="baseline build XML (default: runs/<step>/build.xml)")
    parser.add_argument("--baseline-metrics", default=None,
                        help="baseline metrics (default: runs/<step>/pob-metrics.json)")
    parser.add_argument("--gates", default=None,
                        help="gate definitions (default: runs/<step>/gates.json when present)")
    parser.add_argument("--out", default=None,
                        help="report path (default: runs/<step>/optimization.json)")
    parser.add_argument("--out-xml", default=None,
                        help="winning XML path (default: runs/<step>/optimized.xml)")
    parser.add_argument("--pob-src", default=None, help="PathOfBuilding src/ (default: POB_SRC)")
    parser.add_argument("--timeout", type=int, default=180, help="PoB timeout per candidate")
    args = parser.parse_args(argv)

    run_dir = os.path.abspath(args.run_dir % {"step": args.step})
    config_path = args.config or os.path.join(run_dir, "optimization.json")
    if not os.path.exists(config_path):
        raise SystemExit(f"missing input: {config_path}")
    config = load_json(config_path)
    if not isinstance(config, dict):
        fail(f"{config_path} must contain a JSON object", 2)

    options = dict(DEFAULT_OPTIONS)
    options.update({key: value for key, value in config.items() if key != "candidates"})
    candidates = config.get("candidates", [])
    if not isinstance(candidates, list):
        fail(f"{config_path}: 'candidates' must be a list", 2)
    for candidate in candidates:
        if not isinstance(candidate, dict) or not candidate.get("xml"):
            fail(f"{config_path}: every candidate needs an 'xml' path", 2)
        if "architecture" in candidate and (
            not isinstance(candidate["architecture"], str) or not candidate["architecture"].strip()
        ):
            fail(f"{config_path}: 'architecture' must name a candidate family", 2)
        candidate["xml"] = os.path.abspath(os.path.join(run_dir, candidate["xml"]))
        if not os.path.exists(candidate["xml"]):
            fail(f"missing candidate XML: {candidate['xml']}")

    baseline_xml = os.path.abspath(args.baseline or os.path.join(run_dir, "build.xml"))
    if not os.path.exists(baseline_xml):
        raise SystemExit(f"missing input: {baseline_xml}")
    options["baseline_xml"] = baseline_xml

    gates_path = args.gates or os.path.join(run_dir, "gates.json")
    gates_module = load_sibling("gates")
    gate_defs = gates_module.load_gate_file(gates_path)[0] if os.path.exists(gates_path) else []
    if options.get("require_architectures"):
        families = {candidate["architecture"] for candidate in candidates if "architecture" in candidate}
        if len(families) < 2:
            fail(f"{config_path}: at least two distinct architecture families are required", 2)
        if not any(gate["kind"] == "hard" for gate in gate_defs):
            fail(f"{config_path}: architecture comparison requires frozen hard gates", 2)

    pob_calc = load_sibling("pob_calc")
    tooling = {}

    def require_tooling():
        """Resolve LuaJIT and PoB lazily, so an empty candidate list needs neither."""
        if not tooling:
            luajit = pob_calc.find_luajit()
            if not luajit:
                fail("luajit was not found. Set LUAJIT_PATH or install LuaJIT; the loop "
                     "stops here and no values are estimated")
            pob_src = pob_calc.find_pob_src(args.pob_src)
            if not pob_src:
                fail("the PoB source was not found. Set POB_SRC; the loop stops here and "
                     "no values are estimated")
            tooling.update({"luajit": luajit, "pob_src": pob_src})
        return tooling

    baseline_metrics_path = (args.baseline_metrics
                             or os.path.join(run_dir, "pob-metrics.json"))
    if os.path.exists(baseline_metrics_path):
        baseline_data = load_json(baseline_metrics_path)
        baseline_metrics = baseline_data.get("metrics", baseline_data)
    else:
        tooling = require_tooling()
        try:
            baseline_metrics = pob_calc.run_driver(baseline_xml, tooling["pob_src"],
                                                   tooling["luajit"], args.timeout)
        except pob_calc.PobError as exc:
            fail(f"baseline: {exc}")

    def measure(candidate):
        tooling_now = require_tooling()
        try:
            return pob_calc.run_driver(candidate["xml"], tooling_now["pob_src"],
                                       tooling_now["luajit"], args.timeout)
        except pob_calc.PobError as exc:
            fail(f"candidate {candidate.get('id', '?')}: {exc}")

    try:
        result = optimize_loop(baseline_metrics, candidates, measure, gates_module,
                               gate_defs, options)
    except ValueError as exc:
        fail(f"{config_path}: {exc}", 2)

    out_xml = os.path.abspath(args.out_xml or os.path.join(run_dir, "optimized.xml"))
    best_xml = result["best"].get("xml") or baseline_xml
    if os.path.abspath(best_xml) != out_xml:
        shutil.copyfile(best_xml, out_xml)
    result["best"]["xml"] = out_xml

    out_path = os.path.abspath(args.out or os.path.join(run_dir, "optimization.json"))
    report = {
        "script": "optimize.py",
        "step": args.step,
        "ok": True,
        "objective": options["objective"],
        "best": result["best"],
        "baseline": result["baseline"],
        "iterations": result["iterations"],
        "stopping_reason": result["stopping_reason"],
        "improvement_percent": result["improvement_percent"],
        "history": result["history"],
        "unexplored_candidates": result["unexplored_candidates"],
        "provenance": {
            "config": config_path,
            "baseline_xml": baseline_xml,
            "baseline_metrics": (baseline_metrics_path
                                 if os.path.exists(baseline_metrics_path) else "measured"),
            "gates": gates_path if os.path.exists(gates_path) else None,
            "pob_src": tooling.get("pob_src"),
            "max_iterations": options["max_iterations"],
            "min_improvement_percent": options["min_improvement_percent"],
            "max_stalls": options["max_stalls"],
            "estimates": False,
        },
    }

    with open(out_path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(report, handle, indent=2)
        handle.write("\n")

    print(f"step {args.step}: {result['iterations']} iteration(s), best "
          f"{result['best']['source']}, {result['improvement_percent']}% on "
          f"{options['objective']} -> {out_path}")
    for entry in result["history"]:
        print(f"  {entry['iteration']:2d}. {entry['candidate']:24s} "
              f"{entry['delta_percent'] if entry['delta_percent'] is not None else 'n/a'}"
              f"  {entry['reason']}")
    print(f"stopping reason: {result['stopping_reason']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
