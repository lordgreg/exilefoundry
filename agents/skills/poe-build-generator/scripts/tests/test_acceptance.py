#!/usr/bin/env python3
"""Acceptance tests for the poe-build-generator scripts.

Run from the scripts directory:

    python3 -m unittest discover -s tests -v

Every test works on a temporary copy of a fixture, so the committed fixtures
are never modified. The two fixtures are deliberately different:

    fixtures/stale                              historical run artifacts retained
        to exercise consistency and migration checks
    fixtures/consistent                          a step where every recomputed
        value matches, used for the happy path
"""

import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

SCRIPTS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIXTURES = os.path.join(SCRIPTS, "fixtures")


def repo_root(start=SCRIPTS):
    """The BuildPath checkout the skill is being validated against.

    Found by walking up to `package.json` instead of counting directories, so
    the skill keeps working wherever it is installed in the agent's config.
    """
    current = os.path.abspath(start)
    while True:
        if os.path.exists(os.path.join(current, "package.json")):
            return current
        parent = os.path.dirname(current)
        if parent == current:
            raise RuntimeError("not inside the BuildPath repository")
        current = parent


def run(script, *args, cwd=None):
    return subprocess.run([sys.executable, os.path.join(SCRIPTS, script)] + list(args),
                          capture_output=True, text=True, cwd=cwd)


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(data, handle, indent=2)
        handle.write("\n")


def read_json(path):
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


class FixtureRun(unittest.TestCase):
    """A temporary copy of one fixture build, isolated per test."""

    fixture = "consistent"
    step = "3"

    def setUp(self):
        self.root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.root, True)
        shutil.copytree(os.path.join(FIXTURES, self.fixture), self.root,
                        dirs_exist_ok=True)
        self.run_dir = os.path.join(self.root, "runs", self.step)
        self.build_dir = os.path.join(self.root, "generated-build")

    def args(self, *extra):
        return ["--step", self.step, "--run-dir", self.run_dir] + list(extra)

    def path(self, name):
        return os.path.join(self.run_dir, name)

    def report(self, name):
        return read_json(self.path(name))


@unittest.skip("legacy gate-derived grading is disabled under Build Generation v3")
class GradeTest(FixtureRun):
    fixture = "stale"
    step = "5"

    def test_hard_gate_failure_caps_grade(self):
        result = run("grade.py", *self.args())
        self.assertEqual(result.returncode, 2, result.stderr)
        report = self.report("grade.json")

        self.assertEqual(report["status"], "FAILED")
        self.assertEqual(report["grade"], 4.0)
        self.assertGreater(report["grade_before_hard_gate_cap"], 4.0)
        self.assertEqual(report["hard_gate_failures"], ["g3"])

    def test_categories_use_the_documented_scale(self):
        run("grade.py", *self.args())
        report = self.report("grade.json")

        self.assertEqual(report["pool_profile"], "CI_ES")
        self.assertEqual(report["categories"]["damage"]["score"], 100.0)
        self.assertAlmostEqual(report["categories"]["survivability"]["score"], 65.33, places=2)
        for name, category in report["categories"].items():
            if category["score"] is not None:
                self.assertGreaterEqual(category["score"], 0.0, name)
                self.assertLessEqual(category["score"], 100.0, name)
        self.assertAlmostEqual(report["grade_before_hard_gate_cap"],
                               report["weighted_score"] / 10, places=1)

    def test_unmeasured_category_is_reported_not_zeroed(self):
        run("grade.py", *self.args())
        report = self.report("grade.json")
        self.assertIn("gear_accessibility", report["unmeasured_categories"])
        self.assertIsNone(report["categories"]["gear_accessibility"]["score"])
        self.assertTrue(report["provisional"])

    def test_missing_input_exits_1(self):
        empty = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, empty, True)
        result = run("grade.py", "--step", "9", "--run-dir", empty)
        self.assertEqual(result.returncode, 1)
        self.assertIn("missing input", result.stderr)

    def test_lightning_resist_40_fails_its_hard_gate(self):
        """Acceptance test 2: a hard resist gate at 40 makes the step FAILED."""
        self.write_run(gates=[{"id": "res", "category": "resists", "kind": "hard",
                               "expected": 75, "actual": 40, "pass": False}],
                       config={"pool_profile": "LIFE_STANDARD"})
        result = run("grade.py", *self.args())
        self.assertEqual(result.returncode, 2, result.stderr)
        report = self.report("grade.json")
        self.assertEqual(report["status"], "FAILED")
        self.assertLessEqual(report["grade"], 4.0)

    def test_ci_build_is_graded_on_energy_shield_not_life(self):
        """Acceptance test 6: the life gate is excluded for a CI build."""
        gates = [
            {"id": "life", "category": "life-pool", "stat": "life", "kind": "hard",
             "expected": 100, "actual": 50, "pass": False},
            {"id": "es", "category": "energy-shield-pool", "stat": "energy-shield",
             "kind": "soft", "expected": 60, "actual": 70, "pass": True},
        ]
        self.write_run(gates=gates, config={"pool_profile": "CI_ES"})

        result = run("grade.py", *self.args())
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.report("grade.json")
        self.assertEqual(report["pool_profile"], "CI_ES")
        self.assertEqual(report["excluded_gates"], ["life"])
        self.assertEqual(report["hard_gate_failures"], [])
        self.assertNotEqual(report["status"], "FAILED")
        self.assertEqual(report["categories"]["survivability"]["score"], 100.0)

        # The same run under the standard profile must fail on the life gate.
        result = run("grade.py", *self.args("--pool-profile", "LIFE_STANDARD"))
        self.assertEqual(result.returncode, 2)
        self.assertEqual(self.report("grade.json")["hard_gate_failures"], ["life"])

    def test_count_facts_and_unusable_facts(self):
        facts = [
            {"id": "points_within_budget", "value": {"count": 3}},
            {"id": "attributes_met", "value": "described in prose"},
        ]
        self.write_run(facts=facts)
        run("grade.py", *self.args())
        report = self.report("grade.json")
        self.assertEqual(report["categories"]["tree_efficiency"]["score"], 100.0)
        self.assertIn("attributes_met", report["unmeasured_facts"]["tree_efficiency"])

    def test_unknown_gate_category_is_reported(self):
        self.write_run(gates=[{"id": "x", "category": "mystery", "kind": "soft",
                               "expected": 1, "actual": 1, "pass": True}])
        run("grade.py", *self.args())
        report = self.report("grade.json")
        self.assertEqual([gate["id"] for gate in report["unscored_gates"]], ["x"])
        self.assertTrue(report["provisional"])

    def write_run(self, facts=None, gates=None, config=None):
        """Replace the fixture's step inputs with a minimal explicit set."""
        if facts is None:
            facts = [{"id": fact_id, "value": True} for fact_id in
                     ("triggers_defined", "swaps_documented", "gems_verified",
                      "points_within_budget", "mana_sustainable", "reservation_fits",
                      "config_flags_sourced", "apm_fits_playstyle",
                      "no_dead_travel_nodes", "attributes_met")]
        if gates is None:
            gates = [{"id": "dps", "category": "primary-key", "kind": "soft",
                      "expected": 1, "actual": 1, "pass": True}]
        write_json(self.path("facts.json"), {"step": self.step, "facts": facts})
        write_json(self.path("gates.json"), gates)
        write_json(self.path("config.json"), config or {})


