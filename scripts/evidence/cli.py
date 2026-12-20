#!/usr/bin/env python3
"""Offline, local-only PoB evidence. Python 3 standard library."""
import argparse
import base64
from collections import Counter, defaultdict
from datetime import datetime, timezone
from functools import lru_cache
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
DEFAULT_LEVEL_WINDOW = 5
WEAPON_SLOTS = ("Weapon 1", "Weapon 2", "Weapon 1 Swap", "Weapon 2 Swap")


@lru_cache(maxsize=None)
def registry(game):
    path = ROOT / ("src/generated/poe2/gems.json" if game == "poe2" else "src/core/builds/pob1-metadata.json")
    return json.loads(path.read_text()).get("gems", {}) if path.is_file() else {}


def gem_fact(game, gem):
    name = gem.get("nameSpec") or gem.get("name") or gem.get("skillId") or gem.get("gemId")
    candidates = registry(game).get(name, [])
    exact = [r for r in candidates if gem.get("gemId") and gem["gemId"] in (r.get("id"), r.get("gameId"), r.get("gemId"))]
    if exact:
        candidates = exact
    kinds = {r.get("kind") or ("support" if r.get("support") else "skill") for r in candidates}
    role = next(iter(kinds)) if len(kinds) == 1 else "unknown"
    if role == "unknown" and "supportgem" in gem.get("gemId", "").lower():
        role = "support"
    tags = sorted(set.intersection(*(set(r.get("tags", [])) for r in candidates))) if candidates else []
    types = {r.get("gemType") for r in candidates if r.get("gemType")}
    return {"name": name, "role": role, "tags": tags, "gemType": next(iter(types)) if len(types) == 1 else None}


def gem_detail(game, gem):
    return {**gem_fact(game, gem), "level": gem.get("level"), "quality": gem.get("quality"),
            "attributes": dict(gem)}


def weapon_sets(skill):
    if not any(k in skill for k in ("set1", "set2")):
        return None
    return [i for i in (1, 2) if skill.get(f"set{i}") == "true"] if all(skill.get(f"set{i}") in ("true", "false") for i in (1, 2)) else None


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
            groups.append({"slot": skill.get("slot"), "label": skill.get("label"),
                           "enabled": skill.get("enabled", "true") != "false",
                           "weaponSets": weapon_sets(skill.attrib), "attributes": dict(skill.attrib),
                           "gems": [gem_detail(game, g) for g in gems]})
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
            "gear": gear or None, "itemSetAttributes": dict(itemset.attrib) if itemset is not None else None,
            "buildStats": {s.get("stat"): s.get("value") for s in build.findall("PlayerStat") if s.get("stat")},
            "alternateTrees": len(specs) - 1}


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    temp.replace(path)


def profiles(folder):
    records = []
    for path in sorted((folder / "profiles").glob("*.json")):
        record = json.loads(path.read_text())
        # Enrich legacy records in memory. Never overwrite the original code or provenance.
        if record.get("code"):
            try:
                record.update(decode(record["code"], record["game"]))
            except (ValueError, zlib.error, ET.ParseError):
                record["decodeWarning"] = "Could not enrich stored code; original decoded fields retained."
        records.append(record)
    return records


def import_lines(lines, folder, args):
    meta = {key: getattr(args, key) or "unknown" for key in META}
    known = {p.stem for p in (folder / "profiles").glob("*.json")}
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


def active_groups(p):
    return [s for s in p.get("skills") or [] if s.get("enabled")]


def group_details(p):
    return [{"slot": s.get("slot"), "label": s.get("label"), "weaponSets": s.get("weaponSets"),
             "skills": [g["name"] for g in s["gems"] if g.get("name") and g.get("role") == "skill"],
             "supports": [g["name"] for g in s["gems"] if g.get("name") and g.get("role") == "support"],
             "unknown": [g["name"] for g in s["gems"] if g.get("name") and g.get("role") == "unknown"],
             "minions": [g["name"] for g in s["gems"] if g.get("name") and "minion" in g.get("tags", []) and g.get("role") == "skill"],
             "persistentSkillCandidates": [g["name"] for g in s["gems"] if g.get("name") and g.get("role") == "skill"
                                          and ("persistent" in g.get("tags", []) or g.get("gemType") == "Spirit")]}
            for s in active_groups(p)]


@lru_cache(maxsize=None)
def pinned_tree(game):
    path = ROOT / ("src/generated/poe2/pob2-metadata.json" if game == "poe2" else "src/core/builds/pob1-metadata.json")
    data = json.loads(path.read_text()) if path.is_file() else {}
    return data.get("tree", data)


def ascendancy_nodes(p):
    nodes = pinned_tree(p["game"]).get("nodes", {})
    name = p.get("ascendancy")
    # Restrict to exact class name and metadata-classified nodes; missing
    # registry coverage is not an empty allocation.
    if not name or not nodes or not any(n.get("ascendancyName") for n in nodes.values()):
        return None
    covered = [n for n in p["nodes"] if str(n) in nodes]
    if len(covered) != len(p["nodes"]):
        return None
    return [n for n in covered if normalized(nodes[str(n)].get("ascendancyName")) == normalized(name)]


