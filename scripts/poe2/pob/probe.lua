-- Build-time production measurement probe. PoB is the calculation oracle;
-- this reports its output and rejects diagnostics, unknown content and unmet
-- enabled-gem attributes within the explicitly supported build-generation scope.
local json = require("dkjson")
local code = assert(io.open(arg[1], "r"))
local payload = code:read("*a")
code:close()
dofile("HeadlessWrapper.lua")

local function emit(value)
  io.write("RESULT ", json.encode(value), "\n")
end

local ok, failure = pcall(function()
  loadBuildFromXML(payload, "exported-code-round-trip")
  assert(build, "PoB2 rejected the exported build code")
  local output = assert(build.calcsTab and build.calcsTab.mainOutput, "PoB2 returned no calculation output")
  local unsupported = {}
  local errors = {}
  local supportedClasses = {
    Ranger = true, Huntress = true, Warrior = true, Mercenary = true,
    Druid = true, Witch = true, Sorceress = true, Monk = true,
  }
  local className = build.spec and build.spec.curClassName
  local treeVersion = build.spec and build.spec.treeVersion
  local spec = build.spec
  local allocatedNodeIds = {}
  local allocatedNodes = {}
  local weaponSetNodes = { [1] = {}, [2] = {} }
  for nodeId, node in pairs(spec and spec.allocNodes or {}) do
    local id = tonumber(nodeId)
    if not id then
      unsupported[#unsupported + 1] = "non-numeric allocated passive node id: " .. tostring(nodeId)
    else
      allocatedNodeIds[#allocatedNodeIds + 1] = id
      local allocMode = tonumber(node.allocMode) or 0
      allocatedNodes[#allocatedNodes + 1] = {
        id = id,
        name = tostring(node.name or ""),
        allocMode = allocMode,
      }
      if allocMode == 1 or allocMode == 2 then
        weaponSetNodes[allocMode][#weaponSetNodes[allocMode] + 1] = id
      elseif allocMode ~= 0 then
        unsupported[#unsupported + 1] = "unsupported passive allocation mode: " .. tostring(allocMode)
      end
    end
  end
  local normalPoints, ascendancyPoints, secondaryAscendancyPoints,
    jewelSockets, weaponSet1Points, weaponSet2Points = spec:CountAllocNodes()
  table.sort(allocatedNodeIds)
  table.sort(allocatedNodes, function(a, b) return a.id < b.id end)
  table.sort(weaponSetNodes[1])
  table.sort(weaponSetNodes[2])
  local classData = spec and spec.tree and spec.tree.classes and spec.tree.classes[spec.curClassId]
  local ascendancyData = classData and classData.classes and classData.classes[spec.curAscendClassId]
  if not supportedClasses[className] then
    unsupported[#unsupported + 1] = "class outside approved scope: " .. tostring(className)
  end
  if treeVersion ~= "0_5" then
    unsupported[#unsupported + 1] = "tree version outside approved scope: " .. tostring(treeVersion)
  end

  local gemRequirements = {}
  for _, group in ipairs(build.skillsTab and build.skillsTab.socketGroupList or {}) do
    for _, gem in ipairs(group.gemList or {}) do
      if gem.enabled ~= false then
        if not gem.gemData then
          unsupported[#unsupported + 1] = "unresolved enabled gem: " .. tostring(gem.nameSpec)
        else
          local grantedEffect = gem.gemData.grantedEffect
          local level = tonumber(gem.level)
          local levelData = grantedEffect and grantedEffect.levels and grantedEffect.levels[level]
          local requiredLevel = tonumber(gem.reqLevel) or (levelData and tonumber(levelData.levelRequirement))
          if not level or not requiredLevel then
            unsupported[#unsupported + 1] = "missing level requirement for enabled gem: " .. tostring(gem.nameSpec)
          elseif requiredLevel > (tonumber(build.characterLevel) or 0) then
            errors[#errors + 1] = string.format("enabled gem %s level %d requires character level %d; character is level %d",
              tostring(gem.nameSpec), level, requiredLevel, tonumber(build.characterLevel) or 0)
          end
          local compatibleSkills = {}
          local support = grantedEffect and grantedEffect.support == true
          if support then
            local supportEffect = gem.supportEffect or gem.displayEffect
            for _, activeSkill in ipairs(group.displaySkillList or {}) do
              local activeEffect = activeSkill.activeEffect
              local sourceGem = activeEffect and activeEffect.srcInstance
              if sourceGem and supportEffect and supportEffect.isSupporting and supportEffect.isSupporting[sourceGem] then
                compatibleSkills[#compatibleSkills + 1] = tostring(sourceGem.nameSpec or
                  (activeEffect.grantedEffect and activeEffect.grantedEffect.name) or "unknown skill")
              end
            end
            table.sort(compatibleSkills)
            if #(group.displaySkillList or {}) > 0 and #compatibleSkills == 0 then
              unsupported[#unsupported + 1] = string.format(
                "support %s cannot apply to any active skill in group %s",
                tostring(gem.nameSpec), tostring(group.slot or "unknown slot"))
            end
          end
          gemRequirements[#gemRequirements + 1] = {
            name = tostring(gem.nameSpec or ""),
            slot = tostring(group.slot or ""),
            level = level,
            requiredLevel = requiredLevel,
            support = support,
            compatibleSkills = compatibleSkills,
            str = tonumber(gem.reqStr) or 0,
            dex = tonumber(gem.reqDex) or 0,
            int = tonumber(gem.reqInt) or 0,
          }
        end
      end
    end
  end

  -- Additive output: existing PoE 2 consumers continue using their established
  -- fields; verification callers can inspect this optional detail array.
  local equipmentRequirements = {}
  for _, item in ipairs(build.itemsTab and build.itemsTab.items or {}) do
    local requirements = item.requirements or {}
    local requirement = {
      name = tostring(item.name or item.baseName or item.slotName or "unknown item"),
      slot = tostring(item.slotName or ""),
      level = tonumber(requirements.level) or 0,
      str = tonumber(requirements.strMod) or tonumber(requirements.str) or 0,
      dex = tonumber(requirements.dexMod) or tonumber(requirements.dex) or 0,
      int = tonumber(requirements.intMod) or tonumber(requirements.int) or 0,
    }
    if requirement.level > 0 or requirement.str > 0 or requirement.dex > 0 or requirement.int > 0 then
      equipmentRequirements[#equipmentRequirements + 1] = requirement
    end
  end

  local function checkItemLines(lines, slot)
    for _, line in ipairs(lines or {}) do
      local remainder = line.extra
      if remainder and tostring(remainder):match("%S") then
        unsupported[#unsupported + 1] = "unparsed item modifier in " .. tostring(slot) .. ": " .. tostring(remainder)
      end
    end
  end
  for _, item in ipairs(build.itemsTab and build.itemsTab.items or {}) do
    checkItemLines(item.explicitModLines, item.slotName)
    checkItemLines(item.implicitModLines, item.slotName)
  end

  local function number(value)
    value = tonumber(value)
    if value and value == value and value ~= math.huge and value ~= -math.huge then return value end
    return nil
  end
  local minion = build.calcsTab.mainEnv and build.calcsTab.mainEnv.minion
  local minionOutput = minion and minion.output
  local function dps(out)
    if not out then return 0 end
    return math.max(number(out.CombinedDPS) or 0, number(out.TotalDPS) or 0, number(out.TotalDot) or 0)
  end
  local playerDps = dps(output)
  local minionDps = dps(minionOutput)
  local measuredDps = math.max(playerDps, minionDps)
  local metrics = {
    life = number(output.Life),
    energyShield = number(output.EnergyShield),
    ehp = number(output.TotalEHP),
    physicalMaxHit = number(output.PhysicalMaximumHitTaken),
    fireResist = number(output.FireResist),
    coldResist = number(output.ColdResist),
    lightningResist = number(output.LightningResist),
    chaosResist = number(output.ChaosResist),
    strength = number(output.Str),
    dexterity = number(output.Dex),
    intelligence = number(output.Int),
    hitDps = playerDps,
    minionHitDps = minionDps > 0 and minionDps or nil,
    speed = number(output.Speed),
    spirit = number(output.Spirit),
    unreservedSpirit = number(output.SpiritUnreserved),
    manaCost = number(output.ManaCost),
    manaUnreserved = number(output.ManaUnreserved),
    manaRegen = number(output.ManaRegenRecovery),
    -- Approximate continuous-cast spend from PoB2's cost per use and cast speed.
    manaSpendRate = (number(output.ManaCost) or 0) * (number(output.Speed) or 0),
  }
  if metrics.life == nil or measuredDps <= 0 then
    errors[#errors + 1] = "PoB2 did not produce required Life and positive damage measurements"
  end
  if metrics.spirit == nil or metrics.unreservedSpirit == nil then
    errors[#errors + 1] = "PoB2 did not report available and unreserved Spirit"
  end
  if metrics.unreservedSpirit and metrics.unreservedSpirit < 0 then
    errors[#errors + 1] = "Spirit reservation exceeds available Spirit"
  end
  local attrs = {
    strength = metrics.strength or 0,
    dexterity = metrics.dexterity or 0,
    intelligence = metrics.intelligence or 0,
  }
  for _, gem in ipairs(gemRequirements) do
    for attribute, required in pairs({ strength = gem.str, dexterity = gem.dex, intelligence = gem.int }) do
      if attrs[attribute] < required then
        errors[#errors + 1] = string.format("enabled gem %s requires %d %s; character has %d",
          gem.name, required, attribute, attrs[attribute])
      end
    end
  end
  for _, item in ipairs(equipmentRequirements) do
    if item.level > (tonumber(build.characterLevel) or 0) then
      errors[#errors + 1] = string.format("equipment %s in %s requires level %d; character is level %d",
        item.name, item.slot, item.level, tonumber(build.characterLevel) or 0)
    end
    for attribute, required in pairs({ strength = item.str, dexterity = item.dex, intelligence = item.int }) do
      if attrs[attribute] < required then
        errors[#errors + 1] = string.format("equipment %s in %s requires %d %s; character has %d",
          item.name, item.slot, required, attribute, attrs[attribute])
      end
    end
  end
  emit({
    errors = errors,
    unsupportedMechanics = unsupported,
    gameVersion = "0.5.0",
    pobVersion = "v0.23.1",
    class = className,
    classId = spec and tonumber(spec.curClassId),
    classInternalId = classData and classData.integerId,
    ascendancy = spec and spec.curAscendClassName,
    ascendancyId = spec and tonumber(spec.curAscendClassId),
    ascendancyInternalId = ascendancyData and ascendancyData.internalId,
    tree = treeVersion,
    allocatedNodeIds = allocatedNodeIds,
    allocatedNodes = allocatedNodes,
    pointCounts = {
      -- `used` is PoB2's CountAllocNodes return and includes weapon-set nodes.
      -- Keep `ordinary` as global ordinary spend for existing consumers.
      ordinary = normalPoints - weaponSet1Points - weaponSet2Points,
      used = normalPoints,
      globalOrdinary = normalPoints - weaponSet1Points - weaponSet2Points,
      ascendancy = ascendancyPoints,
      secondaryAscendancy = secondaryAscendancyPoints,
      jewelSockets = jewelSockets,
      weaponSet1 = weaponSet1Points,
      weaponSet2 = weaponSet2Points,
    },
    pointModifiers = {
      extraPoints = tonumber(output.ExtraPoints) or 0,
      extraWeaponSetPoints = tonumber(output.PassivePointsToWeaponSetPoints) or 0,
      weaponSetPassivePoints = tonumber(output.WeaponSetPassivePoints) or 0,
    },
    weaponSetAssignments = {
      { weaponSet = 1, nodeIds = weaponSetNodes[1] },
      { weaponSet = 2, nodeIds = weaponSetNodes[2] },
    },
    level = tonumber(build.characterLevel),
    skill = build.calcsTab.mainEnv.player.mainSkill.activeEffect.grantedEffect.name,
    metrics = metrics,
    gemRequirements = gemRequirements,
    equipmentRequirements = equipmentRequirements,
  })
end)

if not ok then
  emit({ errors = { tostring(failure) }, unsupportedMechanics = {} })
end