class TreeSearchTest(FixtureRun):
    fixture = "consistent"
    step = "3"

    def search(self, *extra):
        result = run("tree-search.py", *self.args("--budget", "5", *extra))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        return self.report("tree-search.json")

    def test_three_connected_routes_within_budget(self):
        report = self.search()
        self.assertEqual(report["root"], "P0")
        self.assertEqual(report["budget"], 5)

        sets = set()
        for name in ("recommended", "damage", "defensive"):
            route = report["routes"][name]
            self.assertTrue(route["node_ids"], name)
            self.assertEqual(route["node_ids"][0], "P0", name)
            self.assertLessEqual(route["points_used"], 5, name)
            self.assertTrue(route["connectivity"]["connected"], name)
            self.assertEqual(route["connectivity"]["dead_ends"], [], name)
            self.assertEqual(set(route["attribute_totals"]), {"str", "dex", "int"})
            self.assertIsNotNone(route["travel_node_share"])
            sets.add(tuple(route["node_ids"]))
        self.assertEqual(len(sets), 3, "all three routes must be distinct")

    def test_defensive_route_includes_the_required_keystone(self):
        report = self.search()
        self.assertIn("K1", report["routes"]["defensive"]["keystones_included"])

    def test_auxiliary_components_are_reported_not_allocated(self):
        report = self.search()
        roots = {component["root"] for component in report["auxiliary_components"]}
        self.assertEqual(roots, {"A1", "M1"})
        for route in report["routes"].values():
            self.assertFalse(set(route["node_ids"]) & {"A1", "M1", "P5", "P6"})

    def test_budget_from_level_and_quest_points(self):
        result = run("tree-search.py", *self.args("--level", "10", "--quest-points", "2"))
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(self.report("tree-search.json")["budget"], 11)

    def test_attribute_requirements_are_checked(self):
        report = self.search("--attributes", "str=1,dex=1,int=1")
        self.assertTrue(report["routes"]["recommended"]["attributes_met"])
        report = self.search("--attributes", "int=999")
        self.assertFalse(report["routes"]["recommended"]["attributes_met"])

    def test_missing_tree_data_exits_1(self):
        os.remove(self.path("tree-data.json"))
        result = run("tree-search.py", *self.args())
        self.assertEqual(result.returncode, 1)
        self.assertIn("missing input", result.stderr)

    def test_unknown_child_is_malformed(self):
        tree = read_json(self.path("tree-data.json"))
        tree["nodes"][0]["children"].append("NOPE")
        write_json(self.path("tree-data.json"), tree)
        result = run("tree-search.py", *self.args())
        self.assertEqual(result.returncode, 2)
        self.assertIn("unknown child NOPE", result.stderr)

    def test_asymmetric_parent_child_is_malformed(self):
        tree = read_json(self.path("tree-data.json"))
        tree["nodes"][1]["parents"] = []
        write_json(self.path("tree-data.json"), tree)
        result = run("tree-search.py", *self.args())
        self.assertEqual(result.returncode, 2)
        self.assertIn("does not list", result.stderr)


class XmlPatchTest(FixtureRun):
    fixture = "consistent"
    step = "3"

    def overrides(self):
        return read_json(self.path("overrides.json"))

    def patch(self, *extra):
        return run("xml-patch.py", *self.args(*extra))

    def test_assembles_and_validates(self):
        result = self.patch()
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.report("xml-patch.json")

        self.assertTrue(report["ok"])
        self.assertEqual(report["mode"], "stub")
        self.assertEqual(report["summary"]["class"], "Witch")
        self.assertEqual(report["summary"]["ascendancy"], "Occultist")
        self.assertEqual(report["summary"]["main_skill"], "Lightning Nova")
        self.assertEqual(report["summary"]["passive_count"], 5)

        with open(self.path("build.xml"), encoding="utf-8") as handle:
            xml = handle.read()
        self.assertIn('<Class name="Witch"/>', xml)
        self.assertIn('<Ascendancy name="Occultist"/>', xml)
        self.assertIn("Lightning Nova", xml)

    def test_rejects_mismatched_ascendancy(self):
        overrides = self.overrides()
        overrides["ascendancy"] = "Marauder"
        write_json(self.path("overrides.json"), overrides)
        result = self.patch()
        self.assertEqual(result.returncode, 2)
        self.assertIn("ascendancy_matches_class", result.stdout)
        self.assertFalse(os.path.exists(self.path("build.xml")))

    def test_rejects_gem_above_character_level(self):
        overrides = self.overrides()
        overrides["gems"] = ["Lightning Nova (level 90)"]
        write_json(self.path("overrides.json"), overrides)
        result = self.patch()
        self.assertEqual(result.returncode, 2)
        self.assertIn("gem_levels", result.stdout)

    def test_rejects_unknown_passive_node(self):
        overrides = self.overrides()
        overrides["passive_nodes"] = overrides["passive_nodes"] + ["NOPE"]
        write_json(self.path("overrides.json"), overrides)
        result = self.patch()
        self.assertEqual(result.returncode, 2)
        self.assertIn("passive_nodes_known", result.stdout)

    def test_rejects_undeclared_support(self):
        overrides = self.overrides()
        overrides["supports"] = ["Not A Real Support"]
        write_json(self.path("overrides.json"), overrides)
        result = self.patch()
        self.assertEqual(result.returncode, 2)
        self.assertIn("supports_declared", result.stdout)

    def test_unknown_override_key_exits_1(self):
        overrides = self.overrides()
        overrides["mystery_flag"] = True
        write_json(self.path("overrides.json"), overrides)
        result = self.patch()
        self.assertEqual(result.returncode, 1)
        self.assertIn("unknown step override keys", result.stderr)

    def test_patches_a_pob_document(self):
        base = os.path.join(self.root, "base.xml")
        with open(base, "w", encoding="utf-8") as handle:
            handle.write('<?xml version="1.0"?>\n'
                         '<PathOfBuilding>\n'
                         '  <Build level="1" className="Witch" ascendClassName="Occultist"/>\n'
                         '  <Tree><Spec nodes="1,2,3"/></Tree>\n'
                         '</PathOfBuilding>\n')
        result = self.patch("--base", base)
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.report("xml-patch.json")
        self.assertEqual(report["mode"], "pob")
        self.assertIn("passive_nodes", report["patched_fields"])

        with open(self.path("build.xml"), encoding="utf-8") as handle:
            xml = handle.read()
        self.assertIn('nodes="P0,P1,P3,K1,P4"', xml)
        self.assertIn('level="84"', xml)


class ConsistencyTest(FixtureRun):
    fixture = "consistent"
    step = "3"

    def setUp(self):
        super().setUp()
        for script in ("tree-search.py", "xml-patch.py"):
            result = run(script, *self.args())
            self.assertIn(result.returncode, (0, 2), result.stderr)

    def check(self):
        return run("consistency-checker.py", *self.args())

    def test_consistent_build_passes(self):
        result = self.check()
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.report("consistency-check.json")
        self.assertTrue(report["consistent"])
        self.assertEqual(report["failed_checks"], [])
        self.assertGreater(report["verified_count"], 0)

    def test_stale_guide_is_caught(self):
        shutil.copy(os.path.join(FIXTURES, "stale", "generated-build", "build.json"),
                    os.path.join(self.build_dir, "build.json"))
        shutil.copy(os.path.join(FIXTURES, "stale", "generated-build", "BUILD.md"),
                    os.path.join(self.build_dir, "BUILD.md"))
        result = self.check()
        self.assertEqual(result.returncode, 2)
        report = self.report("consistency-check.json")
        failed = {item["id"] for item in report["failed_checks"]}
        self.assertIn("checkpoint_40", failed)
        self.assertIn("marker_checkpoint_40", failed)

    def test_missing_blueprint_exits_1(self):
        os.remove(os.path.join(self.build_dir, "build.json"))
        result = self.check()
        self.assertEqual(result.returncode, 1)
        self.assertIn("missing input", result.stderr)

    def test_markdown_tables_are_read(self):
        build = read_json(os.path.join(self.build_dir, "build.json"))
        rows = "\n".join(f"| {key} | {value} (VERIFIED) |" for key, value in build.items())
        with open(os.path.join(self.build_dir, "BUILD.md"), "w", encoding="utf-8") as handle:
            handle.write("# generated-build\n\n| key | value |\n|---|---|\n" + rows + "\n")
        result = self.check()
        report = self.report("consistency-check.json")
        checks = {item["id"]: item for item in report["checks"]}
        self.assertEqual(checks["build_md_vs_build_json"]["status"], "VERIFIED")
        self.assertEqual(checks["numbers_marked"]["status"], "VERIFIED")
        self.assertEqual(result.returncode, 0, result.stdout)

    def test_unmarked_number_fails(self):
        md_path = os.path.join(self.build_dir, "BUILD.md")
        with open(md_path, encoding="utf-8") as handle:
            text = handle.read()
        with open(md_path, "w", encoding="utf-8") as handle:
            handle.write(text.replace("checkpoint_10: 11 nodes (VERIFIED)",
                                      "checkpoint_10: 11 nodes"))
        result = self.check()
        self.assertEqual(result.returncode, 2)
        checks = {item["id"]: item for item in self.report("consistency-check.json")["checks"]}
        self.assertEqual(checks["numbers_marked"]["status"], "FAILED")


