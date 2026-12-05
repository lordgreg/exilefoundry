import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";

const candidate = JSON.parse(readFileSync(new URL("./spark-sorceress-strong-equipment-candidate.json", import.meta.url), "utf8"));
const source = JSON.parse(readFileSync(new URL("./spark-sorceress-ring-sustain-experiment.json", import.meta.url), "utf8"));

describe("Spark strong equipment candidate provenance", () => {
  it("binds both profiles to the exact measured comparison checkpoints", () => {
    for (const profile of candidate.profiles) {
      const checkpoint = source.comparison.checkpoints.find((entry: { id: string }) => entry.id === profile.checkpoint);
      expect(checkpoint.after.codeSha256).toBe(profile.sourceCodeSha256);
      expect(checkpoint.after.inputSha256).toBe(profile.sourceInputSha256);
      expect(profile.measurements).toEqual(Object.fromEntries(Object.keys(profile.measurements).map((key) => [key, checkpoint.after.measurements[key]])));
      expect(profile.measurements.fireResist).toBe(75);
      expect(profile.measurements.coldResist).toBe(75);
      expect(profile.measurements.lightningResist).toBe(75);
      expect(profile.measurements.manaRegen).toBeGreaterThan(profile.measurements.manaSpendRate);
    }
  });

  it("keeps the measured support setup and labels unsupported claims unknown", () => {
    expect(candidate.skillSetup.supports).toEqual(["Rapid Casting I", "Controlled Destruction"]);
    expect(candidate.limitations.join(" ")).toMatch(/availability.*unknown/i);
  });

  it("flags the duplicated historical wand affix before treating the profile as a playable candidate", () => {
    expect(candidate.sourceInputCaveat).toMatch(/same ManaRegeneration affix group/i);
    for (const profile of candidate.profiles) {
      const checkpoint = source.comparison.checkpoints.find((entry: { id: string }) => entry.id === profile.checkpoint);
      const xml = inflateSync(Buffer.from(
        checkpoint.after.pobCode.replaceAll("-", "+").replaceAll("_", "/"),
        "base64",
      )).toString("utf8");
      const rate = profile.checkpoint === "campaign-level-42" ? 15 : 45;
      expect(xml.split(`${rate}% increased Mana Regeneration Rate`).length - 1).toBe(2);
    }
  });
});
