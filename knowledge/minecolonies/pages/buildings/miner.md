# Mine

The Miner will gather stone and ores from the depths below, they will make a vast tunnel network underground to gather all of your valuables.

---

The [Mine](/minecolonies/wiki/buildings/miner) is where you can hire a **Miner** to work the mine, or a **Quarrier** to work the [Quarry](/minecolonies/wiki/buildings/quarry). If you hire a **Quarrier**, there will be no **Miner** at this [Mine](/minecolonies/wiki/buildings/miner). 

At the [Mine](/minecolonies/wiki/buildings/miner), the **Miner** will mine for ores and materials. Once they are hired, they will first create a shaft downward.

The **Miner** digs their shaft down until to the first mining level below it, increasing one further for each building level past 1.

These mining levels are based on the ores you can find there most:
| Ore     | Y-level |
| ------- | ------- |
| Copper  | 48      |
| Iron    | 16      |
| Gold    | -16     |
| Diamond | Bedrock |

To give some examples:
If the **Miner** builds their first platform at Y 48 or above:
- Level 1 can dig down to Y 48
- Level 2 can dig down to Y 16
- Level 3 can dig down to Y -16
- Etc

If the **Miner** builds their first platform between Y 48 and Y 16:
- Level 1 can dig down to Y 16
- Level 2 can dig down to Y -16
- Level 3 can dig down to bedrock

Once the main shaft is completed, the **Miner** will then branch out.

At the [Mine](/minecolonies/wiki/buildings/miner), the **Miner** will mine for ores and materials. Once they are hired, they will first create a shaft downward to a specific depth depending on the level of the [Mine](/minecolonies/wiki/buildings/miner). Once the main shaft is completed, the **Miner** will then branch out.

The **Miner** will never dig further down than the Y-level specified in the "maximum depth" setting of the building. It is by default set to -100, which effectively means bedrock level.

While mining, sometimes the **Miner** will get lucky and get an ore block instead of a basic stone block. The chance of getting "Lucky Ores" is set in the [config](/minecolonies/wiki/setup/configuration/minecolonies).

> **Note:** When the **Miner** encounters air whilst building the shaft downwards, they don't make platforms there, as they think they encountered a cave. In particular, that means you should not help them with mining. Even though they skip platforms, they still check the Y-level against the depth threshold and stop digging down if they aren't allowed to dig down further.

> **Note:** Placing the [Mine](/minecolonies/wiki/buildings/miner) hut below the maximum Y level it can mine will cause the **Miner** not work and complain the hut needs to be upgraded. To avoid this error, place the hut at least 4 blocks above the maximum depth for the hut level. If you want your [Mine](/minecolonies/wiki/buildings/miner) to be lower, you will need to upgrade it before the **Miner** will work.

| Building Level | Shaft Y Level |
| -------------- | ------------- |
| 1              | 40            |
| 2              | 20            |
| 3              | 0             |
| 4              | Bedrock       |
| 5              | "             |

## Interface

- **Main Tab** — Shows hut level, assigned worker(s), build/upgrade/repair options, recall citizen button, and building inventory.
- **Crafting Recipes Tab** — Teach, view, enable/disable, or remove crafting recipes handled by this worker (recipe capacity scales with hut level).

The level refers to the platforms the **Miner** will place every 3 blocks down. Here you can assign what level of the [Mine](/minecolonies/wiki/buildings/miner) the **Miner** will create their mineshafts (nodes).
If a level has a red number next to it, that means the **Miner** is currently mining that level.
The **Miner** will ignore orders to mine at a specific level until the entire mineshaft is completed to the maximum depth their hut's level allows.
You can also click Repair, to tell the **Miner** to restore that level to its original state. This can be useful if a fire breaks out in the mineshaft.

- **Recipe Mode:** This is unlocked by researching **Warehousemaster** (University Research) in the [University](/minecolonies/wiki/buildings/university). This changes how multiple recipes for the same item are prioritized.
  - **Priority:** This is the default setting. The hut will try to use recipes that are higher up in their recipe list first.
  - **Warehouse Stock:** The hut will look in the warehouse first to see what resource you have more of before deciding what recipe it will use.
- **Fill Block:** Here you can select what block the **Miner** uses to fill in holes/gaps in the schematic. The default is the dirt block.
- **Max Depth:** Here you can overide the default maximum depth of the [Mine](/minecolonies/wiki/buildings/miner), if you don't want the **Miner** to dig as deep as the [Mine](/minecolonies/wiki/buildings/miner) level allows. The default is -100.
- **Use Shears:** Whether the **Miner** will use shears to break certain blocks.

Here is where you can assign guards to patrol this [Mine](/minecolonies/wiki/buildings/miner). If assigned, they will patrol the level the **Miner** is currently mining at, to help protect them from hostile mobs.
Only guards set to the `Patrol Mine` task will show up here; tasks can be set in the [Guard Tower](/minecolonies/wiki/buildings/guardtower) it's GUI ([Barracks Towers](/minecolonies/wiki/buildings/barrackstower) do not have the Patrol Mine task).

The amount of guards you can assign to the [Mine](/minecolonies/wiki/buildings/miner) changes based on the building it's level.

| Building Level | Amount of guards |
| -------------- | ---------------- |
| 1              | 1                |
| 2              | 1                |
| 3              | 2                |
| 4              | 2                |
| 5              | 3                |

- **Required Resources Tab** — Interface section for managing required resources.
- **Minimum Stock Tab** — Configure items the worker or warehouse should keep stocked at this building automatically.
- **Statistics Tab** — Interface section for managing statistics.