@lru_cache(maxsize=None)
def weapon_bases(game):
    if game == "poe2":
        return {name: record.get("type") for name, record in pinned_tree(game).get("bases", {}).items()}
    path = ROOT / "src/core/data/base-types.json"
    return {r["name"]: r.get("itemClass") for r in json.loads(path.read_text()).get("items", [])} if path.is_file() else {}


def weapon_layout(p):
    gear = p.get("gear")
    if gear is None:
        return None
    # Raw headers retain the actual item name/base where present; no invented
    # offhand or inferred weapon class from modifier text.
    return {str(i): {slot: gear[slot].splitlines()[:3] if slot in gear else None
                     for slot in WEAPON_SLOTS[(i-1)*2:i*2]} for i in (1, 2)}


def weapon_configuration(p):
    layout = weapon_layout(p)
    if layout is None:
        return None
    bases = weapon_bases(p["game"])
    result = {}
    for number, slots in layout.items():
        result[number] = {}
        for slot, header in slots.items():
            candidates = [(line.strip(), bases[line.strip()]) for line in header or [] if line.strip() in bases]
            result[number][slot] = {"base": candidates[-1][0], "type": candidates[-1][1]} if candidates else None
    return result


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
                "ascendancyNodes": frequency([n for p in group if (n := ascendancy_nodes(p)) is not None]),
                "missingAscendancyNodeClassification": sum(ascendancy_nodes(p) is None for p in group),
                "activeSkills": frequency([{g for s in group_details(p) for g in s["skills"]} for p in group if p["skills"] is not None]),
                "minionSkills": frequency([{g for s in group_details(p) for g in s["minions"]} for p in group if p["skills"] is not None]),
                "persistentSkillCandidates": frequency([{g for s in group_details(p) for g in s["persistentSkillCandidates"]} for p in group if p["skills"] is not None]),
                "observations": [{"id": p["id"], "groups": group_details(p) if p["skills"] is not None else None,
                                  "weaponSets": weapon_layout(p), "weaponConfiguration": weapon_configuration(p), "itemSetAttributes": p.get("itemSetAttributes"),
                                  "reservationStats": {k: v for k, v in p.get("buildStats", {}).items()
                                                       if "spirit" in k.lower() or "reserv" in k.lower()},
                                  "decodeWarning": p.get("decodeWarning")} for p in group],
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
            for field in ("passives", "ascendancies", "ascendancyNodes", "gems", "activeSkills", "supports", "minionSkills", "persistentSkillCandidates", "gemGroups", "gear"):
                markdown.append(f"- {field}: " + "; ".join(f"{r['value']} ({r['count']}/{r['sampleCount']})" for r in l[field]))
    (folder / "analysis.md").write_text("\n".join(markdown) + "\n")
    return result


def guide_path(game, build):
    path = ROOT / ("src/builds-poe2" if game == "poe2" else "src/builds-poe1") / (build + ".json")
    return path if path.is_file() else None


def normalized(value):
    return re.sub(r"[^a-z0-9]", "", str(value).lower()) if value else ""


def guide_groups(step):
    return [{"slot": group.get("slot"), "weaponSets": group.get("weaponSets"),
             "gems": [g if isinstance(g, str) else g.get("name") for g in group.get("gems", [])
                      if isinstance(g, str) or isinstance(g, dict) and g.get("name")]}
            for group in step.get("gems", [])]


def compatibility(identity, guide, step, level, context):
    mismatches, unknown = [], []
    for field, expected in (("class", guide.get("className") or guide.get("class")),
                            ("league", guide.get("season") or context.get("league")),
                            ("patch", guide.get("patch") or context.get("patch"))):
        actual = identity.get(field)
        if not expected or not actual or actual == "unknown":
            unknown.append(field)
        elif normalized(actual) != normalized(expected):
            mismatches.append(field)
    asc = identity.get("ascendancy")
    expected = guide.get("ascendancy") or guide.get("ascendancyId")
    # Unascended campaign characters are not proof of another archetype.
    if not asc or normalized(asc) in ("none", "unknown", normalized(identity.get("class"))):
        unknown.append("ascendancy")
    elif expected and normalized(asc) != normalized(expected):
        mismatches.append("ascendancy")
    for field in ("mode", "variant", "treeVersion"):
        if not identity.get(field) or identity[field] == "unknown":
            unknown.append(field)
    main = step.get("main")
    seen = {g["value"] for g in level["gems"]}
    signature = ("unknown" if not main or level["missingSkills"] == level["sampleCount"]
                 else "present in cohort" if main in seen else "not observed")
    if signature != "present in cohort":
        unknown.append("checkpoint main skill")
    return {"status": "incompatible" if mismatches else "unverified" if unknown else "context matches; variant requires review",
            "mismatches": mismatches, "unknown": unknown, "signature": signature}


def guide_gear(guide, step):
    return guide.get("gear", {}).get(step["id"], guide.get("measurements", {}).get(step["id"], {}).get("gear", step.get("lookFor")))


