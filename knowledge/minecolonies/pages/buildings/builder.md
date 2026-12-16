# Builder's Hut

The Builder is the most vital building in your colony, the Builder will construct any other building and is the first building you need in your colony.

---

### Before you build *any* other building, you must build the [Builder's Hut](/minecolonies/wiki/buildings/builder). If the [Builder's Hut](/minecolonies/wiki/buildings/builder) is not built, the **Builder** cannot build other buildings.

Before you choose a place to build the [Builder's Hut](/minecolonies/wiki/buildings/builder), take into account the distances among the other possible building sites and obstacles like water, trees, caves, mountains, lava sources, etc. After you have selected a place for the hut, you have to craft the [Builder's Hut](/minecolonies/wiki/buildings/builder) block and place it with your **Structurize/Sceptergold**. Once the hut is placed, the **Builder** will be automatically assigned (or you can manually assign one with the best [traits](/minecolonies/wiki/systems/worker) for a **Builder** if you changed this in the settings tab in the [Town Hall](/minecolonies/wiki/buildings/townhall)).

Now you will have to issue the build assignment so the **Builder** can build their own hut first. The **Builder** will ask for the materials they need. Make sure to check the **Minecolonies/Resourcescroll** or the Required Resources tab of the [Builder's Hut](/minecolonies/wiki/buildings/builder) GUI to see what materials the **Builder** is requesting for any build/upgrade. Any material in the list that is still missing will be in red letters.

Once the [Builder's Hut](/minecolonies/wiki/buildings/builder) is built you can now build anything you want, like worker huts, buildings, decorations, or your own schematics.

- **Note:** The **Builder** can only build or upgrade any other hut up to the level of their own hut. So, in order for the **Builder** to upgrade any building, the [Builder's Hut](/minecolonies/wiki/buildings/builder) must be upgraded first. Then the **Builder** will be able to upgrade any other building(s).

### Hints and Tips

For the placement of the [Builder's Hut](/minecolonies/wiki/buildings/builder), you should consider having the hut in the middle of where you plan to have the rest of your buildings so that the **Builder** has less of a distance to walk between their hut and the build sites.

The **Builder** will not start another build assignment until they have finished the current one.

You can go into the [Town Hall](/minecolonies/wiki/buildings/townhall) it's GUI and click on the work orders tab to cancel builds as well as arrange the priorities of the other build orders you have there. If you cancel a work order and it was being built already, if you assign the build order again, the **Builder** will continue where they left off.

If the **Builder** removes a block while building and/or upgrading, they will keep it in their inventory and dump any items in their inventory at the end of a build into the [Builder's Hut](/minecolonies/wiki/buildings/builder) inventory.

## Interface

- **Main Tab** — Shows hut level, assigned worker(s), build/upgrade/repair options, recall citizen button, and building inventory.
- **Crafting Recipes Tab** — Teach, view, enable/disable, or remove crafting recipes handled by this worker (recipe capacity scales with hut level).
- **Required Resources Tab** — Interface section for managing required resources.

- **Task Assignment Mode:** Here you can set your **Builder** to Manual or Automatic mode (Automatic by default).
  - **Automatic:** The **Builder** chooses which build order they'll complete next themselves (based on the order of the build requests in the [Town Hall](/minecolonies/wiki/buildings/townhall) GUI's work orders tab).
  - **Manual:** You choose their next build order yourself by clicking Select next to the build order's name.
- **Recipe Mode:** This is unlocked by researching **Warehousemaster** (University Research) in the [University](/minecolonies/wiki/buildings/university). This changes how multiple recipes for the same item are prioritized.
  - **Priority:** This is the default setting. The hut will try to use recipes that are higher up in their recipe list first.
  - **Warehouse Stock:** The hut will look in the [Warehouse](/minecolonies/wiki/buildings/warehouse) first to see what resource you have more of before deciding what recipe it will use.
- **Construction Strategy:** This is unlocked by researching **Buildermodes** (University Research) in the [University](/minecolonies/wiki/buildings/university). This allows you to change how the **Builder** builds, reducing pathfinding and speeding up builds (especially on large builds). Any one of these can be set in the [Structurize](/minecolonies/wiki/dependencies/structurize) config, but once the **Buildermodes** (University Research) research is done in the [University](/minecolonies/wiki/buildings/university), the one set here takes precedence.
  - **Default:** The default row-by-row pattern.
  - **Hilbert:** Hilbert does [this pattern](https://en.wikipedia.org/wiki/Hilbert_curve), with a little difference to work for rectangular areas.
  - **Inward Circle:** Blocks are placed like a square spiral from the outside in.
  - **Inward Circle Height 1-4**: Same as `inwardcircle`, but configurable to go X amount of blocks up as well.
  - **Random:** Blocks are placed in an entirely random order. Note that this slows down builds.
- **Use Shears:** Whether the **Builder** will use shears to harvest certain blocks like leaves or grass.
- **Fill Block:** Here you can select what block the **Builder** uses to fill in holes/gaps in the schematic. The default is the dirt block.

- **Work Orders Tab** — Interface section for managing work orders.
- **Minimum Stock Tab** — Configure items the worker or warehouse should keep stocked at this building automatically.
