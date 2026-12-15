#!/usr/bin/env python3
"""Offline, local-only PoB evidence. Python 3 standard library."""
import argparse
import base64
from collections import Counter, defaultdict
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import sys
import subprocess
import xml.etree.ElementTree as ET
import zlib

ROOT = Path(__file__).resolve().parents[2]
META = ("source", "league", "patch", "mode", "snapshot", "variant", "character")
MAX_XML = 16 * 1024 * 1024


def decode(code, game):
    if len(code) > MAX_XML or not re.fullmatch(r"[A-Za-z0-9_+/=-]+", code):
        raise ValueError("expected one raw PoB share code, not a URL")
    packed = base64.b64decode(code + "=" * (-len(code) % 4), altchars=b"-_", validate=True)
    stream = zlib.decompressobj()
    xml = stream.decompress(packed, MAX_XML + 1)
    if len(xml) > MAX_XML or not stream.eof or stream.unused_data or re.search(br"<!\s*(DOCTYPE|ENTITY)", xml, re.I):
        raise ValueError("invalid or oversized PoB XML")
    root = ET.fromstring(xml)
    if root.tag != {"poe1": "PathOfBuilding", "poe2": "PathOfBuilding2"}[game]:
        raise ValueError("wrong game or not a PoB export")
    build = root.find("Build")
    if build is None:
        raise ValueError("missing Build")
    level = int(build.get("level", "0"))
    if not 1 <= level <= 100:
        raise ValueError("missing or invalid character level")
    tree = root.find("Tree")
    specs = tree.findall("Spec") if tree is not None else []
    index = int(tree.get("activeSpec", "1")) if tree is not None else 0
    if not 1 <= index <= len(specs):
        raise ValueError("missing active tree")
    spec = specs[index - 1]
    raw_nodes = spec.get("nodes")
    if raw_nodes is None:
        raise ValueError("active tree has no explicit node IDs")
    nodes = sorted(set(int(n) for n in raw_nodes.split(",") if n.strip()))
    if any(n <= 0 for n in nodes):
        raise ValueError("invalid node ID")
    def active(parent, tag, attr):
        section = root.find(parent)
        if section is None:
            return None
        sets = section.findall(tag)
        if not sets:
            return section
        return next((s for s in sets if s.get("id") == section.get(attr, "1")), None)
    skillset = active("Skills", "SkillSet", "activeSkillSet")
    groups = []
    if skillset is not None:
        for skill in skillset.findall("Skill"):
            gems = [dict(g.attrib) for g in skill.findall("Gem") if g.get("enabled", "true") != "false"]
            groups.append({"slot": skill.get("slot"), "enabled": skill.get("enabled", "true") != "false",
                           "gems": [{"name": g.get("nameSpec") or g.get("skillId") or g.get("gemId"),
                                     "level": g.get("level"), "quality": g.get("quality"),
                                     "role": "support" if "support" in (g.get("gemId", "") + g.get("skillId", "")).lower() else "unknown"} for g in gems]})
    itemset = active("Items", "ItemSet", "activeItemSet")
    items = {i.get("id"): i.text or "" for i in root.findall("./Items/Item")}
    gear = {}
    if itemset is not None:
        for slot in itemset.findall("Slot"):
            item = items.get(slot.get("itemId"))
            if item and slot.get("name"):
                gear[slot.get("name")] = item.strip()
    return {"game": game, "level": level, "class": build.get("className"),
            "ascendancy": build.get("ascendClassName"), "ascendancyId": spec.get("ascendClassId"),
            "treeVersion": spec.get("treeVersion"), "nodes": nodes,
            "masteryEffects": spec.get("masteryEffects"), "treeAttributes": dict(spec.attrib),
            "skills": groups if skillset is not None else None,
            "gear": gear or None,
            "alternateTrees": len(specs) - 1}


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    temp.replace(path)