def compare_weapons(game, gear, observations):
    bases = weapon_bases(game)
    expected = {}
    for item in gear or []:
        if not isinstance(item, dict):
            continue
        slot = "Weapon 2" if item.get("slot") == "Shield" else item.get("slot")
        if slot in WEAPON_SLOTS:
            base = item.get("base") or item.get("baseType")
            expected[slot] = {"base": base, "type": bases.get(base)}
    return {"authored": expected, "samples": [
        {"id": o["id"], "slots": {slot: {
            "observed": actual,
            "typeMatch": None if not expected[slot]["type"] or not actual or not actual["type"]
            else expected[slot]["type"] == actual["type"]}
            for slot in expected
            for actual in [(o["weaponConfiguration"] or {}).get("2" if slot.endswith(" Swap") else "1", {}).get(slot)]}}
        for o in observations]}


def compare_links(authored_groups, observations):
    results = []
    for group in authored_groups:
        if not group["gems"]:
            continue
        main = group["gems"][0]
        links = set(group["gems"][1:])
        samples = []
        for observation in observations:
            groups = observation["groups"]
            if groups is None:
                continue
            candidates = [g for g in groups if main in g["skills"] or main in g["unknown"]]
            samples.append({"id": observation["id"], "matches": [
                {"observedLinks": sorted(set(g["supports"] + g["skills"] + g["unknown"]) - {main}),
                 "missingAuthoredLinks": sorted(links - set(g["supports"] + g["skills"] + g["unknown"])),
                 "weaponSets": g["weaponSets"],
                 "weaponSetMatch": None if group["weaponSets"] is None or g["weaponSets"] is None
                 else set(group["weaponSets"]) == set(g["weaponSets"])}
                for g in candidates]})
        results.append({"main": main, "authoredLinks": sorted(links), "weaponSets": group["weaponSets"],
                        "sampleCount": len(samples), "matchingSamples": sum(bool(s["matches"]) for s in samples),
                        "samples": samples})
    return results


def comparison_levels(levels, target, window):
    exact = [l for l in levels if l["level"] == target]
    if exact:
        return exact
    nearby = [l for l in levels if abs(l["level"] - target) <= window]
    # Keep both equidistant neighbors, never substitute distant endgame samples.
    return [l for l in nearby if abs(l["level"] - target) == min(abs(x["level"] - target) for x in nearby)]


def compare(folder, game, build, analysis, window=DEFAULT_LEVEL_WINDOW):
    path = guide_path(game, build)
    if not path:
        print("No compiled guide found; comparison skipped.")
        return
    guide = json.loads(path.read_text())
    context = context_defaults(game)
    phases = guide["steps"]
    steps = [s for phase in (phases.values() if isinstance(phases, dict) else phases) for s in phase.get("sub", [])]
    rows = []
    for step in steps:
        nodes = guide.get("tree", {}).get("checkpoints", {}).get(step["id"])
        authored_groups = guide_groups(step)
        authored_gear = guide_gear(guide, step)
        gems = {g for group in authored_groups for g in group["gems"]}
        match = []
        for c in analysis["cohorts"]:
            for level in comparison_levels(c["levels"], step["level"], window):
                target = set(level["representative"]["nodes"])
                delta = level["level"] - step["level"]
                comp = compatibility(c["identity"], guide, step, level, context)
                match.append({"cohort": c["identity"], "sampleCount": level["sampleCount"],
                              "compatibility": comp["status"], "compatibilityDetails": comp,
                              "referenceLevel": level["level"], "levelDelta": delta,
                              "comparisonKind": "nearby" if delta else "exact",
                              "evidenceStrength": "incompatible" if comp["mismatches"] else "nearby-context-only" if delta else "exact-observation-unverified",
                              "guideOnlyNodes": sorted(set(nodes) - target) if nodes is not None else None,
                              "referenceOnlyNodes": sorted(target - set(nodes)) if nodes is not None else None,
                              "commonNodes": sorted(target & set(nodes)) if nodes is not None else None,
                              "guideOnlyGems": sorted(gems - {g["value"] for g in level["gems"]}) if level["missingSkills"] < level["sampleCount"] else None,
                              "referenceOnlyGems": sorted({g["value"] for g in level["gems"]} - gems) if level["missingSkills"] < level["sampleCount"] else None,
                              "missingSkills": level["missingSkills"], "missingGear": level["missingGear"],
                              "guideGroups": authored_groups, "referenceGroups": level["gemGroups"],
                              "observations": level["observations"], "linkedSkillComparison": compare_links(authored_groups, level["observations"]),
                              "representativeId": level["representative"]["id"],
                              "passiveFrequencies": level["passives"], "gemFrequencies": level["gems"],
                              "ascendancyNodeFrequencies": level["ascendancyNodes"],
                              "missingAscendancyNodeClassification": level["missingAscendancyNodeClassification"],
                              "referenceAscendancies": level["ascendancies"], "referenceGear": level["gear"],
                              "guideGear": authored_gear, "weaponComparison": compare_weapons(game, authored_gear, level["observations"])})
        match.sort(key=lambda m: (m["compatibility"] == "incompatible", abs(m["levelDelta"]), str(m["cohort"]), m["referenceLevel"]))
        rows.append({"step": step["id"], "level": step["level"], "matches": match,
                     "coverage": "exact-level observations; not validated" if any(not m["levelDelta"] for m in match)
                     else "nearby-level observations; not equivalent checkpoints" if match else "no reference within level window"})
    result = {"game": game, "build": build, "guide": str(path.relative_to(ROOT)), "checkpoints": rows, "levelWindow": window,
              "warning": "Raw node differences may include class starts, ascendancy and weapon-set nodes. Nearby levels, incompatible cohorts and unknown metadata are not evidence of checkpoint correctness. Gem tags are classifications, not calculated reservation costs. Blank gear slots are unknown. Not a legality or quality verdict."}
    write_json(folder / "comparison.json", result)
    lines = ["# Local checkpoint comparison", "", result["warning"]]
    for row in rows:
        lines.extend(["", f"## {row['step']} (level {row['level']})", row["coverage"]])
        for m in row["matches"]:
            lines.extend(["", f"### Reference level {m['referenceLevel']} ({m['levelDelta']:+d}), {m['sampleCount']} samples",
                          f"- Context: {m['compatibility']}; {m['cohort']}",
                          f"- Signature: {m['compatibilityDetails']['signature']}",
                          f"- Mismatches: {', '.join(m['compatibilityDetails']['mismatches']) or 'none detected'}; unknown: {', '.join(m['compatibilityDetails']['unknown']) or 'none recorded'}",
                          f"- Missing skills / gear: {m['missingSkills']} / {m['missingGear']}",
                          f"- Guide-only nodes: {m['guideOnlyNodes']}; reference-only nodes: {m['referenceOnlyNodes']}",
                          f"- Guide-only gems: {m['guideOnlyGems']}; reference-only gems: {m['referenceOnlyGems']}",
                          "- Guide groups: " + json.dumps(m["guideGroups"], ensure_ascii=False),
                          "- Reference groups: " + "; ".join(f"{r['value']} ({r['count']}/{r['sampleCount']})" for r in m["referenceGroups"]),
                          "- Main skill match by group: " + "; ".join(f"{r['main']} ({r['matchingSamples']}/{r['sampleCount']})" for r in m["linkedSkillComparison"]),
                          "- Guide gear: " + json.dumps(m["guideGear"], ensure_ascii=False),
                          "- Reference gear: " + "; ".join(f"{r['value']} ({r['count']}/{r['sampleCount']})" for r in m["referenceGear"]),
                          "- Per-character links, weapon sets, explicit stats and detailed frequencies: comparison.json."])
    (folder / "comparison.md").write_text("\n".join(lines) + "\n")