@unittest.skip("legacy performance gate evaluation is disabled under Build Generation v3")
class GatesTest(FixtureRun):
    fixture = "consistent"
    step = "3"

    def gates(self):
        return read_json(self.path("gates.json"))

    def run_gates(self, *extra):
        return run("gates.py", *self.args(*extra))

    def test_evaluates_every_gate(self):
        result = self.run_gates()
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.report("gate-results.json")

        self.assertEqual(report["status"], "PASS")
        self.assertTrue(report["ok"])
        self.assertEqual(len(report["gates"]), 5)
        for gate in report["gates"]:
            self.assertIn(gate["status"], {"PASS", "FAIL", "UNMEASURED"})
            self.assertGreaterEqual(gate["score"], 0.0)
            self.assertLessEqual(gate["score"], 1.0)
            self.assertIsNotNone(gate["margin"])

    def test_soft_failure_does_not_fail_the_step(self):
        gates = self.gates()
        gates[2]["actual"] = 60  # resists gate is soft
        write_json(self.path("gates.json"), gates)
        result = self.run_gates()
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.report("gate-results.json")
        self.assertEqual(report["status"], "PASS")
        self.assertEqual(report["soft_failures"], ["g3"])

    def test_hard_failure_exits_2(self):
        gates = self.gates()
        gates[2]["kind"] = "hard"
        gates[2]["actual"] = 40
        write_json(self.path("gates.json"), gates)
        result = self.run_gates()
        self.assertEqual(result.returncode, 2)
        report = self.report("gate-results.json")
        self.assertEqual(report["status"], "FAILED")
        self.assertEqual(report["hard_failures"], ["g3"])

    def test_unmeasured_hard_gate_never_passes(self):
        gates = self.gates()
        gates[2]["kind"] = "hard"
        del gates[2]["actual"]
        write_json(self.path("gates.json"), gates)
        result = self.run_gates()
        self.assertEqual(result.returncode, 2)
        report = self.report("gate-results.json")
        self.assertEqual(report["status"], "UNMEASURED")
        self.assertEqual(report["unmeasured_hard_gates"], ["g3"])
        self.assertFalse(report["gates"][2]["pass"])

    def test_measurements_file_supplies_actuals(self):
        gates = self.gates()
        for gate in gates:
            gate.pop("actual", None)
        write_json(self.path("gates.json"), gates)
        write_json(self.path("measurements.json"),
                   {"gates": {gate["id"]: gate["expected"] for gate in gates}})
        result = self.run_gates()
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.report("gate-results.json")
        self.assertEqual(report["status"], "PASS")
        self.assertEqual(report["provenance"]["measurements_file"], self.path("measurements.json"))

    def test_at_most_direction(self):
        write_json(self.path("gates.json"), [
            {"id": "points", "category": "pool", "kind": "soft", "direction": "at-most",
             "threshold": 60, "expected": 60, "actual": 65}])
        result = self.run_gates()
        self.assertEqual(result.returncode, 0, result.stdout)
        gate = self.report("gate-results.json")["gates"][0]
        self.assertFalse(gate["pass"])
        self.assertEqual(gate["margin"], -5)

    def test_frozen_gate_change_needs_a_reason(self):
        self.assertEqual(self.run_gates("--freeze").returncode, 0)
        self.assertTrue(os.path.exists(self.path("gates.frozen.json")))

        gates = self.gates()
        gates[0]["threshold"] = 0.5
        write_json(self.path("gates.json"), gates)
        result = self.run_gates()
        self.assertEqual(result.returncode, 2)
        report = self.report("gate-results.json")
        self.assertTrue(report["revision_problems"])
        self.assertIn("without a logged revision reason", report["revision_problems"][0])

    def test_change_with_a_logged_reason_is_accepted(self):
        self.assertEqual(self.run_gates("--freeze").returncode, 0)
        gates = self.gates()
        gates[0]["threshold"] = 0.5
        write_json(self.path("gates.json"), {
            "gates": gates,
            "revisions": [{"id": "g1", "field": "threshold", "by": "gregor",
                           "reason": "Aligned with the PoB 2.48 calibration table for step 3"}],
        })
        result = self.run_gates()
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.report("gate-results.json")
        self.assertEqual(report["revision_problems"], [])
        self.assertEqual(report["revisions"][0]["field"], "threshold")

    def test_reason_that_restates_the_failure_is_rejected(self):
        self.assertEqual(self.run_gates("--freeze").returncode, 0)
        gates = self.gates()
        gates[0]["threshold"] = 0.5
        write_json(self.path("gates.json"), {
            "gates": gates,
            "revisions": [{"id": "g1", "field": "threshold", "by": "gregor",
                           "reason": "The build failed it, so the gate is lower now"}],
        })
        result = self.run_gates()
        self.assertEqual(result.returncode, 2)
        self.assertIn("restates the failure",
                      self.report("gate-results.json")["revision_problems"][0])

    def test_grade_consumes_gate_results(self):
        self.assertEqual(self.run_gates().returncode, 0)
        result = run("grade.py", *self.args())
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.report("grade.json")
        self.assertEqual(report["derived_gate_scores"], [])
        self.assertEqual(report["provenance"]["gates_file"], self.path("gate-results.json"))
        self.assertEqual(report["categories"]["damage"]["score"], 100.0)


class PobCalcTest(unittest.TestCase):
    """Share-code handling and comparison; no PoB process needed."""

    def setUp(self):
        self.root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.root, True)
        self.repo = repo_root()
        self.pob_code = os.path.join(self.repo, "public", "builds",
                                     "boneshatter-juggernaut.pob")

    def test_decode_and_encode_round_trip(self):
        xml_path = os.path.join(self.root, "build.xml")
        result = run("pob_calc.py", "decode", "--code-file", self.pob_code, "--out", xml_path)
        self.assertEqual(result.returncode, 0, result.stderr)
        with open(xml_path, encoding="utf-8") as handle:
            first = handle.read()
        self.assertTrue(first.lstrip().startswith("<?xml"))

        code_path = os.path.join(self.root, "code.txt")
        result = run("pob_calc.py", "encode", "--xml", xml_path, "--out", code_path)
        self.assertEqual(result.returncode, 0, result.stderr)

        second_path = os.path.join(self.root, "build-2.xml")
        result = run("pob_calc.py", "decode", "--code-file", code_path, "--out", second_path)
        self.assertEqual(result.returncode, 0, result.stderr)
        with open(second_path, encoding="utf-8") as handle:
            self.assertEqual(handle.read(), first)

    def test_decode_enforces_the_size_cap(self):
        import base64
        import zlib
        payload = '<?xml version="1.0"?><PathOfBuilding>' + (" " * 2000) + "</PathOfBuilding>"
        code = (base64.b64encode(zlib.compress(payload.encode())).decode()
                .replace("+", "-").replace("/", "_").rstrip("="))
        code_path = os.path.join(self.root, "code.txt")
        with open(code_path, "w", encoding="utf-8") as handle:
            handle.write(code)
        result = run("pob_calc.py", "decode", "--code-file", code_path,
                     "--out", os.path.join(self.root, "out.xml"), "--max-bytes", "100")
        self.assertEqual(result.returncode, 1)
        self.assertIn("byte cap", result.stderr)

    def test_decode_rejects_non_xml(self):
        import base64
        import zlib
        code = base64.b64encode(zlib.compress(b"not xml at all")).decode().rstrip("=")
        code_path = os.path.join(self.root, "code.txt")
        with open(code_path, "w", encoding="utf-8") as handle:
            handle.write(code)
        result = run("pob_calc.py", "decode", "--code-file", code_path,
                     "--out", os.path.join(self.root, "out.xml"))
        self.assertEqual(result.returncode, 1)
        self.assertIn("not a PoB XML document", result.stderr)

    def test_missing_luajit_stops_without_estimating(self):
        xml_path = os.path.join(self.root, "build.xml")
        run("pob_calc.py", "decode", "--code-file", self.pob_code, "--out", xml_path)
        env = dict(os.environ, PATH="", LUAJIT_PATH="")
        result = subprocess.run(
            [sys.executable, os.path.join(SCRIPTS, "pob_calc.py"), "stats",
             "--xml", xml_path, "--out", os.path.join(self.root, "metrics.json")],
            capture_output=True, text=True, env=env)
        self.assertEqual(result.returncode, 1)
        self.assertIn("luajit was not found", result.stderr)
        self.assertIn("no values are estimated", result.stderr)
        self.assertFalse(os.path.exists(os.path.join(self.root, "metrics.json")))

    def test_compare_reports_deltas_and_verdict(self):
        base = {"metrics": {"dps": 1000.0, "life": 5000.0, "manaCost": 50.0}}
        candidate = {"metrics": {"dps": 1200.0, "life": 4800.0, "manaCost": 40.0}}
        base_path = os.path.join(self.root, "base.json")
        candidate_path = os.path.join(self.root, "candidate.json")
        write_json(base_path, base)
        write_json(candidate_path, candidate)

        result = run("pob_calc.py", "compare", "--base", base_path,
                     "--candidate", candidate_path, "--objective", "dps")
        self.assertEqual(result.returncode, 0, result.stderr)
        report = read_json(os.path.join(self.root, "pob-comparison.json"))
        self.assertEqual(report["verdict"], "improved")
        self.assertEqual(report["deltas"]["dps"]["percent"], 20.0)
        self.assertEqual([entry["metric"] for entry in report["improvements"]], ["dps", "manaCost"])
        self.assertEqual([entry["metric"] for entry in report["regressions"]], ["life"])