def profiles(folder):
    return [json.loads(p.read_text()) for p in sorted((folder / "profiles").glob("*.json"))]


def import_lines(lines, folder, args):
    meta = {key: getattr(args, key) or "unknown" for key in META}
    known = {p["id"] for p in profiles(folder)}
    for line in lines:
        line = line.strip()
        if not line:
            continue
        if line == ":done":
            break
        if line == ":status":
            print(f"{len(known)} unique local references", flush=True)
            continue
        if line.startswith(":set "):
            key, sep, value = line[5:].partition("=")
            if sep and key in META and value.strip():
                meta[key] = value.strip()
                print(f"Metadata default: {key} updated", flush=True)
            else:
                print("Use :set field=value", flush=True)
            continue
        try:
            profile = decode(line, args.game)
            # Canonicalize base64 spelling/padding to detect equivalent share codes.
            digest = hashlib.sha256(base64.b64decode(line + "=" * (-len(line) % 4), altchars=b"-_")).hexdigest()
            if digest in known:
                print("Duplicate skipped", flush=True)
                continue
            profile.update(id=digest, metadata=dict(meta), code=line,
                           importedAt=datetime.now(timezone.utc).isoformat())
            write_json(folder / "profiles" / (digest + ".json"), profile)
            known.add(digest)
            print(f"Saved level {profile['level']} ({len(known)} total)", flush=True)
        except (ValueError, zlib.error, ET.ParseError) as exc:
            print(f"Invalid input skipped: {type(exc).__name__}", flush=True)


def frequency(sets):
    counts = Counter(v for values in sets for v in set(values))
    return [{"value": v, "count": n, "sampleCount": len(sets),
             "frequency": round(n / len(sets), 4)} for v, n in sorted(counts.items(), key=lambda x: (-x[1], x[0]))]


def gem_names(p):
    return {g["name"] for s in p["skills"] or [] if s["enabled"] for g in s["gems"] if g["name"]}


def gear_names(p):
    # Item text can contain third-party details; only local reports retain it.
    return {f"{slot}: " + " / ".join(text.splitlines()[:3]) for slot, text in (p["gear"] or {}).items()}


def cohort_key(p):
    m = p["metadata"]
    return tuple(m[k] for k in ("league", "patch", "mode", "variant")) + (p["treeVersion"], p["class"], p["ascendancy"])