def git_text(*args):
    result = subprocess.run(["git", *args], cwd=ROOT, text=True, capture_output=True)
    return result.stdout.strip() if result.returncode == 0 else None


def flatten_guide_steps(guide):
    flattened = {}
    for root, phase in (guide.get("steps") or {}).items():
        for step in (phase or {}).get("sub", []) or []:
            if isinstance(step, dict) and step.get("id"):
                flattened[step["id"]] = (root, step)
    return flattened


def gem_slots(step):
    return {
        (group.get("slot"), tuple(group.get("weaponSets") or [])): list(group.get("gems", []))
        for group in guide_groups(step)
    }


def item_slots(guide, section, step_id):
    items = (guide.get(section) or {}).get(step_id, [])
    return {item.get("slot"): item for item in items if isinstance(item, dict)}


def changed_slots(old_items, new_items):
    changes = []
    for slot in sorted(set(old_items) | set(new_items)):
        old, new = old_items.get(slot), new_items.get(slot)
        if old == new:
            continue
        if old is None:
            changes.append(f"{slot}: added {new.get('base')} ({new.get('rarity', '?')})")
        elif new is None:
            changes.append(f"{slot}: removed {old.get('base')}")
        elif old.get("base") != new.get("base") or old.get("rarity") != new.get("rarity"):
            changes.append(f"{slot}: {old.get('base')} ({old.get('rarity', '?')}) -> {new.get('base')} ({new.get('rarity', '?')})")
        else:
            old_mods = set(old.get("mods") or [])
            new_mods = set(new.get("mods") or [])
            removed = sorted(old_mods - new_mods)
            added = sorted(new_mods - old_mods)
            if removed or added:
                changes.append(f"{slot}: " + "; ".join(filter(None, [
                    "removed " + ", ".join(removed) if removed else "",
                    "added " + ", ".join(added) if added else "",
                ])))
            else:
                changes.append(f"{slot}: metadata changed")
    return changes


