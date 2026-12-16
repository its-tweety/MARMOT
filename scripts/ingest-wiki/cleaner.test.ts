import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { cleanMarkdocContent } from "./cleaner";

describe("MinecoloniesWiki Markdoc cleaner", () => {
  it("resolves building, worker, and GUI content block tags cleanly", () => {
    const buildingsById = new Map([
      [
        "kitchen",
        {
          id: "kitchen",
          name: "Cookery",
          plural: "Cookeries",
          aliases: ["Chef's Kitchen"],
          description: "Where food is cooked.",
          workers: ["chef"],
        },
      ],
      [
        "cook",
        {
          id: "cook",
          name: "Restaurant",
          plural: "Restaurants",
          aliases: [],
          description: "Where citizens eat.",
          workers: ["cook"],
        },
      ],
    ]);

    const workersById = new Map([
      [
        "chef",
        {
          id: "chef",
          name: "Chef",
          plural: "Chefs",
          type: "crafter",
          description: "Cooks food.",
          primaryBuilding: "kitchen",
        },
      ],
    ]);

    const raw = `
The {% building /%} is staffed by the {% worker /%} and supplies your {% building name="cook" plural=true /%}.
{% building_gui_content_block_main order=1 /%}
{% building_gui_content_block_fuel order=2 /%}
`;

    const cleaned = cleanMarkdocContent(raw, {
      currentBuilding: buildingsById.get("kitchen"),
      buildingsById,
      workersById,
    });

    expect(cleaned).toContain("[Cookery](/minecolonies/wiki/buildings/kitchen)");
    expect(cleaned).toContain("**Chef**");
    expect(cleaned).toContain("[Restaurants](/minecolonies/wiki/buildings/cook)");
    expect(cleaned).toContain("**Main Tab**");
    expect(cleaned).toContain("**Fuel Tab**");
    expect(cleaned).not.toContain("{%");
  });

  it("verifies generated MineColonies knowledge indexes exist and include Cookery / Chef's Kitchen", () => {
    const buildingsPath = path.join(
      process.cwd(),
      "knowledge",
      "minecolonies",
      "index",
      "buildings.json"
    );
    expect(fs.existsSync(buildingsPath)).toBe(true);

    const buildings = JSON.parse(fs.readFileSync(buildingsPath, "utf-8")) as Array<{
      id: string;
      name: string;
      aliases: string[];
    }>;
    expect(buildings.length).toBeGreaterThan(40);

    const kitchen = buildings.find((b) => b.id === "kitchen");
    expect(kitchen).toBeDefined();
    expect(kitchen?.name).toBe("Cookery");
    expect(kitchen?.aliases).toContain("Chef's Kitchen");
  });
});