@unittest.skipUnless(os.environ.get("POB_TESTS") == "1",
                     "set POB_TESTS=1 to run the headless PoB test")
class PobStatsTest(unittest.TestCase):
    """Loads a real build in headless PoB; needs LuaJIT, lua-utf8 and POB_SRC."""

    def setUp(self):
        self.root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.root, True)
        self.repo = repo_root()
        code = os.path.join(self.repo, "public", "builds", "boneshatter-juggernaut.pob")
        self.xml = os.path.join(self.root, "build.xml")
        result = run("pob_calc.py", "decode", "--code-file", code, "--out", self.xml)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_stats_measures_and_validates_the_build(self):
        run_dir = os.path.join(self.root, "runs", "5")
        write_json(os.path.join(run_dir, "overrides.json"), {
            "class": "Marauder",
            "main_skill": "Boneshatter",
            "supports": ["Melee Physical Damage", "Brutality", "Pulverise"],
            "level": 90,
            "max_passives": 120,
        })
        result = run("pob_calc.py", "stats", "--xml", self.xml,
                     "--step", "5", "--run-dir", run_dir)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

        report = read_json(os.path.join(run_dir, "pob-metrics.json"))
        self.assertTrue(report["ok"])
        metrics = report["metrics"]
        self.assertEqual(metrics["class"], "Marauder")
        self.assertEqual(metrics["mainSkill"], "Boneshatter")
        self.assertGreater(metrics["dps"], 0)
        self.assertGreater(metrics["life"], 0)
        self.assertEqual(metrics["unresolvedItems"], [])
        self.assertEqual(metrics["unresolvedGems"], [])
        self.assertEqual(metrics["unresolvedNodes"], [])
        self.assertEqual(report["provenance"]["estimates"], False)
        self.assertRegex(report["provenance"]["xml_sha256"], r"^[0-9a-f]{64}$")
        checks = {item["id"]: item["status"] for item in report["checks"]}
        self.assertEqual(checks["class"], "VERIFIED")
        self.assertEqual(checks["main_skill"], "VERIFIED")

    def test_stats_rejects_a_mismatched_run(self):
        run_dir = os.path.join(self.root, "runs", "6")
        write_json(os.path.join(run_dir, "overrides.json"), {
            "class": "Witch",
            "main_skill": "Boneshatter",
            "level": 90,
        })
        result = run("pob_calc.py", "stats", "--xml", self.xml,
                     "--step", "6", "--run-dir", run_dir)
        self.assertEqual(result.returncode, 2)
        report = read_json(os.path.join(run_dir, "pob-metrics.json"))
        failed = {item["id"] for item in report["failed_checks"]}
        self.assertIn("class", failed)


class ValidateTest(FixtureRun):
    fixture = "validated"
    step = "3"

    def validate(self):
        return run("validate.py", *self.args())

    def build(self):
        return read_json(os.path.join(self.build_dir, "build.json"))

    def metrics(self):
        return read_json(self.path("pob-metrics.json"))

    def test_valid_blueprint_passes(self):
        result = self.validate()
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.report("validation.json")
        self.assertTrue(report["ok"])
        self.assertEqual(report["failed_checks"], [])
        self.assertEqual(report["unmeasured_checks"], [])
        self.assertEqual(len(report["checks"]), 11)

    def test_missing_gem_source_fails(self):
        build = self.build()
        del build["steps"]["3"]["gem_sources"]["Lesser Critical Mass Support"]
        write_json(os.path.join(self.build_dir, "build.json"), build)
        result = self.validate()
        self.assertEqual(result.returncode, 2)
        failed = {item["id"] for item in self.report("validation.json")["failed_checks"]}
        self.assertIn("gem_acquisition", failed)

    def test_short_attribute_fails(self):
        metrics = self.metrics()
        metrics["metrics"]["int"] = 90
        write_json(self.path("pob-metrics.json"), metrics)
        result = self.validate()
        self.assertEqual(result.returncode, 2)
        failed = {item["id"] for item in self.report("validation.json")["failed_checks"]}
        self.assertIn("attributes_met", failed)

    def test_low_resistance_is_reported_without_a_gate(self):
        metrics = self.metrics()
        metrics["metrics"]["lightningResist"] = 40
        write_json(self.path("pob-metrics.json"), metrics)
        result = self.validate()
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.report("validation.json")
        self.assertEqual(report["failed_checks"], [])
        self.assertNotIn("resists", {item["id"] for item in report["checks"]})

    def test_ascendancy_points_cannot_exceed_labs(self):
        build = self.build()
        build["steps"]["3"]["labs_completed"] = 1
        write_json(os.path.join(self.build_dir, "build.json"), build)
        result = self.validate()
        self.assertEqual(result.returncode, 2)
        failed = {item["id"] for item in self.report("validation.json")["failed_checks"]}
        self.assertIn("ascendancy_progression", failed)

    def test_link_requirement_must_fit_the_gear(self):
        build = self.build()
        build["steps"]["3"]["skills"]["main"]["links"] = 6
        write_json(os.path.join(self.build_dir, "build.json"), build)
        result = self.validate()
        self.assertEqual(result.returncode, 2)
        failed = {item["id"] for item in self.report("validation.json")["failed_checks"]}
        self.assertIn("links", failed)

    def test_untagged_and_unaffordable_gear_fails(self):
        build = self.build()
        build["gear"]["items"][0]["tag"] = "Great"
        build["gear"]["items"][1]["tag"] = "Mandatory"
        build["gear"]["items"][1]["price_tier"] = "T6"
        write_json(os.path.join(self.build_dir, "build.json"), build)
        result = self.validate()
        self.assertEqual(result.returncode, 2)
        failed = {item["id"] for item in self.report("validation.json")["failed_checks"]}
        self.assertIn("gear_tagged", failed)
        self.assertIn("mandatory_affordable", failed)

    def test_undeclared_support_fails(self):
        build = self.build()
        build["steps"]["3"]["skills"]["supports"] = ["Not A Gem"]
        write_json(os.path.join(self.build_dir, "build.json"), build)
        result = self.validate()
        self.assertEqual(result.returncode, 2)
        failed = {item["id"] for item in self.report("validation.json")["failed_checks"]}
        self.assertIn("supports_declared", failed)

    def test_missing_metrics_is_unmeasured_not_a_pass(self):
        os.remove(self.path("pob-metrics.json"))
        result = self.validate()
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.report("validation.json")
        self.assertTrue(report["ok"])
        unmeasured = {item["id"] for item in report["unmeasured_checks"]}
        for check_id in ("attributes_met", "unresolved_ids"):
            self.assertIn(check_id, unmeasured)
        self.assertNotIn("passive_budget", {item["id"] for item in report["checks"]})
        self.assertNotIn("resists", {item["id"] for item in report["checks"]})

    def test_missing_blueprint_exits_1(self):
        os.remove(os.path.join(self.build_dir, "build.json"))
        result = self.validate()
        self.assertEqual(result.returncode, 1)
        self.assertIn("missing input", result.stderr)