def guide_change_summary(guide, base_guide):
    lines = []
    if base_guide is None:
        lines.append("- New guide: not present in the comparison base; review the complete guide and assets.")
    else:
        top_fields = ("name", "summary", "season", "className", "ascendancy", "family", "mainSkill",
                      "pros", "cons", "ratings", "funRatings", "updatedAt", "gameplayVideo")
        changed = [field for field in top_fields if guide.get(field) != base_guide.get(field)]
        if guide.get("guide") != base_guide.get("guide"):
            changed.append("guide sections")
        if guide.get("ascendancyOrder") != base_guide.get("ascendancyOrder"):
            changed.append("ascendancyOrder")
        if changed:
            lines.append("- Top-level changed: " + ", ".join(changed))
        old_steps = flatten_guide_steps(base_guide)
        new_steps = flatten_guide_steps(guide)
        for sid in sorted(set(old_steps) | set(new_steps)):
            if sid not in old_steps:
                root, step = new_steps[sid]
                lines.append(f"- Step added `{sid}` ({root}, Lv {step.get('level')}): {step.get('label', '')}")
                continue
            if sid not in new_steps:
                lines.append(f"- Step removed `{sid}`")
                continue
            old_root, old = old_steps[sid]
            new_root, new = new_steps[sid]
            fields = [field for field in ("level", "label", "main", "summary", "watch", "goals", "lookFor",
                                          "trigger", "band", "act", "gameplay") if old.get(field) != new.get(field)]
            if old_root != new_root:
                fields.insert(0, f"root {old_root}->{new_root}")
            old_gems, new_gems = gem_slots(old), gem_slots(new)
            if old_gems != new_gems:
                fields.append("gems")
            if fields:
                lines.append(f"- Step `{sid}` changed: " + ", ".join(fields))
            for key in sorted(set(old_gems) | set(new_gems)):
                old_gems_list, new_gems_list = old_gems.get(key, []), new_gems.get(key, [])
                if old_gems_list == new_gems_list:
                    continue
                slot = key[0] or "unnamed"
                old_txt = ", ".join(old_gems_list) or "(none)"
                new_txt = ", ".join(new_gems_list) or "(none)"
                lines.append(f"  - `{sid}` gems [{slot}]: {old_txt} -> {new_txt}")
            for section in ("gear", "charms"):
                old_items = item_slots(base_guide, section, sid)
                new_items = item_slots(guide, section, sid)
                if old_items != new_items:
                    slots = changed_slots(old_items, new_items)
                    if slots:
                        lines.append(f"  - `{sid}` {section}: " + "; ".join(slots))
        old_tree = {key: (base_guide.get("tree") or {}).get(key) for key in ("targets", "checkpoints", "attributeOverrides", "ascendancyAllocations", "keystones")}
        new_tree = {key: (guide.get("tree") or {}).get(key) for key in ("targets", "checkpoints", "attributeOverrides", "ascendancyAllocations", "keystones")}
        if old_tree != new_tree:
            if old_tree.get("targets") != new_tree.get("targets"):
                lines.append("- Tree targets changed: " + ", ".join(new_tree.get("targets") or []))
            old_cp, new_cp = old_tree.get("checkpoints") or {}, new_tree.get("checkpoints") or {}
            for sid in sorted(set(old_cp) | set(new_cp)):
                old_nodes, new_nodes = old_cp.get(sid), new_cp.get(sid)
                if old_nodes == new_nodes:
                    continue
                if old_nodes is None:
                    lines.append(f"- Tree checkpoint `{sid}` added ({len(new_nodes or [])} nodes)")
                elif new_nodes is None:
                    lines.append(f"- Tree checkpoint `{sid}` removed ({len(old_nodes or [])} nodes)")
                else:
                    old_set, new_set = set(old_nodes), set(new_nodes)
                    lines.append(f"- Tree checkpoint `{sid}` changed: {len(new_nodes)} nodes (+{len(new_set - old_set)} -{len(old_set - new_set)})")
            if old_tree.get("attributeOverrides") != new_tree.get("attributeOverrides"):
                lines.append("- Tree attributeOverrides changed")
            if old_tree.get("ascendancyAllocations") != new_tree.get("ascendancyAllocations"):
                lines.append("- Ascendancy allocations changed")
        old_entries = {(entry.get("date"), entry.get("season")): entry.get("notes") for entry in base_guide.get("changelog", [])}
        new_entries = {(entry.get("date"), entry.get("season")): entry.get("notes") for entry in guide.get("changelog", [])}
        for key in sorted(set(old_entries) | set(new_entries)):
            if old_entries.get(key) != new_entries.get(key):
                state = "added" if key not in old_entries else "removed" if key not in new_entries else "changed"
                lines.append(f"- Changelog {state}: {key[0]} ({key[1]})")
    if not lines:
        lines.append("- No differences from base were detected; review the current guide state as requested.")
    return lines


