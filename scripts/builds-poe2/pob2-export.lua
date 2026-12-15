-- Headless PoB 2 helper for the authored PoE 2 guides.
--
-- The exporter needs three things the browser bundle must not: the pinned
-- Path of Building PoE 2 tree graph, its gem table, and a real import check.
-- This helper loads the pinned source through HeadlessWrapper.lua and prints
-- one JSON line so the Node driver never has to parse Lua.
--
-- Usage (from the pinned PoB 2 `src` directory):
--   luajit scripts/builds-poe2/pob2-export.lua tree
--   luajit scripts/builds-poe2/pob2-export.lua gems
--   luajit scripts/builds-poe2/pob2-export.lua verify /path/to/build.xml

local json = require("dkjson")

local mode = arg[1]
if not mode then error("expected tree, gems or verify") end

if mode == "tree" then
	dofile("HeadlessWrapper.lua")
	local nodes = {}
	for id, node in pairs(build.spec.nodes) do
		local links = {}
		for _, other in ipairs(node.linked) do links[#links + 1] = other.id end
		table.sort(links)
		nodes[id] = {
			name = node.name,
			type = node.type,
			ascendancyName = node.ascendancyName,
			links = links,
		}
	end
	local classes = {}
	for classId, class in pairs(build.spec.tree.classes) do
		local ascendancies = {}
		for ascendClassId, ascendancy in pairs(class.classes or {}) do
			if type(ascendancy) == "table" and ascendancy.name and ascendancy.name ~= "" then
				ascendancies[ascendancy.name] = {
					ascendClassId = ascendClassId,
					startNodeId = ascendancy.startNodeId,
					internalId = ascendancy.internalId,
				}
			end
		end
		classes[class.name] = {
			classId = classId,
			integerId = class.integerId,
			startNodeId = class.startNodeId,
			ascendancies = ascendancies,
		}
	end
	local bases, uniques = {}, {}
	for name, list in pairs(data.itemBasesByName) do
		local base = { type = list[1].type }
		if type(list[1].implicit) == "string" and list[1].implicit ~= "" then
			base.implicit = list[1].implicit
		end
		bases[name] = base
	end
	for _, list in pairs(data.uniques) do
		for _, raw in ipairs(list) do
			if type(raw) == "string" then
				local name, base = raw:match("^%s*([^\n]+)\n([^\n]+)")
				if name and bases[base] then uniques[name] = base end
			end
		end
	end
	print("POBJSON " .. json.encode({ classes = classes, nodes = nodes, bases = bases, uniques = uniques }))
	return
end

if mode == "gems" then
	-- Load the pinned runtime so each gem record also carries its per-level
	-- character requirements and exact gameId used by PoB2 imports.
	dofile("HeadlessWrapper.lua")
	local byName = {}
	for id, gem in pairs(data.gems) do
		local name = gem.name
		if name then
			local levelRequirements = {}
			local naturalMaxLevel = gem.naturalMaxLevel or 1
			local levels = gem.grantedEffect and gem.grantedEffect.levels
			if levels then
				for level = 1, naturalMaxLevel do
					local entry = levels[level]
					if type(entry) == "table" then
						levelRequirements[level] = entry.levelRequirement or entry[1] or 0
					else
						levelRequirements[level] = 0
					end
				end
			end
			byName[name] = byName[name] or {}
			byName[name][#byName[name] + 1] = {
				id = id,
				gameId = gem.gameId or id,
				name = name,
				variantId = gem.variantId,
				skillId = gem.grantedEffectId,
				baseTypeName = gem.baseTypeName,
				support = gem.tags and gem.tags.support or false,
				meta = gem.tags and gem.tags.meta or false,
				gemType = gem.gemType,
				naturalMaxLevel = gem.naturalMaxLevel,
				levelRequirements = levelRequirements,
			}
		end
	end
	for name, records in pairs(byName) do
		table.sort(records, function(a, b) return a.id < b.id end)
	end
	print("POBJSON " .. json.encode(byName))
	return
end

if mode == "verify" then
	local path = assert(arg[2], "verify needs an XML path")
	dofile("HeadlessWrapper.lua")
	local file = assert(io.open(path, "r"))
	local xml = file:read("*a")
	file:close()
	loadBuildFromXML(xml, "authored-export")
	if not build or not build.spec or not build.spec.curClassName then
		error("PoB 2 did not load the build")
	end
	local function specSummary(spec)
		local nodes = {}
		for id in pairs(spec.allocNodes) do nodes[#nodes + 1] = id end
		table.sort(nodes)
		return {
			title = spec.title,
			class = spec.curClassName,
			ascendancy = spec.curAscendClassName,
			nodes = nodes,
		}
	end
	local function groupSummary(socketGroupList)
		local groups = {}
		for _, group in ipairs(socketGroupList) do
			local names = {}
			for _, gem in ipairs(group.gemList) do names[#names + 1] = gem.nameSpec end
			groups[#groups + 1] = { slot = group.slot, gems = names }
		end
		return groups
	end
	local itemSets = {}
	for _, id in ipairs(build.itemsTab.itemSetOrderList) do
		local slots = {}
		for slot, entry in pairs(build.itemsTab.itemSets[id]) do
			if type(entry) == "table" and entry.selItemId and entry.selItemId > 0 then
				local item = build.itemsTab.items[entry.selItemId]
				slots[slot] = item and item.baseName or false
			end
		end
		itemSets[#itemSets + 1] = { id = id, slots = slots }
	end
	local specs = {}
	for _, spec in ipairs(build.treeTab.specList) do
		specs[#specs + 1] = specSummary(spec)
	end
	local skillSets = {}
	for _, id in ipairs(build.skillsTab.skillSetOrderList) do
		local skillSet = build.skillsTab.skillSets[id]
		skillSets[#skillSets + 1] = {
			id = id,
			title = skillSet.title,
			groups = groupSummary(skillSet.socketGroupList),
		}
	end
	print("POBJSON " .. json.encode({
		class = build.spec.curClassName,
		ascendancy = build.spec.curAscendClassName,
		level = build.characterLevel,
		activeSpec = build.treeTab.activeSpec,
		activeSkillSet = build.skillsTab.activeSkillSetId,
        activeItemSet = build.itemsTab.activeItemSetId,
        itemSets = itemSets,
		nodes = specSummary(build.spec).nodes,
		groups = groupSummary(build.skillsTab.socketGroupList),
		specs = specs,
		skillSets = skillSets,
	}))
	return
end

error("unknown mode " .. tostring(mode))