@unittest.skip("legacy gate-regression optimization is disabled under Build Generation v3")
class OptimizeTest(unittest.TestCase):
    """The loop logic is pure, so it is tested without running PoB."""

    def setUp(self):
        self.root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.root, True)
        self.optimize = self.load_script("optimize")
        self.gates = self.load_script("gates")
        self.gate_defs = [{"id": "life", "category": "pool", "kind": "hard",
                           "metric": "life", "threshold": 100, "expected": 100}]

    def load_script(self, name):
        import importlib.util
        path = os.path.join(SCRIPTS, name + ".py")
        spec = importlib.util.spec_from_file_location(name, path)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module

    def options(self, **overrides):
        options = {"objective": "dps", "max_iterations": 15,
                   "min_improvement_percent": 1.0, "max_stalls": 3,
                   "baseline_xml": "/baseline.xml"}
        options.update(overrides)
        return options

    def loop(self, baseline, candidates, **overrides):
        measure = lambda candidate: dict(candidate["metrics"])
        return self.optimize.optimize_loop(baseline, candidates, measure, self.gates,
                                           self.gate_defs, self.options(**overrides))

    def test_keeps_only_improvements_and_the_best(self):
        result = self.loop(
            {"dps": 1000, "life": 120},
            [{"id": "c1", "xml": "c1.xml", "metrics": {"dps": 1050, "life": 120}},
             {"id": "c2", "xml": "c2.xml", "metrics": {"dps": 1030, "life": 120}},
             {"id": "c3", "xml": "c3.xml", "metrics": {"dps": 1100, "life": 120}}])
        self.assertEqual(result["best"]["source"], "c3")
        self.assertEqual(result["improvement_percent"], 10.0)
        self.assertEqual([entry["accepted"] for entry in result["history"]],
                         [True, False, True])
        self.assertIn("regression on dps", result["history"][1]["reason"])

    def test_rejects_a_hard_gate_regression(self):
        result = self.loop(
            {"dps": 1000, "life": 120},
            [{"id": "glass", "xml": "glass.xml", "metrics": {"dps": 2000, "life": 80}}])
        self.assertEqual(result["best"]["source"], "baseline")
        self.assertEqual(result["history"][0]["hard_gate_regressions"], ["life"])
        self.assertIn("hard gate regression", result["history"][0]["reason"])

    def test_stops_after_consecutive_stalls(self):
        result = self.loop(
            {"dps": 1000, "life": 120},
            [{"id": f"c{index}", "xml": f"c{index}.xml",
              "metrics": {"dps": 1000.5, "life": 120}} for index in range(1, 5)],
            max_stalls=3)
        self.assertEqual(result["iterations"], 3)
        self.assertEqual(result["stopping_reason"],
                         "no improvement for 3 consecutive iterations")

    def test_measures_architectures_before_local_stopping(self):
        result = self.loop(
            {"dps": 1000, "life": 120},
            [{"id": "local", "metrics": {"dps": 1000, "life": 120}},
             {"id": "poor", "architecture": "block", "metrics": {"dps": 900, "life": 120}},
             {"id": "viable", "architecture": "mana", "metrics": {"dps": 1200, "life": 120}},
             {"id": "unseen", "metrics": {"dps": 1500, "life": 120}}],
            max_stalls=1)
        self.assertEqual([entry["candidate"] for entry in result["history"]],
                         ["poor", "viable", "local"])
        self.assertEqual(result["best"]["source"], "viable")
        self.assertEqual(result["unexplored_candidates"], ["unseen"])

    def test_architecture_must_pass_even_when_baseline_failed(self):
        result = self.loop(
            {"dps": 1000, "life": 80},
            [{"id": "glass", "architecture": "crit", "metrics": {"dps": 2000, "life": 80}}])
        self.assertEqual(result["best"]["source"], "baseline")
        self.assertIn("failed a hard gate", result["history"][0]["reason"])

    def test_iteration_limit_cannot_skip_architectures(self):
        with self.assertRaisesRegex(ValueError, "cover every architecture candidate"):
            self.loop({"dps": 1000, "life": 120},
                      [{"architecture": "crit"}, {"architecture": "mana"}],
                      max_iterations=1)

    def test_stops_at_max_iterations(self):
        result = self.loop(
            {"dps": 1000, "life": 120},
            [{"id": f"c{index}", "xml": f"c{index}.xml",
              "metrics": {"dps": 1000 + index * 50, "life": 120}} for index in range(1, 6)],
            max_iterations=2)
        self.assertEqual(result["iterations"], 2)
        self.assertIn("max iterations", result["stopping_reason"])

    def test_lower_is_better_objective(self):
        result = self.loop(
            {"dps": 1000, "life": 120, "manaCost": 50},
            [{"id": "cheap", "xml": "cheap.xml",
              "metrics": {"dps": 1000, "life": 120, "manaCost": 45}}],
            objective="manaCost")
        self.assertEqual(result["best"]["source"], "cheap")
        self.assertEqual(result["history"][0]["delta_percent"], -10.0)

    def test_no_candidates(self):
        result = self.loop({"dps": 1000, "life": 120}, [])
        self.assertEqual(result["iterations"], 0)
        self.assertEqual(result["stopping_reason"], "no candidates")

    def test_cli_without_candidates_needs_no_pob(self):
        run_dir = os.path.join(self.root, "runs", "5")
        write_json(os.path.join(run_dir, "optimization.json"),
                   {"objective": "dps", "candidates": []})
        write_json(os.path.join(run_dir, "pob-metrics.json"),
                   {"metrics": {"dps": 1000, "life": 120}})
        with open(os.path.join(run_dir, "build.xml"), "w", encoding="utf-8") as handle:
            handle.write('<?xml version="1.0"?><PathOfBuilding/>\n')
        write_json(os.path.join(run_dir, "gates.json"), self.gate_defs)

        result = run("optimize.py", "--step", "5", "--run-dir", run_dir)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        report = read_json(os.path.join(run_dir, "optimization.json"))
        self.assertEqual(report["best"]["source"], "baseline")
        self.assertEqual(report["stopping_reason"], "no candidates")

    def test_missing_config_exits_1(self):
        result = run("optimize.py", "--step", "9",
                     "--run-dir", os.path.join(self.root, "runs", "9"))
        self.assertEqual(result.returncode, 1)
        self.assertIn("missing input", result.stderr)


class DataScriptTest(unittest.TestCase):
    """Shared setup for the data extractors: sources are local fixtures."""

    def setUp(self):
        self.root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.root, True)
        self.data = os.path.join(FIXTURES, "data")

    def out(self, name):
        return os.path.join(self.root, name)

    def read(self, name):
        return read_json(self.out(name))