def evidence_summary(folder, guide):
    lines = []
    analysis_path = folder / "analysis.json"
    comparison_path = folder / "comparison.json"
    if not analysis_path.is_file():
        return ["- No local `analysis.json`; run `npm run evidence:analyze:<game> -- --build <id>` first."]
    analysis = json.loads(analysis_path.read_text())
    lines.append(f"- Samples: **{analysis.get('sampleCount', 0)}**; status: {analysis.get('status', 'unknown')}")
    lines.append("- Cohorts:")
    metadata_unknown = Counter()
    total_provenance = 0
    for cohort in analysis.get("cohorts", []):
        ident = cohort.get("identity", {})
        levels = [entry.get("level") for entry in cohort.get("levels", []) if entry.get("level") is not None]
        level_range = f"{min(levels)}-{max(levels)}" if levels else "none"
        gaps = "; ".join(cohort.get("coverageGaps", [])) or "none"
        lines.append(
            f"  - {ident.get('patch')}/{ident.get('league')}/{ident.get('mode')}/{ident.get('variant')}/"
            f"{ident.get('class')}/{ident.get('ascendancy')} — {cohort.get('sampleCount')} samples, levels {level_range}, gaps: {gaps}"
        )
        for entry in cohort.get("levels", []):
            for observation in entry.get("provenance", []):
                total_provenance += 1
                metadata = observation.get("metadata", {})
                for key in ("source", "snapshot", "variant", "character"):
                    if metadata.get(key) in (None, "unknown"):
                        metadata_unknown[key] += 1
    if total_provenance:
        lines.append("- Metadata gaps: " + ", ".join(f"{key} unknown {metadata_unknown[key]}/{total_provenance}" for key in ("source", "snapshot", "variant", "character")))
    if comparison_path.is_file():
        comparison = json.loads(comparison_path.read_text())
        lines.append(f"- Checkpoint comparison (window ±{comparison.get('levelWindow')} levels):")
        for row in comparison.get("checkpoints", []):
            matches = row.get("matches", [])
            lines.append(f"  - `{row.get('step')}` (Lv {row.get('level')}) — {row.get('coverage')}; {len(matches)} matches")
            for match in matches:
                cohort = match.get("cohort", {})
                details = match.get("compatibilityDetails", {})
                mismatch = ",".join(details.get("mismatches", [])) or "none"
                unknown = ",".join(details.get("unknown", [])) or "none"
                top_groups = "; ".join(f"{entry.get('value')} ({entry.get('frequency', 0):.0%})" for entry in match.get("referenceGroups", [])[:3])
                linked = "; ".join(f"{entry.get('main')} {entry.get('matchingSamples')}/{entry.get('sampleCount')}" for entry in match.get("linkedSkillComparison", []))
                guide_only = ", ".join(match.get("guideOnlyGems", [])[:10]) or "none"
                reference_only = ", ".join(match.get("referenceOnlyGems", [])[:10]) or "none"
                lines.append(
                    f"    - Lv {match.get('referenceLevel')} ({match.get('levelDelta'):+d}) {match.get('compatibility')} "
                    f"[{cohort.get('mode')}/{cohort.get('patch')}/{cohort.get('league')}] n={match.get('sampleCount')}; "
                    f"mismatch={mismatch}; unknown={unknown}; linked={linked}"
                )
                if top_groups:
                    lines.append(f"      observed groups: {top_groups}")
                lines.append(f"      guide-only gems: {guide_only} | reference-only gems: {reference_only}")
    else:
        lines.append("- No local `comparison.json`; run `npm run evidence:compare:<game> -- --build <id>` first.")
    return lines


def run_preflight(game, guide_path):
    commands = [
        ["npm", "run", "--silent", "yaml:validate"],
        ["npm", "run", "--silent", f"builds:verify:{game}", "--", "--guide", str(guide_path.relative_to(ROOT))],
    ]
    if game == "poe2":
        commands.extend([
            ["npm", "run", "--silent", "build-planner:check:poe2"],
            ["npm", "run", "--silent", "icons:check:poe2"],
        ])
    else:
        commands.append(["npm", "run", "--silent", "icons:check:poe1"])
    lines = ["- Read-only preflight recorded by the generator; re-run a command only if a finding needs confirmation."]
    for command in commands:
        label = " ".join(command)
        try:
            result = subprocess.run(command, cwd=ROOT, text=True, capture_output=True, timeout=90)
            status = "PASS" if result.returncode == 0 else f"FAIL (exit {result.returncode})"
            output = "\n".join(line for line in (result.stdout + "\n" + result.stderr).splitlines() if line.strip())
            tail = output.splitlines()[-10:]
        except subprocess.TimeoutExpired:
            status = "TIMEOUT"
            tail = []
        except OSError as exc:
            status = f"UNAVAILABLE ({exc})"
            tail = []
        lines.append(f"- `{label}` — **{status}**")
        if tail:
            lines.extend(["", "```text", *tail, "```"])
    return lines


def write_review_packet(game, build, base=None, stdout=False):
    path = guide_path(game, build)
    if not path:
        raise FileNotFoundError(f"No guide found for {game}/{build}")
    guide = json.loads(path.read_text())
    folder = ROOT / ".cache" / "evidence" / game / build
    base_ref = base or ("origin/develop" if git_text("rev-parse", "--verify", "origin/develop") else "HEAD")
    base_commit = git_text("rev-parse", "--short", base_ref) or base_ref
    status = git_text("status", "--short") or "(clean)"
    diff_stat = git_text("diff", "--stat", base_ref) or "(no diff)"
    prefix = f"src/builds-{'poe2' if game == 'poe2' else 'poe1'}/{build}.json"
    base_text = git_text("show", f"{base_ref}:{prefix}")
    base_guide = json.loads(base_text) if base_text else None
    lines = [
        f"# Review packet: {game}/{build}",
        "",
        f"- Generated: {datetime.now(timezone.utc).isoformat(timespec='seconds')}",
        f"- Guide: `{path.relative_to(ROOT)}`",
        f"- Guide updatedAt: {guide.get('updatedAt', 'unknown')}",
        f"- Base revision: `{base_ref}` ({base_commit})",
        f"- Branch: `{git_text('branch', '--show-current') or 'detached'}`",
        f"- Local evidence report: `.cache/evidence/{game}/{build}/review-packet.md` (local; not committed)",
        "",
        "## Changed files / working tree",
        "",
        "```text",
        status,
        "```",
        "",
        "Diff stat against base:",
        "",
        "```text",
        diff_stat,
        "```",
        "",
        "## Guide change summary",
        "",
        *guide_change_summary(guide, base_guide),
        "",
        "## Evidence summary",
        "",
        *evidence_summary(folder, guide),
        "",
        "## Generator preflight",
        "",
        *run_preflight(game, path),
        "",
        "## Reviewer focus",
        "",
        "- Start from this packet and the guide/diff; treat the packet as a derived pointer, not proof.",
        "- Focus on changed steps and high-risk claims: gear/base legality, attributes, Spirit ledger, support compatibility, socket/orb capacity, acquisition and prose-to-data accuracy.",
        "- Open raw profiles or re-run read-only checks only where a finding or gap needs confirmation; do not rebuild all generator validation scripts or repeat broad external research.",
        "- Record what was independently checked, what was sampled, and any remaining unknowns in the final Markdown report.",
        "",
    ]
    content = "\n".join(lines)
    if stdout:
        print(content)
        return None
    folder.mkdir(parents=True, exist_ok=True)
    packet = folder / "review-packet.md"
    packet.write_text(content)
    return packet


