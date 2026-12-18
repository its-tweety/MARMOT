import { describe, expect, it } from "vitest";
import {
  parseMinecoloniesServerToml,
  parseServerPropertiesSafe,
  pickHighlightedMinecoloniesSettings,
} from "./server-config-parser";

describe("Server config parsers (TOML & server.properties)", () => {
  it("parses minecolonies-server.toml sections, numbers, booleans, and arrays", () => {
    const sample = `
# MineColonies server config
[gameplay]
  # Max citizens
  maxCitizenPerColony = 250
  initialCitizenAmount = 4
  workingRangeTownHall = 8
  foodModifier = 1.0
  enableInDevelopmentFeatures = false
  researchResetCost = [
    "minecolonies:ancienttome:1"
  ]

[combat]
  raidDifficulty = 5
  averageNumberOfNightsBetweenRaids = 14
`;
    const parsed = parseMinecoloniesServerToml(sample);
    expect(parsed["gameplay.maxCitizenPerColony"]).toBe(250);
    expect(parsed["gameplay.initialCitizenAmount"]).toBe(4);
    expect(parsed["gameplay.foodModifier"]).toBe(1);
    expect(parsed["gameplay.enableInDevelopmentFeatures"]).toBe(false);
    expect(parsed["gameplay.researchResetCost"]).toEqual([
      "minecolonies:ancienttome:1",
    ]);
    expect(parsed["combat.raidDifficulty"]).toBe(5);

    const highlighted = pickHighlightedMinecoloniesSettings(parsed);
    expect(highlighted.some((h) => h.key === "gameplay.maxCitizenPerColony")).toBe(true);
    expect(highlighted.some((h) => h.key === "combat.raidDifficulty")).toBe(true);
  });

  it("extracts only safe gameplay keys from server.properties and strips secrets", () => {
    const sample = `
# Minecraft server properties
difficulty=normal
gamemode=survival
pvp=false
view-distance=12
simulation-distance=10
max-players=10
rcon.password=SUPER_SECRET_PASSWORD_123
server-ip=192.168.1.50
level-seed=123456789
motd=Campfire Realm
`;
    const parsed = parseServerPropertiesSafe(sample);
    expect(parsed.difficulty).toBe("normal");
    expect(parsed.pvp).toBe(false);
    expect(parsed["view-distance"]).toBe(12);
    expect(parsed.motd).toBe("Campfire Realm");
    expect(parsed["rcon.password"]).toBeUndefined();
    expect(parsed["server-ip"]).toBeUndefined();
    expect(parsed["level-seed"]).toBeUndefined();
  });
});
