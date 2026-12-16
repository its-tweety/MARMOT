import { describe, expect, it } from "vitest";
import {
  detectMinecoloniesIntegration,
  parseJarOrTextLine,
  parseModrinthIndexJson,
  parseTextModList,
} from "./importers";

describe("Modlist Importers & MineColonies Integration Detection", () => {
  it("parses .jar filenames cleanly into name, slug, and version", () => {
    const mc = parseJarOrTextLine("minecolonies-1.21.1-1.1.825-beta.jar");
    expect(mc).toMatchObject({
      slug: "minecolonies",
      name: "Minecolonies",
      version: "1.21.1-1.1.825-beta",
      sourcePlatform: "jar",
    });

    const fd = parseJarOrTextLine("mods/FarmersDelight-1.21.1-1.2.6.jar");
    expect(fd).toMatchObject({
      slug: "farmers-delight",
      name: "Farmers Delight",
      version: "1.21.1-1.2.6",
    });

    const domum = parseJarOrTextLine("domum_ornamentum-1.21.1-1.0.200.jar");
    expect(domum?.slug).toBe("domum-ornamentum");
  });

  it("detects known MineColonies dependencies and synergy mods", () => {
    const domum = detectMinecoloniesIntegration("domum-ornamentum", "Domum Ornamentum");
    expect(domum).not.toBeNull();
    expect(domum?.role).toBe("Required Dependency");

    const create = detectMinecoloniesIntegration("create", "Create");
    expect(create).not.toBeNull();

    const unknown = detectMinecoloniesIntegration("random-torch-mod", "Random Torch");
    expect(unknown).toBeNull();

    // Short aliases like "create" or "rei" must not false-positive on substrings
    expect(detectMinecoloniesIntegration("alexs-creatures", "Alex's Creatures")).toBeNull();
    expect(detectMinecoloniesIntegration("reimagined-biomes", "Reimagined Biomes")).toBeNull();
  });

  it("parses modrinth.index.json and plain text lists deduplicating slugs", () => {
    const mr = parseModrinthIndexJson(
      JSON.stringify({
        files: [
          { path: "mods/structurize-1.21.1-1.0.750.jar", downloads: [] },
          { path: "config/something.toml", downloads: [] },
        ],
      })
    );
    expect(mr).toHaveLength(1);
    expect(mr[0].slug).toBe("structurize");

    const txt = parseTextModList(`
# Server mods
minecolonies-1.21.1-1.1.800.jar
Waystones-neoforge-1.21.1-21.1.4.jar
minecolonies-1.21.1-1.1.800.jar
`);
    expect(txt).toHaveLength(2);
    expect(txt[1].slug).toBe("waystones");
  });
});
