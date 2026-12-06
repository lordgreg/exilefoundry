-- Runs inside the pinned Path of Building checkout (its `src/` directory).
--
--   BUILD_SPEC=/path/spec.json luajit /path/verify.lua   one request (scripted use)
--   luajit /path/verify.lua                              server on stdin/stdout
--
-- PoB takes ~1.6 s to boot (HeadlessWrapper) and ~0.3 s to measure a build, so
-- spawning it per measurement spends most of its life starting up. In server
-- mode this process boots once and answers one line per request:
--
--   <spec path>\t<xml output path, or ->
--
-- with `RESULT {json}` or `ERROR <message>` on stdout. `verify-build.lua` is
-- dofile'd per request, so its tables are fresh every time; only read-only data
-- (tree, gems, unique text) is cached across requests.
--
-- Not shipped to the browser: this is a CI/dev oracle.

dofile("HeadlessWrapper.lua")

local dkjson = require("dkjson")

local source = debug.getinfo(1, "S").source
local scriptPath = source:sub(1, 1) == "@" and source:sub(2) or source
local bodyPath = (scriptPath:match("^(.*[/\\])") or "") .. "verify-build.lua"

VERIFY_TREE_CACHE = {}
VERIFY_UNIQUE_CACHE = {}

local function request(specPath, xmlPath)
  VERIFY_SPEC = specPath
  VERIFY_XML_OUT = xmlPath
  local ok, result = pcall(dofile, bodyPath)
  VERIFY_SPEC, VERIFY_XML_OUT = nil, nil
  if not ok then return nil, tostring(result) end
  return result
end

local single = os.getenv("BUILD_SPEC")
if single then
  local result, err = request(single, os.getenv("BUILD_XML_OUT"))
  if not result then
    io.stderr:write(tostring(err) .. "\n")
    os.exit(1)
  end
  print("RESULT " .. dkjson.encode(result))
  return
end

for line in io.lines() do
  local specPath, xmlPath = line:match("^(.-)\t(.*)$")
  if specPath and specPath ~= "" then
    if xmlPath == "" or xmlPath == "-" then xmlPath = nil end
    local result, err = request(specPath, xmlPath)
    if result then
      print("RESULT " .. dkjson.encode(result))
    else
      -- One bad spec must not end the server: the driver decides what to do and
      -- the next request still gets a process that is already warm.
      print("ERROR " .. tostring(err):gsub("[\r\n]+", " "))
    end
    io.stdout:flush()
  end
end