class GemsTest(DataScriptTest):
    def gems(self, *extra):
        return run("gems.py", "--game-version", "3.30",
                   "--source", os.path.join(self.data, "repoe-gems.json"),
                   "--ascendancies", os.path.join(self.data, "ascendancies.json"),
                   "--out", self.out("gems.json"), *extra)

    def test_extracts_gems_supports_and_ascendancies(self):
        result = self.gems()
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.read("gems.json")
        self.assertTrue(report["ok"])
        names = [gem["name"] for gem in report["gems"]]
        self.assertEqual(names, ["Lesser Critical Mass Support", "Lightning Nova"])
        self.assertNotIn("Unreleased Skill", names)
        self.assertEqual(report["supports"], ["Lesser Critical Mass Support"])
        self.assertEqual([entry["name"] for entry in report["ascendancies"]],
                         ["Juggernaut", "Occultist"])
        self.assertEqual(report["provenance"]["gems"]["game_version"], "3.30")
        self.assertRegex(report["provenance"]["gems"]["sha256"], r"^[0-9a-f]{64}$")
        self.assertFalse(report["provenance"]["gems"]["cached"])

    def test_gem_without_a_name_is_a_problem(self):
        raw = read_json(os.path.join(self.data, "repoe-gems.json"))
        raw["Metadata/Items/Gems/Broken"] = {"base_item": {}, "is_support": False}
        source = self.out("broken-gems.json")
        write_json(source, raw)
        result = run("gems.py", "--game-version", "3.30", "--source", source,
                     "--out", self.out("gems.json"))
        self.assertEqual(result.returncode, 2)
        self.assertIn("no base_item.display_name", result.stdout)

    def test_invalid_ascendancy_document_fails(self):
        source = self.out("ascendancies.json")
        write_json(source, [{"class": "Witch"}])
        result = run("gems.py", "--game-version", "3.30",
                     "--source", os.path.join(self.data, "repoe-gems.json"),
                     "--ascendancies", source, "--out", self.out("gems.json"))
        self.assertEqual(result.returncode, 2)
        self.assertIn("no name", result.stdout)

    def test_missing_source_exits_1(self):
        result = run("gems.py", "--game-version", "3.30",
                     "--source", os.path.join(self.root, "nope.json"),
                     "--out", self.out("gems.json"))
        self.assertEqual(result.returncode, 1)
        self.assertIn("missing input", result.stderr)


class VendorTest(DataScriptTest):
    def test_extracts_quest_and_vendor_tables(self):
        result = run("vendor.py", "--game-version", "3.30",
                     "--source", os.path.join(self.data, "vendor.html"),
                     "--out", self.out("vendor.json"))
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.read("vendor.json")
        self.assertEqual([entry["quest"] for entry in report["quests"]],
                         ["Breaking Some Eggs", "The Siren's Cadence"])
        self.assertEqual(report["quests"][0]["rewards"],
                         ["Lightning Nova", "Lesser Critical Mass Support"])
        self.assertEqual(report["vendor_gems"][0]["gems"],
                         ["Lightning Nova", "Lesser Critical Mass Support"])
        self.assertEqual(report["provenance"]["page"]["game_version"], "3.30")

    def test_page_without_tables_is_rejected(self):
        page = self.out("empty.html")
        with open(page, "w", encoding="utf-8") as handle:
            handle.write("<html><body><p>nothing here</p></body></html>")
        result = run("vendor.py", "--game-version", "3.30", "--source", page,
                     "--out", self.out("vendor.json"))
        self.assertEqual(result.returncode, 2)
        self.assertIn("no quest reward or vendor gem table", result.stdout)

    def test_missing_page_exits_1(self):
        result = run("vendor.py", "--game-version", "3.30",
                     "--source", os.path.join(self.root, "nope.html"),
                     "--out", self.out("vendor.json"))
        self.assertEqual(result.returncode, 1)
        self.assertIn("missing input", result.stderr)


class PricesTest(DataScriptTest):
    def prices(self, *extra):
        return run("prices.py", "--game-version", "3.30",
                   "--source", os.path.join(self.data, "economy.json"),
                   "--out", self.out("prices.json"), *extra)

    def test_tiers_follow_the_economy_rules(self):
        result = self.prices()
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.read("prices.json")
        self.assertEqual(report["divine_chaos"], 120.0)
        self.assertEqual(report["league"]["name"], "Keepers of the Flame")
        self.assertEqual(report["tiers"]["currency"],
                         {"Chaos Orb": 3, "Divine Orb": 1, "Exalted Orb": 2})
        self.assertEqual(report["tiers"]["fragment"], {"Sacred Orb": 2})
        self.assertEqual(report["tiers"]["divination"], {"The Doctor": 3})
        self.assertEqual(report["tiers"]["uniqueBase"],
                         {"Despot Axe": 1, "Iron Ring": 3, "Royal Burgonet": 2})
        self.assertEqual(report["provenance"]["game_version"], "3.30")

    def test_sparse_entries_are_reported_not_promoted(self):
        self.prices()
        report = self.read("prices.json")
        self.assertEqual(report["sparse"],
                         [{"kind": "currency", "name": "Rare Thing", "count": 2}])
        self.assertNotIn("Rare Thing", report["tiers"]["currency"])

    def test_fallback_supplies_a_sparse_value(self):
        result = self.prices("--fallback", os.path.join(self.data, "fallback.json"))
        self.assertEqual(result.returncode, 0, result.stdout)
        report = self.read("prices.json")
        self.assertEqual(report["tiers"]["currency"]["Rare Thing"], 2)
        self.assertTrue(report["sparse"][0]["fallback"])

    def test_missing_divine_price_cannot_be_tiered(self):
        bundle = read_json(os.path.join(self.data, "economy.json"))
        bundle["currency"]["lines"] = [line for line in bundle["currency"]["lines"]
                                       if line["currencyTypeName"] != "Divine Orb"]
        source = self.out("no-divine.json")
        write_json(source, bundle)
        result = run("prices.py", "--game-version", "3.30", "--source", source,
                     "--out", self.out("prices.json"))
        self.assertEqual(result.returncode, 2)
        self.assertIn("Divine Orb price", result.stdout)


class ResearchTest(DataScriptTest):
    def setUp(self):
        super().setUp()
        self.run_dir = os.path.join(self.root, "build", "runs", "3")
        os.makedirs(self.run_dir, exist_ok=True)
        shutil.copy(os.path.join(FIXTURES, "research", "runs", "3", "research.json"),
                    os.path.join(self.run_dir, "research.json"))

    def research(self):
        return run("research.py", "--step", "3", "--run-dir", self.run_dir)

    def test_report_lists_sources_conflicts_and_uncertainties(self):
        result = self.research()
        self.assertEqual(result.returncode, 0, result.stdout)
        markdown_path = os.path.join(self.root, "build", "reports", "research.md")
        self.assertTrue(os.path.exists(markdown_path))
        with open(markdown_path, encoding="utf-8") as handle:
            markdown = handle.read()
        for heading in ("## Sources", "## Conflicts", "## Uncertainties"):
            self.assertIn(heading, markdown)
        self.assertIn("Path of Building Community", markdown)
        self.assertIn("2.48.0", markdown)
        self.assertIn("Resolution:", markdown)

        report = read_json(os.path.join(self.run_dir, "research-report.json"))
        self.assertTrue(report["ok"])
        self.assertEqual(report["counts"],
                         {"sources": 2, "conflicts": 1, "uncertainties": 1})

    def test_source_without_a_version_is_rejected(self):
        research = read_json(os.path.join(self.run_dir, "research.json"))
        del research["sources"][0]["version"]
        write_json(os.path.join(self.run_dir, "research.json"), research)
        result = self.research()
        self.assertEqual(result.returncode, 2)
        self.assertIn("sources", result.stdout)

    def test_conflict_with_one_claim_is_rejected(self):
        research = read_json(os.path.join(self.run_dir, "research.json"))
        research["conflicts"][0]["claims"] = research["conflicts"][0]["claims"][:1]
        write_json(os.path.join(self.run_dir, "research.json"), research)
        result = self.research()
        self.assertEqual(result.returncode, 2)
        self.assertIn("fewer than two claims", result.stdout)

    def test_uncertainty_without_a_next_action_is_rejected(self):
        research = read_json(os.path.join(self.run_dir, "research.json"))
        del research["uncertainties"][0]["next"]
        write_json(os.path.join(self.run_dir, "research.json"), research)
        result = self.research()
        self.assertEqual(result.returncode, 2)
        self.assertIn("uncertainties", result.stdout)

    def test_missing_research_exits_1(self):
        os.remove(os.path.join(self.run_dir, "research.json"))
        result = self.research()
        self.assertEqual(result.returncode, 1)
        self.assertIn("missing input", result.stderr)


