# Crusher's Hut

The Crusher will crush certain blocks into other blocks, like cobblestone into gravel, allowing your colony access to new materials.

---

The [Crusher's Hut](/minecolonies/wiki/buildings/crusher) is where the **Crusher** will take items and crush them into other blocks. The defaults are: 

| Starting Item | Created Item                 |
| ------------- | ---------------------------- |
| Bone          | Bonemeal                     |
| Bone Block    | Bonemeal                     |
| Cobblestone   | Gravel (chance to get flint) |
| Clay          | Clay Ball                    |
| Gravel        | Sand                         |
| Sand          | Clay                         |

> **Note:** By default the **Crusher** their ratio is 2:1, but by unlocking the **Gildedhammer** (University Research) research in the [University](/minecolonies/wiki/buildings/university) you can make them work on a 1:1 ratio.

The higher the level of the [Crusher's Hut](/minecolonies/wiki/buildings/crusher), the more daily output the **Crusher** can handle. So:

| Building Level | Daily Max |
| -------------- | --------- |
| 1              | 16        |
| 2              | 64        |
| 3              | 144       |
| 4              | 256       |
| 5              | 999       |

The **Crusher** works similarly to a crafter, producing items on request. You can optionally configure a daily output limit, which defaults to 0 (unlimited).

## Interface

- **Main Tab** — Shows hut level, assigned worker(s), build/upgrade/repair options, recall citizen button, and building inventory.
- **Crafting Recipes Tab** — Teach, view, enable/disable, or remove crafting recipes handled by this worker (recipe capacity scales with hut level).
- **Tasks Tab** — Displays active requests queued by the colony for this building and allows cancelling or prioritizing tasks.

- **Recipe Mode:** This is unlocked by researching **Warehousemaster** (University Research) in the [University](/minecolonies/wiki/buildings/university). This changes how multiple recipes for the same item are prioritized.
  - **Priority:** This is the default setting. The hut will try to use recipes that are higher up in their recipe list first.
  - **Warehouse Stock:** The hut will look in the warehouse first to see what resource you have more of before deciding what recipe it will use.
- **Item:** Here you can set what item you want the **Crusher** to make. (See the above lists.)
- **Daily Limit:** This setting allows you to further limit the number of blocks that can be crushed in a day. The maximum value is set by the hut level (see above).
- **Daily Limit:** This setting allows you to set an optional daily output limit. Defaults to 0 (unlimited).
