# Farmer's Hut

The Farm is one of the main sources of food production for your colony, farms are able to grow any root crop that has to be placed on farmland.

---

The [Farmer's Hut](/minecolonies/wiki/buildings/farmer) is where the **Farmer** will grow crops for your colony. The crops the **Farmer** currently cultivates are wheat, carrots, potatoes, beets, melons, pumpkins, and most crops from other mods (as long as they have normal growth behavior). Before the **Farmer** can start, you will have to give the **Farmer** a hoe, an axe (for harvesting crops), and the crop you want to cultivate.

**Note:** The **Farmer** requires the day/night cycle to be enabled to work. Each day, the **Farmer** will only perform one action per field: hoe, plant, or harvest.

The **Farmer** will also craft seeds, carved pumpkins, hay bales and coarse dirt. They will only make items when they have been taught the recipes, receive a request for an item, and have the needed materials.

> **Note:** The **Farmer** can only learn a set number of recipes based on their hut level. So:

| Building Level | Recipes |
| -------------- | ------- |
| 1              | 10      |
| 2              | 20      |
| 3              | 40      |
| 4              | 80      |
| 5              | 160     |

For the **Farmer** to start, you will also need to place fields. Place the Field block (it looks like a scarecrow) in the plot of farmland you want the **Farmer** to work on and right-click on it to access its GUI. Here you will place the seed of the crop you want this specific field to cultivate. (For potatoes, carrots, and other plants without seeds, just put the raw potato/carrot/etc in the Field.) If you decide later to change the type of crop you want cultivated in that farmland, just go into the Field's GUI and switch the seed there.

![Field](../../../assets/images/wiki/misc/field.png)
![Field GUI](../../../assets/images/wiki/misc/fieldgui.png)

You can click on the arrows to increase the size of the area the **Farmer** will farm. (Right-clicking will decrease the area.) The max size is 5 blocks in each direction from the Field block, or 11x11 total.

**IMPORTANT:** The **Farmer** will farm up to five fields, depending on the level of the building. The level of the building is the number of Fields the **Farmer** can cultivate:

| Building Level | Fields |
| -------------- | ------ |
| 1              | 1      |
| 2              | 2      |
| 3              | 3      |
| 4              | 4      |
| 5              | 5      |

## Minecolonies Crops

Minecolonies adds crops that can only be grown by a **Farmer** and not by players. Those crops are needed to make high-quality food for your citizens. For a full list of crops and their required biomes, see the [food](/wiki/needs/food#crops) page.

## Fertilizer

Currently, the **Farmer** can utilise two types of fertilizers: **Minecraft/Bone Meal** and **Minecolonies/Compost**. For this, **Request Fertilizer** needs to be enabled in the [Farmer's Hut](/minecolonies/wiki/buildings/farmer) settings. 
In the harvest phase of a field, they will use fertilizer in their inventory on crops that haven't fully grown yet to advance their growth immediately. 

## Interface

- **Main Tab** — Shows hut level, assigned worker(s), build/upgrade/repair options, recall citizen button, and building inventory.
- **Crafting Recipes Tab** — Teach, view, enable/disable, or remove crafting recipes handled by this worker (recipe capacity scales with hut level).
- **Tasks Tab** — Displays active requests queued by the colony for this building and allows cancelling or prioritizing tasks.

- **Request Fertilizer:** On by default. This lets you choose whether the **Farmer** will request fertilizer.
- **Recipe Mode:** This is unlocked by researching **Warehousemaster** (University Research) in the [University](/minecolonies/wiki/buildings/university). This changes how multiple recipes for the same item are prioritized.
  - **Priority:** This is the default setting. The hut will try to use recipes that are higher up in their recipe list first.
  - **Warehouse Stock:** The hut will look in the warehouse first to see what resource you have more of before deciding what recipe it will use.

- **Fields Tab** — Assign or unassign farm/plantation fields to this worker.
- **Minimum Stock Tab** — Configure items the worker or warehouse should keep stocked at this building automatically.