@unittest.skip("legacy performance gate templates are disabled under Build Generation v3")
class GatesTemplateTest(DataScriptTest):
    def template(self, *extra):
        return run("gates.py", "--template", "--step", "5", *extra,
                   "--out", self.out("gates.json"))

    def test_template_scales_to_the_pool_profile(self):
        result = self.template("--pool-profile", "CI_ES")
        self.assertEqual(result.returncode, 0, result.stdout)
        gates = {gate["id"]: gate for gate in self.read("gates.json")}
        self.assertEqual(gates["life-pool"]["metric"], "energyShield")
        self.assertEqual(gates["life-pool"]["stat"], "energy-shield")
        self.assertEqual(gates["life-pool"]["threshold"], 7000)
        self.assertEqual(gates["resists"]["threshold"], 75)
        self.assertEqual(gates["resists"]["provenance"], "PROPOSED")
        self.assertEqual(gates["resists"]["expected"], gates["resists"]["threshold"])

    def test_profile_override_changes_the_threshold(self):
        standard = run("gates.py", "--template", "--step", "1", "--profile", "standard",
                       "--out", self.out("standard.json"))
        dad = run("gates.py", "--template", "--step", "1", "--profile", "dad",
                  "--out", self.out("dad.json"))
        self.assertEqual(standard.returncode, 0, standard.stdout)
        self.assertEqual(dad.returncode, 0, dad.stdout)
        standard_gates = {gate["id"]: gate for gate in self.read("standard.json")}
        dad_gates = {gate["id"]: gate for gate in self.read("dad.json")}
        self.assertEqual(standard_gates["resists"]["threshold"], -60)
        self.assertEqual(standard_gates["life-pool"]["threshold"], 700)
        self.assertEqual(dad_gates["resists"]["threshold"], -60)
        self.assertEqual(dad_gates["life-pool"]["threshold"], 600)

    def test_missing_defaults_exits_1(self):
        result = run("gates.py", "--template", "--step", "5",
                     "--defaults", os.path.join(self.root, "nope.json"),
                     "--out", self.out("gates.json"))
        self.assertEqual(result.returncode, 1)
        self.assertIn("missing input", result.stderr)


class IntakeTest(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.root, True)

    def intake(self, request, *extra):
        return run("intake.py", "--request", request,
                   "--out", os.path.join(self.root, "requirements.json"), *extra)

    def test_caster_juggernaut_conflicts(self):
        result = self.intake("caster + juggernaut")
        self.assertEqual(result.returncode, 2)
        self.assertIn("CONFLICT", result.stdout)
        report = read_json(os.path.join(self.root, "requirements.report.json"))
        self.assertEqual(report["status"], "CONFLICT")
        self.assertFalse(report["ok"])
        self.assertEqual(report["conflicts"][0]["ascendancy"], "Juggernaut")
        self.assertIn("caster", report["conflicts"][0]["archetype"])
        self.assertIn("Occultist", report["alternatives"]["caster"]["Witch"])

    def test_force_proceeds_and_records_the_conflict(self):
        result = self.intake("caster + juggernaut", "--force")
        self.assertEqual(result.returncode, 0, result.stdout)
        report = read_json(os.path.join(self.root, "requirements.report.json"))
        self.assertEqual(report["status"], "FORCED")
        self.assertTrue(report["forced"])
        self.assertTrue(report["ok"])
        requirements = read_json(os.path.join(self.root, "requirements.json"))
        self.assertEqual(requirements["status"], "FORCED")
        self.assertTrue(requirements["forced"])
        self.assertEqual(requirements["ascendancy"], "Juggernaut")
        self.assertEqual(requirements["archetype"], "caster")

    def test_compatible_request_passes(self):
        result = self.intake("melee + juggernaut")
        self.assertEqual(result.returncode, 0, result.stdout)
        report = read_json(os.path.join(self.root, "requirements.report.json"))
        self.assertEqual(report["status"], "OK")
        self.assertEqual(report["request"]["class"], "Marauder")

    def test_poe2_is_declined_even_with_force(self):
        result = self.intake("poe 2 caster", "--force")
        self.assertEqual(result.returncode, 2)
        self.assertIn("DECLINED", result.stdout)
        report = read_json(os.path.join(self.root, "requirements.report.json"))
        self.assertEqual(report["status"], "DECLINED")
        self.assertFalse(report["ok"])

    def test_impossible_class_ascendancy_pair_fails_even_with_force(self):
        result = self.intake("juggernaut + witch", "--force")
        self.assertEqual(result.returncode, 2)
        report = read_json(os.path.join(self.root, "requirements.report.json"))
        self.assertEqual(report["status"], "FAILED")
        checks = {item["id"]: item for item in report["checks"]}
        self.assertEqual(checks["ascendancy_class"]["status"], "FAILED")

    def test_bare_ascendancy_infers_an_archetype(self):
        result = self.intake("juggernaut")
        self.assertEqual(result.returncode, 0, result.stdout)
        report = read_json(os.path.join(self.root, "requirements.report.json"))
        self.assertEqual(report["inferred_archetype"], "melee")
        self.assertEqual(report["request"]["archetype"], "melee")

    def test_requirements_file_is_accepted(self):
        path = os.path.join(self.root, "input.json")
        write_json(path, {"archetype": "minion", "ascendancy": "Necromancer",
                          "league": "Keepers"})
        result = run("intake.py", "--requirements", path,
                     "--out", os.path.join(self.root, "requirements.json"))
        self.assertEqual(result.returncode, 0, result.stdout)
        requirements = read_json(os.path.join(self.root, "requirements.json"))
        self.assertEqual(requirements["class"], "Witch")
        self.assertEqual(requirements["league"], "Keepers")

    def test_missing_input_exits_1(self):
        result = run("intake.py", "--requirements", os.path.join(self.root, "nope.json"),
                     "--out", os.path.join(self.root, "requirements.json"))
        self.assertEqual(result.returncode, 1)
        self.assertIn("missing input", result.stderr)


class BatchTest(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.root, True)
        self.repo = repo_root()
        self.builds = os.path.join(self.repo, "public", "builds")

    def test_offline_batch_checks_every_published_guide(self):
        result = run("pob_calc.py", "batch", "--offline", "--dir", self.builds,
                     "--out", os.path.join(self.root, "report.json"))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        report = read_json(os.path.join(self.root, "report.json"))
        self.assertEqual(report["mode"], "offline")
        self.assertTrue(report["ok"])
        self.assertGreaterEqual(report["counts"]["builds"], 20)
        self.assertEqual(report["counts"]["failed"], 0)
        for build in report["builds"]:
            self.assertTrue(build["class"], build["name"])
            self.assertGreater(build["level"], 0, build["name"])
            self.assertGreater(build["passiveCount"], 0, build["name"])

    def test_offline_batch_honours_the_limit(self):
        result = run("pob_calc.py", "batch", "--offline", "--dir", self.builds,
                     "--limit", "2", "--out", os.path.join(self.root, "report.json"))
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertEqual(read_json(os.path.join(self.root, "report.json"))["counts"]["builds"], 2)

    def test_missing_directory_exits_1(self):
        result = run("pob_calc.py", "batch", "--offline",
                     "--dir", os.path.join(self.root, "nope"),
                     "--out", os.path.join(self.root, "report.json"))
        self.assertEqual(result.returncode, 1)
        self.assertIn("missing input", result.stderr)


@unittest.skipUnless(os.environ.get("POB_TESTS") == "1",
                     "set POB_TESTS=1 to run the headless PoB test")
class BatchPobTest(unittest.TestCase):
    def test_batch_measures_published_guides(self):
        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root, True)
        repo = repo_root()
        result = run("pob_calc.py", "batch", "--dir", os.path.join(repo, "public", "builds"),
                     "--limit", "2", "--out", os.path.join(root, "report.json"))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        report = read_json(os.path.join(root, "report.json"))
        self.assertEqual(report["mode"], "pob")
        self.assertEqual(report["counts"]["ok"], 2)
        for build in report["builds"]:
            self.assertGreater(build["dps"], 0, build["name"])
            self.assertGreater(build["life"], 0, build["name"])
            self.assertNotEqual(build["ascendancy"], "None", build["name"])
            self.assertGreater(build["ascendancyNodes"], 0, build["name"])


def compiled_build_count(directory):
    """How many guides the repository ships, read from the directory.

    The corpus grows with every guide, so a pinned number turns adding one
    into a test failure that says nothing about the code under test.
    """
    skipped = {"index.json", "calibration.json", "pob-links.json"}
    return len([name for name in os.listdir(directory)
                if name.endswith(".json") and name not in skipped])