def analyze(folder, game, build):
    records = profiles(folder)
    cohorts = defaultdict(list)
    for p in records:
        if p["game"] != game:
            raise ValueError("mixed game in local store")
        cohorts[cohort_key(p)].append(p)
    result = {"game": game, "build": build, "sampleCount": len(records), "status": "observed imports, not gameplay validated",
              "warnings": ["Unknown metadata is not proof of compatibility.", "Snapshot time is not character level.",
                           "Only active presets are observed; inactive presets are not historical snapshots.",
                           "Frequencies are descriptive of supplied samples, not a population heatmap.",
                           "Single endgame samples only establish an endgame target; earlier progression is inferred."], "cohorts": []}
    for key, samples in sorted(cohorts.items(), key=lambda x: str(x[0])):
        levels = defaultdict(list)
        for p in samples:
            levels[p["level"]].append(p)
        entry = {"identity": dict(zip(("league", "patch", "mode", "variant", "treeVersion", "class", "ascendancy"), key)),
                 "sampleCount": len(samples), "levels": [], "coverageGaps": [], "sameCharacterProgression": []}
        for level, group in sorted(levels.items()):
            # Medoid: actual tree with smallest total symmetric difference.
            representative = min(group, key=lambda p: (sum(len(set(p["nodes"]) ^ set(q["nodes"])) for q in group), p["id"]))
            entry["levels"].append({"level": level, "sampleCount": len(group),
                "passives": frequency([p["nodes"] for p in group]),
                "representative": {k: representative[k] for k in ("id", "nodes", "masteryEffects", "treeAttributes", "ascendancy", "ascendancyId", "skills", "gear")},
                "ascendancies": frequency([{str(p["ascendancyId"])} for p in group if p["ascendancyId"] is not None]),
                "gems": frequency([gem_names(p) for p in group if p["skills"] is not None]),
                "supports": frequency([{g["name"] for s in p["skills"] if s["enabled"] for g in s["gems"] if g["name"] and g["role"] == "support"} for p in group if p["skills"] is not None]),
                "gemGroups": frequency([{" + ".join(g["name"] for g in s["gems"] if g["name"]) for s in p["skills"] if s["enabled"] and s["gems"]} for p in group if p["skills"] is not None]),
                "gear": frequency([gear_names(p) for p in group if p["gear"] is not None]),
                "missingSkills": sum(p["skills"] is None for p in group),
                "missingGear": sum(p["gear"] is None for p in group),
                "provenance": [{"id": p["id"], "metadata": p["metadata"], "alternateTrees": p["alternateTrees"]} for p in group]})
        for lo, hi in [(1, 20), (21, 45), (46, 65), (66, 85), (86, 99), (100, 100)]:
            if not any(lo <= level <= hi for level in levels):
                entry["coverageGaps"].append(f"No observation at levels {lo}-{hi}")
        identities = defaultdict(list)
        for p in samples:
            if p["metadata"]["character"] != "unknown" and p["metadata"]["snapshot"] != "unknown":
                identities[p["metadata"]["character"]].append(p)
        for character, observations in identities.items():
            if len({p["metadata"]["snapshot"] for p in observations}) > 1:
                entry["sameCharacterProgression"].append({"character": character, "observations": sorted(
                    [{"level": p["level"], "snapshot": p["metadata"]["snapshot"], "id": p["id"]} for p in observations], key=lambda p: p["level"]),
                    "warning": "Level order is not verified chronological order; inspect snapshot metadata."})
        result["cohorts"].append(entry)
    write_json(folder / "analysis.json", result)
    markdown = ["# Local reference evidence", "", f"{game} / {build}: {len(records)} unique imports.", "", *result["warnings"]]
    for c in result["cohorts"]:
        markdown.extend(["", "## " + str(c["identity"]), *c["coverageGaps"]])
        for l in c["levels"]:
            markdown.extend(["", f"### Level {l['level']} — {l['sampleCount']} samples",
                             "Representative nodes: " + ", ".join(map(str, l["representative"]["nodes"])),
                             "Representative ascendancy: " + str(l["representative"]["ascendancy"]),
                             f"Missing skills: {l['missingSkills']}; missing gear: {l['missingGear']}"])
            for field in ("passives", "ascendancies", "gems", "supports", "gemGroups", "gear"):
                markdown.append(f"- {field}: " + "; ".join(f"{r['value']} ({r['count']}/{r['sampleCount']})" for r in l[field]))
    (folder / "analysis.md").write_text("\n".join(markdown) + "\n")
    return result


def guide_path(game, build):
    path = ROOT / ("src/builds-poe2" if game == "poe2" else "src/generated/poe1/builds") / (build + ".json")
    return path if path.is_file() else None


