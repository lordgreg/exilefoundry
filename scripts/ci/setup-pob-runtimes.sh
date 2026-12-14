#!/usr/bin/env bash
# Install the pinned headless interpreters and checkouts for the PoB import
# oracles. The repository pin is read from the generated browser metadata;
# the import scripts independently verify the expected source revision.
set -euo pipefail

mode="${1:-both}"
case "$mode" in
  poe1|poe2|both) ;;
  *) echo "Usage: $0 [poe1|poe2|both]" >&2; exit 1 ;;
esac
cd "$(git rev-parse --show-toplevel)"

fetch_pin() {
  local repository="$1" revision="$2" target="$3" tag="${4:-}"
  [[ "$revision" =~ ^[0-9a-f]{40}$ ]]
  if [ ! -d "$target/.git" ]; then
    mkdir -p "$target"
    git -C "$target" init
    git -C "$target" remote add origin "$repository"
  fi
  test "$(git -C "$target" remote get-url origin)" = "$repository"
  test -z "$(git -C "$target" status --porcelain --untracked-files=no)"
  if [ -n "$tag" ]; then
    if ! git -C "$target" rev-parse --verify "refs/tags/$tag^{commit}" >/dev/null 2>&1; then
      git -C "$target" fetch --depth 1 origin "refs/tags/$tag:refs/tags/$tag"
    fi
    test "$(git -C "$target" rev-parse "refs/tags/$tag^{commit}")" = "$revision"
  fi
  if ! git -C "$target" cat-file -e "$revision^{commit}" 2>/dev/null; then
    git -C "$target" fetch --no-tags --depth 1 origin "$revision"
  fi
  git -C "$target" checkout --detach "$revision"
  test "$(git -C "$target" rev-parse HEAD)" = "$revision"
}

# Native dependencies pinned to the same commits as the original PoB1 CI.
fetch_pin https://github.com/LuaJIT/LuaJIT.git 2460b3ff93a1c955de3d62cfc825de7d68dc272e .cache/pob1-runtime/luajit
fetch_pin https://github.com/starwing/luautf8.git a845c5b7f89995b7e1f10e34608fd2fa37ea9d87 .cache/pob1-runtime/utf8
make -C .cache/pob1-runtime/luajit -j2
gcc -O2 -shared -fPIC -I.cache/pob1-runtime/luajit/src \
  .cache/pob1-runtime/utf8/lutf8lib.c -o .cache/pob1-runtime/utf8/lua-utf8.so

if [ "$mode" != poe2 ]; then
  read -r pob_ref pob_sha < <(node -p "(({ref,commit}) => ref + ' ' + commit)(require('./src/core/builds/pob1-metadata.json'))")
  fetch_pin https://github.com/PathOfBuildingCommunity/PathOfBuilding.git "$pob_sha" .cache/pob "$pob_ref"
fi
if [ "$mode" != poe1 ]; then
  read -r pob_ref pob_sha < <(node -p "(({ref,commit}) => ref + ' ' + commit)(require('./src/generated/poe2/pob2-metadata.json'))")
  fetch_pin https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2.git "$pob_sha" .cache/poe2-spike/upstream "$pob_ref"
fi
