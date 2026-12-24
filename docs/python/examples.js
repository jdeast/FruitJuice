export const EXAMPLES = {
"Say hello": `from pyncraft.minecraft import Minecraft

mc = Minecraft.create()
mc.postToChat("Hello from Python!")

pos = mc.player.getTilePos()
print("You are at", pos.x, pos.y, pos.z)
`,
"Build a tower": `from pyncraft.minecraft import Minecraft

mc = Minecraft.create()
pos = mc.player.getTilePos()

# Change these and run it again.
height = 10
block = "GOLD_BLOCK"

for i in range(height):
    mc.setBlock(pos.x + 3, pos.y + i, pos.z, block)
`,
"Build a pyramid": `from pyncraft.minecraft import Minecraft

mc = Minecraft.create()
pos = mc.player.getTilePos()

# How many layers? Every layer is a square, one smaller all round.
layers = 10
x, y, z = pos.x + layers + 3, pos.y, pos.z

for i in range(layers):
    r = layers - 1 - i
    mc.setBlocks(x - r, y + i, z - r, x + r, y + i, z + r, "SANDSTONE")

mc.setBlock(x, y + layers, z, "GOLD_BLOCK")
`,
"Draw a rainbow": `from math import sin, cos, radians
from pyncraft.minecraft import Minecraft

mc = Minecraft.create()
pos = mc.player.getTilePos()

colors = ["PURPLE_WOOL", "BLUE_WOOL", "GREEN_WOOL",
          "YELLOW_WOOL", "ORANGE_WOOL", "RED_WOOL"]

for i, color in enumerate(colors):
    radius = 20 + i
    for angle in range(181):
        x = round(radius * cos(radians(angle)))
        y = round(radius * sin(radians(angle)))
        mc.setBlock(pos.x + x, pos.y + y, pos.z + 10, color)
`,
"Turn blocks around": `# Four stairs that climb away from you, and four furnaces that look at you.
from pyncraft.minecraft import Minecraft

mc = Minecraft.create()
pos = mc.player.getTilePos()

ways = [("NORTH", 0, -1), ("SOUTH", 0, 1), ("EAST", 1, 0), ("WEST", -1, 0)]
opposite = {"NORTH": "SOUTH", "SOUTH": "NORTH", "EAST": "WEST", "WEST": "EAST"}

for way, x, z in ways:
    mc.setBlock(pos.x + 2 * x, pos.y, pos.z + 2 * z, "OAK_STAIRS", way)
    mc.setBlock(pos.x + 4 * x, pos.y + 1, pos.z + 4 * z, "FURNACE", opposite[way])
`,
"Leave a trail of flowers": `# Walk around on grass. Press Stop when you have had enough.
import time
from random import choice
from pyncraft.minecraft import Minecraft

mc = Minecraft.create()
flowers = ["POPPY", "DANDELION", "BLUE_ORCHID", "ALLIUM"]

while True:
    pos = mc.player.getTilePos()
    here = mc.getBlock(pos.x, pos.y, pos.z)
    below = mc.getBlock(pos.x, pos.y - 1, pos.z)
    if here == "AIR" and below == "GRASS_BLOCK":
        mc.setBlock(pos.x, pos.y, pos.z, choice(flowers))
    time.sleep(0.2)
`,
"Answer the chat": `# Say  gold  or  diamond  in Minecraft's chat. Press Stop to finish.
import time
from pyncraft.minecraft import Minecraft

mc = Minecraft.create()
mc.postToChat("Say gold or diamond!")

while True:
    for post in mc.events.pollChatPosts():
        word = post.message.lower().strip()
        pos = mc.player.getTilePos()
        if word == "gold":
            mc.setBlock(pos.x + 2, pos.y, pos.z, "GOLD_BLOCK")
        elif word == "diamond":
            mc.setBlock(pos.x + 2, pos.y, pos.z, "DIAMOND_BLOCK")
    time.sleep(0.3)
`,
};