class BridgeTest(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.root, True)
        self.repo = repo_root()
        self.builds = os.path.join(self.repo, "src", "generated", "builds")

    def test_maps_and_validates_every_build(self):
        out = os.path.join(self.root, "bridge")
        result = run("bridge.py", "--builds", self.builds, "--out-dir", out,
                     "--validate")
        self.assertEqual(result.returncode, 0, result.stdout)
        report = read_json(os.path.join(out, "bridge-report.json"))
        self.assertEqual(report["builds"], compiled_build_count(self.builds))
        self.assertEqual(report["blueprints"], compiled_build_count(self.builds))
        self.assertTrue(report["validated"])
        self.assertEqual(report["totals"]["failed"], 0)
        self.assertGreater(report["totals"]["verified"], 0)

        blueprint = read_json(os.path.join(out, "arc-elementalist.json"))
        step = blueprint["steps"]["5"]
        self.assertEqual(step["skills"]["main"]["name"], "Arc")
        self.assertIn("Arc", step["skills"]["main"]["gems"])
        self.assertTrue(step["gem_sources"]["Arc"].startswith("quest:"))
        self.assertGreaterEqual(step["skills"]["main"]["links"], 1)
        self.assertEqual(step["labs_completed"], 4)

    def test_strict_exits_zero_when_nothing_fails(self):
        out = os.path.join(self.root, "bridge")
        result = run("bridge.py", "--builds", self.builds, "--out-dir", out,
                     "--validate", "--strict")
        self.assertEqual(result.returncode, 0, result.stdout)

    def test_maps_canonical_ratings_and_evidence(self):
        out = os.path.join(self.root, "bridge")
        result = run("bridge.py", "--builds", self.builds, "--out-dir", out)
        self.assertEqual(result.returncode, 0, result.stdout)
        build = read_json(os.path.join(self.builds, "arc-elementalist.json"))
        blueprint = read_json(os.path.join(out, "arc-elementalist.json"))
        ratings = blueprint["ratings"]
        for axis in ("tankiness", "singleTarget", "clear", "cost"):
            self.assertEqual(ratings[axis]["value"], build["ratings"][axis], axis)
            self.assertEqual(ratings[axis]["status"],
                             build["ratingEvidence"][axis]["status"], axis)
            self.assertEqual(ratings[axis]["signOff"],
                             build["ratingEvidence"][axis]["signOff"], axis)
        # Campaign leveling is nullable and is not silently turned into a score.
        self.assertIn("value", ratings["leveling"])
        self.assertEqual(ratings["leveling"]["value"],
                         build["ratings"].get("leveling"))
        self.assertNotIn("medal", blueprint["ratings"])
        report = read_json(os.path.join(out, "bridge-report.json"))
        self.assertEqual(report["ratings"]["builds_with_ratings"],
                         compiled_build_count(self.builds))
        self.assertEqual(report["ratings"]["axes"],
                         compiled_build_count(self.builds) * 5)

    def test_absent_rating_fields_stay_absent(self):
        builds = os.path.join(self.root, "synthetic-builds")
        write_json(os.path.join(builds, "synthetic-a.json"), {
            "id": "synthetic-a",
            "name": "Synthetic A",
            "status": "verified",
            "ratings": {"tankiness": 9, "singleTarget": 8, "clear": 7,
                        "cost": 6, "leveling": None},
            "ratingEvidence": {
                "tankiness": {
                    "axis": "tankiness", "value": 9, "status": "REVIEWED",
                    "confidence": "high", "rationale": "A stated rationale.",
                    "evidence": ["scoped observation"], "limitations": ["one scope"],
                    "facts": [], "comparator": {"stage": "maps",
                                                 "comparison": "lower than X"},
                    "gap": None, "legacy": False, "provisional": False,
                    "signed": None, "signOff": "missing",
                    "claimHash": "0000000000000000", "factsHash": None,
                },
            },
        })
        write_json(os.path.join(builds, "synthetic-b.json"), {
            "id": "synthetic-b",
            "name": "Synthetic B",
            "status": "verified",
        })
        out = os.path.join(self.root, "bridge")
        result = run("bridge.py", "--builds", builds, "--out-dir", out)
        self.assertEqual(result.returncode, 0, result.stdout)

        mapped = read_json(os.path.join(out, "synthetic-a.json"))["ratings"]
        self.assertEqual(mapped["tankiness"]["status"], "REVIEWED")
        self.assertEqual(mapped["tankiness"]["comparator"]["stage"], "maps")
        # Axes without a record carry the canonical number only: no invented
        # status, confidence, rationale or sign-off.
        self.assertEqual(mapped["singleTarget"], {"value": 8})
        self.assertEqual(mapped["leveling"], {"value": None})
        # A build with no rating data gets no ratings key at all.
        self.assertNotIn("ratings", read_json(os.path.join(out, "synthetic-b.json")))

        report = read_json(os.path.join(out, "bridge-report.json"))
        self.assertEqual(report["ratings"]["builds_with_ratings"], 1)
        self.assertEqual(report["ratings"]["unsupported_high"],
                         [{"build": "synthetic-a", "axis": "tankiness",
                           "value": 9}])

    def test_ratings_do_not_change_validation_results(self):
        builds = os.path.join(self.root, "builds")
        os.makedirs(builds)
        source = os.path.join(self.builds, "arc-elementalist.json")
        build = read_json(source)
        build_path = os.path.join(builds, "arc-elementalist.json")
        write_json(build_path, build)

        out = os.path.join(self.root, "bridge")
        baseline = run("bridge.py", "--builds", builds, "--out-dir", out,
                       "--validate")
        self.assertEqual(baseline.returncode, 0, baseline.stdout)
        before = read_json(os.path.join(out, "bridge-report.json"))["totals"]

        moved = read_json(source)
        moved["ratings"] = {"tankiness": 1, "singleTarget": 1, "clear": 1,
                            "cost": 1, "leveling": 10}
        moved.pop("ratingEvidence", None)
        write_json(build_path, moved)
        changed = run("bridge.py", "--builds", builds, "--out-dir", out,
                      "--validate")
        self.assertEqual(changed.returncode, 0, changed.stdout)
        after = read_json(os.path.join(out, "bridge-report.json"))["totals"]
        self.assertEqual(before, after)

    def test_missing_builds_exits_1(self):
        result = run("bridge.py", "--builds", os.path.join(self.root, "nope"),
                     "--out-dir", os.path.join(self.root, "bridge"))
        self.assertEqual(result.returncode, 1)
        self.assertIn("missing input", result.stderr)


class ReportContractTest(FixtureRun):
    """Every script writes the same report envelope and uses the same exit codes."""

    fixture = "consistent"
    step = "3"

    def test_every_report_has_the_shared_envelope(self):
        cases = [
            ("tree-search.py", "tree-search.json"),
            ("xml-patch.py", "xml-patch.json"),
            ("consistency-checker.py", "consistency-check.json"),
            ("validate.py", "validation.json"),
        ]
        for script, report_name in cases:
            result = run(script, *self.args())
            self.assertEqual(result.returncode, 0,
                             f"{script}: {result.stdout}{result.stderr}")
            report = self.report(report_name)
            for field in ("script", "step", "ok", "provenance"):
                self.assertIn(field, report, f"{script} report is missing {field}")
            self.assertEqual(report["script"], script)
            self.assertEqual(report["step"], self.step)
            self.assertTrue(report["ok"], script)

    def test_performance_only_clis_fail_without_writing_decisions(self):
        cases = {
            "gates.py": (["--step", "5", "--run-dir", "runs/5"], "performance gates"),
            "grade.py": (["--step", "5", "--run-dir", "runs/5"], "checkpoint grade"),
            "calibrate.py": (["--builds", "builds", "--out", "calibration.json"],
                             "performance floors"),
            "optimize.py": (["--step", "5", "--run-dir", "runs/5"],
                            "gate-regression"),
        }
        for script, (args, message) in cases.items():
            with self.subTest(script=script):
                workdir = tempfile.mkdtemp()
                self.addCleanup(shutil.rmtree, workdir, True)
                result = run(script, *args, cwd=workdir)
                self.assertEqual(result.returncode, 2)
                self.assertIn("deprecated under Build Generation v3", result.stderr)
                self.assertIn(message, result.stderr)
                self.assertEqual(os.listdir(workdir), [])


if __name__ == "__main__":
    unittest.main()