def context_defaults(game):
    """Use the repository's pinned league/patch, not stale economy snapshots."""
    path = ROOT / "src/presets" / game / "league.yaml"
    # Reuse the repository's YAML parser, including quoted scalar values.
    return json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e",
         "import {readFileSync} from 'node:fs'; import {parse} from 'yaml'; "
         "console.log(JSON.stringify(parse(readFileSync(process.argv[1], 'utf8'))));",
         str(path)], cwd=ROOT, text=True))


def strip_game_prefix(stem):
    return re.sub(r"^poe[12][-_.\s]*", "", stem, flags=re.I)


def league_from_filename(path, default_league):
    """Infer the league recorded in a batch filename; unknown names need --league."""
    default = str(default_league) if default_league else ""
    stem = strip_game_prefix(path.stem)
    compact = re.sub(r"[^a-z0-9]", "", stem.lower())
    default_key = re.sub(r"[^a-z0-9]", "", default.lower())
    if default_key and compact.startswith(default_key):
        return default
    # Only parse an unfamiliar league when the filename carries the game prefix
    # convention (`poe2-<league>[ssf]-<build>.txt`); generic files like input.txt
    # must keep the pinned default.
    if not re.match(r"^poe[12][-_.\s]", path.stem, re.I):
        return None
    token = re.split(r"[-_.\s]+", stem, maxsplit=1)[0] if stem else ""
    token = re.sub(r"ssf$", "", token, flags=re.I).lower()
    return token or None


def mode_from_filename(path, league):
    """Infer ladder mode from a batch filename after the league portion."""
    stem = re.sub(r"[^a-z0-9]", "", path.stem.lower())
    league_key = re.sub(r"[^a-z0-9]", "", str(league).lower())
    index = stem.find(league_key) if league_key else -1
    tail = stem[index + len(league_key):] if index >= 0 else stem
    return "ssf" if "ssf" in tail else "trade"


def build_from_filename(path, league):
    """Infer a guide ID from a batch filename after the league and optional mode."""
    stem = path.stem
    normalized = []
    positions = []
    for index, char in enumerate(stem.lower()):
        if "a" <= char <= "z" or "0" <= char <= "9":
            normalized.append(char)
            positions.append(index)
    league_key = re.sub(r"[^a-z0-9]", "", str(league).lower())
    if not league_key:
        return None
    start = "".join(normalized).find(league_key)
    if start < 0:
        return None
    tail = stem[positions[start + len(league_key) - 1] + 1:]
    tail = re.sub(r"^[^A-Za-z0-9]+", "", tail)
    if tail.lower().startswith("ssf"):
        tail = re.sub(r"^[^A-Za-z0-9]+", "", tail[3:])
    return tail.strip("-_. ") or None


def scan_directory(path, args, league):
    plans = []
    for file_path in sorted(p for p in path.iterdir() if p.is_file() and not p.name.startswith(".")):
        file_league = getattr(args, "league", None) or league_from_filename(file_path, league) or league
        build = args.build or build_from_filename(file_path, file_league) or build_from_filename(path, file_league)
        if not build or not re.fullmatch(r"[a-z0-9][a-z0-9-]*", build):
            plans.append((file_path, None, None, None))
            continue
        mode = args.mode or mode_from_filename(file_path, file_league)
        file_args = argparse.Namespace(**{**vars(args), "build": build, "mode": mode, "league": file_league})
        plans.append((file_path, build, mode, file_args))
    return plans


def print_directory_plan(plans):
    print("  Directory files:", flush=True)
    if not plans:
        print("    (none found)", flush=True)
        return
    for path, build, mode, _ in plans:
        if build:
            print(f"    {path.name} -> build {build}, mode {mode}", flush=True)
        else:
            print(f"    {path.name} -> skipped (could not infer a valid build ID; pass --build)", flush=True)


def directory_leagues(directory_plans):
    return sorted({
        str(file_args.league)
        for _, build, _, file_args in (directory_plans or [])
        if build and file_args is not None and getattr(file_args, "league", None)
    })


