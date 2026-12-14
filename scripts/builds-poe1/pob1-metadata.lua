-- Read pinned PoB1 gem and tree ID data only; never export artwork or Lua.
local p=arg[1]
local gems=dofile(p.."/src/Data/Gems.lua")
for key, gem in pairs(gems) do
  local name=gem.name:gsub(" Support$", "")
  local colour=gem.reqStr and gem.reqStr > gem.reqDex and gem.reqStr > gem.reqInt and "R" or gem.reqDex and gem.reqDex > gem.reqInt and "G" or "B"
  print(table.concat({"gem",name,key,gem.gameId or "",gem.variantId or "",gem.grantedEffectId or "",colour},"\t"))
end
local tree=dofile(p.."/src/TreeData/"..arg[2].."/tree.lua")
for i,c in ipairs(tree.classes) do
  for ai,a in ipairs(c.ascendancies) do
    print(table.concat({"asc",c.name,i-1,a.name,a.id,ai},"\t"))
  end
end
for id,n in pairs(tree.nodes) do
  if type(n)=="table" and n.isAscendancyStart then
    print(table.concat({"ascstart",n.ascendancyName,id},"\t"))
  elseif type(n)=="table" and n.classStartIndex~=nil then
    print(table.concat({"classstart",n.classStartIndex,id},"\t"))
  end
end
