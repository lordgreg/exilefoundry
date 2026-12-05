#!/bin/sh
set -eu

script_dir=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
repo_root=$(CDPATH= cd -- "$script_dir/../../.." && pwd)
contract="$script_dir/contract.json"
cache="$repo_root/.cache/poe2-spike"
upstream="$cache/upstream"
image="exilefoundry-pob2-qualification:alpine-3.18-luajit-2.1.1767980792-lua-utf8-0.3.0"

fail() { printf '%s\n' "ERROR: $*" >&2; exit 1; }
json_value() {
  node -e 'const c=require(process.argv[1]); console.log(process.argv[2].split(".").reduce((v,k)=>v[k],c))' "$contract" "$1"
}

node_version=$(node --version)
[ "$node_version" = "v$(json_value runtime.node)" ] || fail "host Node must be $(json_value runtime.node); found $node_version"

mkdir -p "$cache"
if [ ! -e "$upstream" ]; then
  git clone "$(json_value repository)" "$upstream"
  git -C "$upstream" checkout --detach "$(json_value commit)"
fi
[ -d "$upstream/.git" ] || fail "$upstream exists but is not a git checkout; refusing to overwrite it"
actual_head=$(git -C "$upstream" rev-parse HEAD) || fail "cannot read source checkout at $upstream"
[ "$actual_head" = "$(json_value commit)" ] || fail "source checkout is $actual_head, expected $(json_value commit); refusing to overwrite it"
[ -z "$(git -C "$upstream" status --porcelain --untracked-files=all)" ] || fail "source checkout is dirty; clean it manually before qualification"

docker build --pull --tag "$image" --file "$script_dir/Dockerfile" "$script_dir"

runtime=$(docker run --rm --network none "$image" -e 'local u=require("lua-utf8"); io.write(jit.version, "\n", u.version)')
printf 'Docker image: %s\nHost Node: %s\nDocker runtime:\n%s\n' "$image" "$node_version" "$runtime"
printf '%s\n' "$runtime" | grep -Fx 'LuaJIT 2.1.1767980792' >/dev/null || fail "LuaJIT runtime version mismatch"
printf '%s\n' "$runtime" | grep -Fx '0.3.0' >/dev/null || fail "lua-utf8 runtime version mismatch"

tmp_root=${TMPDIR:-/tmp/opencode}
mkdir -p "$tmp_root"
wrapper_dir=$(mktemp -d "$tmp_root/pob2-luajit.XXXXXX")
wrapper="$wrapper_dir/luajit"
cleanup() { rm -rf "$wrapper_dir"; }
trap cleanup EXIT HUP INT TERM
cat >"$wrapper" <<'WRAPPER'
#!/bin/sh
set -eu
repo=${POB2_REPO_ROOT:?POB2_REPO_ROOT is required}
exec docker run --rm --network none \
  --security-opt label=disable \
  --mount "type=bind,src=$repo,dst=$repo" \
  --mount "type=bind,src=$repo/.cache/poe2-spike/upstream,dst=$repo/.cache/poe2-spike/upstream,readonly" \
  --workdir "$repo/.cache/poe2-spike/upstream/src" \
  --env LUA_PATH='./?.lua;../runtime/lua/?.lua;../runtime/lua/?/init.lua;/usr/local/share/lua/5.1/?.lua;/usr/local/share/lua/5.1/?/init.lua;;' \
  --env LUA_CPATH='/usr/local/lib/lua/5.1/?.so;;' \
  --env POB2_LUA_UTF8_DIR=/usr/local/lib/lua/5.1 \
  --env POB2_SOURCE="$repo/.cache/poe2-spike/upstream" \
  --env POB2_SPIKE="$repo/scripts/spikes/pob2" \
  exilefoundry-pob2-qualification:alpine-3.18-luajit-2.1.1767980792-lua-utf8-0.3.0 "$@"
WRAPPER
chmod +x "$wrapper"

# Harness paths are absolute host paths; pass them through to the container mount.
printf 'Command: PATH=%s:$PATH POB2_LUA_UTF8_DIR=/usr/local/lib/lua/5.1 node %s/run.mjs\n' "$wrapper_dir" "$script_dir"
if [ "$#" -gt 0 ]; then
  POB2_REPO_ROOT="$repo_root" POB2_SOURCE="$upstream" POB2_LUA_UTF8_DIR=/usr/local/lib/lua/5.1 \
    PATH="$wrapper_dir:$PATH" "$@"
  exit $?
fi
POB2_LUA_UTF8_DIR=/usr/local/lib/lua/5.1 \
  POB2_REPO_ROOT="$repo_root" POB2_SOURCE="$upstream" PATH="$wrapper_dir:$PATH" node "$script_dir/run.mjs"