def confirm_context(args, interactive, directory_plans=None):
    defaults = context_defaults(args.game)
    file_path = getattr(args, "file", None)
    directory = bool(file_path) and file_path.is_dir()
    plan_leagues = directory_leagues(directory_plans)
    if args.league:
        league, league_display = args.league, args.league
    elif directory:
        if len(plan_leagues) == 1:
            league = league_display = plan_leagues[0]
        elif plan_leagues:
            league = str(defaults["league"])
            league_display = f"from filename ({', '.join(plan_leagues)})"
        else:
            league = league_display = str(defaults["league"])
    elif file_path:
        league = league_from_filename(file_path, str(defaults["league"])) or str(defaults["league"])
        league_display = league
    else:
        league = league_display = str(defaults["league"])
    values = {
        "patch": args.patch or str(defaults["patch"]),
        "league": league,
    }
    if getattr(args, "mode", None):
        values["mode"] = args.mode
    elif directory:
        values["mode"] = "from filename (ssf or trade)"
    elif file_path:
        values["mode"] = mode_from_filename(file_path, values["league"])
    else:
        values["mode"] = "unknown"
    print("Import context", flush=True)
    print(f"  Version: {values['patch']}", flush=True)
    print(f"  League:  {league_display}", flush=True)
    print(f"  Mode:    {values['mode']}", flush=True)
    if directory_plans is not None:
        print_directory_plan(directory_plans)
    if interactive:
        answer = input("Correct? [Y/n] ").strip().lower()
        if answer in ("n", "no"):
            print("Import cancelled. Override with --patch, --league or --mode and re-run.", flush=True)
            return False
    else:
        print("Non-interactive import: using the above context; override with --patch, --league or --mode.", flush=True)
    for key, value in values.items():
        if not directory or key != "mode" or getattr(args, "mode", None):
            setattr(args, key, value)
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["import", "analyze", "compare", "pack"])
    parser.add_argument("game", choices=["poe1", "poe2"])
    parser.add_argument("--build")
    parser.add_argument("--file", type=Path)
    parser.add_argument("--base", help="Git revision for the review packet diff (default origin/develop, else HEAD)")
    parser.add_argument("--stdout", action="store_true", help="Print the review packet without writing it (for read-only reviewer use)")
    parser.add_argument("--level-window", type=int, default=DEFAULT_LEVEL_WINDOW, help="Nearby comparison distance (0 = exact only)")
    for key in META:
        parser.add_argument("--" + key)
    args = parser.parse_args()
    if not 0 <= args.level_window <= 10:
        parser.error("--level-window must be between 0 and 10")
    if args.action == "pack":
        if not args.build or not re.fullmatch(r"[a-z0-9][a-z0-9-]*", args.build):
            parser.error("pack requires --build with a lowercase guide ID")
        try:
            packet = write_review_packet(args.game, args.build, args.base, stdout=args.stdout)
        except FileNotFoundError as exc:
            parser.error(str(exc))
        if packet is not None:
            print(f"Review packet: {packet.relative_to(ROOT)}")
        return
    if not args.build and (args.action != "import" or not args.file):
        parser.error("--build is required unless importing --file")
    directory = bool(args.file and args.file.is_dir())
    inputs = []
    if args.action == "import":
        directory_plans = None
        if directory:
            scan_league = args.league or str(context_defaults(args.game)["league"])
            directory_plans = scan_directory(args.file, args, scan_league)
            if not any(build for _, build, _, _ in directory_plans):
                print_directory_plan(directory_plans)
                parser.error("no importable files found; pass --build or check filenames")
        try:
            if not confirm_context(args, sys.stdin.isatty(), directory_plans):
                return
        except (EOFError, KeyboardInterrupt):
            print("Import cancelled before confirmation.")
            return
        if directory:
            # scan_directory ran before confirmation, when args.patch/league
            # were still unset. Apply the confirmed context to each file plan
            # without overwriting a per-file league inferred from its filename.
            for _, build, _, file_args in directory_plans:
                if not build or file_args is None:
                    continue
                file_args.patch = args.patch
                if not getattr(file_args, "league", None):
                    file_args.league = args.league
                for key in ("source", "snapshot", "variant", "character"):
                    value = getattr(args, key, None)
                    if value:
                        setattr(file_args, key, value)
            inputs = [(path, build, file_args) for path, build, _, file_args in directory_plans if build]
        else:
            if not args.build:
                args.build = build_from_filename(args.file, args.league)
                if not args.build:
                    parser.error("could not infer --build from filename; pass --build")
                print(f"Build:   {args.build} (inferred from filename)", flush=True)
            if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", args.build):
                parser.error("build must be a lowercase guide ID")
            inputs = [(args.file, args.build, args)]
    else:
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", args.build):
            parser.error("build must be a lowercase guide ID")
        inputs = [(None, args.build, args)]
    folders = []
    if args.action == "import":
        print("Paste one PoB code per line. :status, :set field=value, :done or EOF.", flush=True)
        for path, build, file_args in inputs:
            folder = ROOT / ".cache/evidence" / args.game / build
            if directory:
                print(f"Importing {path.name} -> {build} ({file_args.mode})", flush=True)
            folder.mkdir(parents=True, exist_ok=True)
            if path:
                with path.open() as stream:
                    import_lines(stream, folder, file_args)
            else:
                import_lines(sys.stdin, folder, file_args)
            if (build, folder) not in folders:
                folders.append((build, folder))
    else:
        folder = ROOT / ".cache/evidence" / args.game / args.build
        folder.mkdir(parents=True, exist_ok=True)
        folders = [(args.build, folder)]
    for build, folder in folders:
        report = analyze(folder, args.game, build)
        if args.action in ("import", "compare"):
            compare(folder, args.game, build, report, args.level_window)
        print(f"Reports: {folder}")


if __name__ == "__main__":
    main()

