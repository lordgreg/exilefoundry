-- Inspect the real v2.69.0 importer, not XML element counts. The Node runner
-- inflates the browser-generated share code before passing the bytes here.
local json = require("dkjson")
local paths = {}
for _, path in ipairs(arg) do paths[#paths + 1] = path end
dofile("HeadlessWrapper.lua")
assert(build, "PoB headless startup failed")

local function inspect(path)
  local file = assert(io.open(path, "r"))
  local xml = file:read("*a")
  file:close()
  loadBuildFromXML(xml, "authored-export")
  assert(build.spec and build.itemsTab and build.skillsTab, "PoB failed to load " .. path)
  if __mainObject__.promptMsg then error(__mainObject__.promptMsg) end
  local specs, skillSets, itemSets, items, configSets = {}, {}, {}, {}, {}
  for _, spec in ipairs(build.treeTab.specList) do
    local nodes, starts, ascendancyNodes, sockets = {}, {}, {}, {}
    for id, node in pairs(spec.allocNodes) do
      nodes[#nodes + 1] = id
      if node.type == "ClassStart" or node.type == "AscendClassStart" then
        starts[#starts + 1] = id
      elseif node.ascendancyName then
        ascendancyNodes[#ascendancyNodes + 1] = id
      end
    end
    table.sort(nodes)
    table.sort(starts)
    table.sort(ascendancyNodes)
    for id, itemId in pairs(spec.jewels) do
      if itemId > 0 then sockets[#sockets + 1] = {nodeId = id, itemId = itemId} end
    end
    table.sort(sockets, function(a, b) return a.nodeId < b.nodeId end)
    specs[#specs + 1] = {
      title = spec.title, classId = spec.curClassId, ascendClassId = spec.curAscendClassId,
      class = spec.curClassName, ascendancy = spec.curAscendClassName, treeVersion = spec.treeVersion,
      nodes = nodes, starts = starts, ascendancyNodes = ascendancyNodes, sockets = sockets,
      classStart = spec.curClass.startNodeId, ascendancyStart = spec.curAscendClass.startNodeId,
    }
  end
  for _, id in ipairs(build.skillsTab.skillSetOrderList) do
    local set = build.skillsTab.skillSets[id]
    local groups = {}
    for _, group in ipairs(set.socketGroupList or {}) do
      local gems = {}
      for _, gem in ipairs(group.gemList or {}) do
        gems[#gems + 1] = {
          name = gem.nameSpec, level = gem.level, quality = gem.quality, gemId = gem.gemId,
          skillId = gem.skillId, supported = not not (gem.gemData or gem.grantedEffect),
          enabled = gem.enabled ~= false, skillPart = gem.skillPart,
        }
      end
      groups[#groups + 1] = { slot = group.slot, enabled = group.enabled, gems = gems }
    end
    skillSets[#skillSets + 1] = { id = id, title = set.title, groups = groups }
  end
  for _, id in ipairs(build.itemsTab.itemSetOrderList) do
    local set = build.itemsTab.itemSets[id]
    local slots = {}
    for name, entry in pairs(set) do
      if type(name) == "string" and type(entry) == "table" and (entry.selItemId or 0) > 0 then
        slots[#slots + 1] = {slot = name, itemId = entry.selItemId, active = entry.active == true}
      end
    end
    table.sort(slots, function(a, b) return a.slot < b.slot end)
    itemSets[#itemSets + 1] = { id = id, title = set.title, slots = slots }
  end
  for _, id in ipairs(build.configTab.configSetOrderList) do
    local set = build.configTab.configSets[id]
    configSets[#configSets + 1] = {id = id, title = set.title, bandit = set.input.bandit, major = set.input.pantheonMajorGod, minor = set.input.pantheonMinorGod}
  end
  for id, item in pairs(build.itemsTab.items) do
    local sockets = {}
    for _, socket in ipairs(item.sockets or {}) do
      sockets[#sockets + 1] = {color = socket.color, group = socket.group}
    end
    items[#items + 1] = {
      id = id, base = item.baseName, name = item.name, rarity = item.rarity, raw = item.raw,
      sockets = sockets,
    }
  end
  table.sort(items, function(a, b) return a.id < b.id end)
  print("POBJSON " .. json.encode({ path = path, level = build.characterLevel,
    class = build.spec.curClassName, ascendancy = build.spec.curAscendClassName,
    activeSpec = build.treeTab.activeSpec, activeSkillSet = build.skillsTab.activeSkillSetId,
    activeItemSet = build.itemsTab.activeItemSetId, activeConfigSet = build.configTab.activeConfigSetId, configSets = configSets, bandit = build.configTab.input.bandit,
    major = build.configTab.input.pantheonMajorGod, minor = build.configTab.input.pantheonMinorGod,
    specs = specs, skillSets = skillSets, itemSets = itemSets, items = items,
  }))
end

for _, path in ipairs(paths) do inspect(path) end