def compare(folder, game, build, analysis):
    path = guide_path(game, build)
    if not path:
        print("No compiled guide found; comparison skipped.")
        return
    guide = json.loads(path.read_text())
    phases = guide["steps"]
    steps = [s for phase in (phases.values() if isinstance(phases, dict) else phases) for s in phase.get("sub", [])]
    rows = []
    for step in steps:
        nodes = guide.get("tree", {}).get("checkpoints", {}).get(step["id"])
        gems = {g for group in step.get("gems", []) for g in group.get("gems", []) if isinstance(g, str)}
        match = []
        for c in analysis["cohorts"]:
            for level in c["levels"]:
                if level["level"] != step["level"]:
                    continue
                target = set(level["representative"]["nodes"])
                match.append({"cohort": c["identity"], "sampleCount": level["sampleCount"],
                              "compatibility": "unverified; check patch, league, variant and class before interpretation",
                              "guideOnlyNodes": sorted(set(nodes) - target) if nodes is not None else None,
                              "referenceOnlyNodes": sorted(target - set(nodes)) if nodes is not None else None,
                              "commonNodes": sorted(target & set(nodes)) if nodes is not None else None,
                              "guideOnlyGems": sorted(gems - {g["value"] for g in level["gems"]}) if level["missingSkills"] < level["sampleCount"] else None,
                              "referenceOnlyGems": sorted({g["value"] for g in level["gems"]} - gems) if level["missingSkills"] < level["sampleCount"] else None,
                              "referenceAscendancies": level["ascendancies"], "referenceGear": level["gear"],
                              "guideGear": guide.get("gear", {}).get(step["id"], step.get("lookFor"))})
        rows.append({"step": step["id"], "level": step["level"], "matches": match,
                     "coverage": "exact-level observations; not validated" if match else "no exact-level reference"})
    result = {"game": game, "build": build, "guide": str(path.relative_to(ROOT)), "checkpoints": rows,
              "warning": "Raw node differences may include class starts, ascendancy and weapon-set nodes. Not a legality or quality verdict."}
    write_json(folder / "comparison.json", result)
    lines = ["# Local checkpoint comparison", "", result["warning"]]
    for row in rows:
        lines.extend(["", f"## {row['step']} (level {row['level']})", row["coverage"]])
        for m in row["matches"]:
            lines.append("- " + json.dumps(m, ensure_ascii=False))
    (folder / "comparison.md").write_text("\n".join(lines) + "\n")


def confirm_context(args, interactive):
    """Use the repository's pinned league/patch, not stale economy snapshots."""
    path = ROOT / "src/presets" / args.game / "league.yaml"
    # Reuse the repository's YAML parser, including quoted scalar values.
    defaults = json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e",
         "import {readFileSync} from 'node:fs'; import {parse} from 'yaml'; "
         "console.log(JSON.stringify(parse(readFileSync(process.argv[1], 'utf8'))));",
         str(path)], cwd=ROOT, text=True))
    for key in ("patch", "league"):
        supplied = getattr(args, key)
        value = supplied or str(defaults[key])
        if interactive:
            while True:
                answer = input(f"Current {key}: {value}. Correct? [Y/n] ").strip().lower()
                if answer in ("", "y", "yes"):
                    break
                if answer in ("n", "no"):
                    replacement = input(f"Enter {key} for this import (or unknown): ").strip()
                    if replacement:
                        value = replacement
                        break
                print("Please confirm, or enter a replacement.")
        elif not supplied:
            print(f"Non-interactive import: using repository {key}={value}; override with --{key}.", flush=True)
        setattr(args, key, value)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["import", "analyze", "compare"])
    parser.add_argument("game", choices=["poe1", "poe2"])
    parser.add_argument("--build", required=True)
    parser.add_argument("--file", type=Path)
    for key in META:
        parser.add_argument("--" + key)
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", args.build):
        parser.error("build must be a lowercase guide ID")
    folder = ROOT / ".cache/evidence" / args.game / args.build
    folder.mkdir(parents=True, exist_ok=True)
    if args.action == "import":
        try:
            confirm_context(args, sys.stdin.isatty())
        except (EOFError, KeyboardInterrupt):
            print("Import cancelled before confirmation.")
            return
        print("Paste one PoB code per line. :status, :set field=value, :done or EOF.", flush=True)
        if args.file:
            with args.file.open() as stream:
                import_lines(stream, folder, args)
        else:
            import_lines(sys.stdin, folder, args)
    report = analyze(folder, args.game, args.build)
    if args.action in ("import", "compare"):
        compare(folder, args.game, args.build, report)
    print(f"Reports: {folder}")


if __name__ == "__main__":
    main()
