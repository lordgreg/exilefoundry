FROM alpine:3.18@sha256:fd032399cd767f310a1d1274e81cab9f0fd8a49b3589eba2c3420228cd45b6a7

# The v0.23.1 upstream image uses Lua 5.1.5, LuaJIT 2460b3f and lua-utf8
# 0.1.6. Qualification intentionally uses the contract's newer pinned runtime.
ARG LUAJIT_COMMIT=707c12bf00dafdfd3899b1a6c36435dbbf6c7022
ARG LUA_UTF8_VERSION=0.3.0

RUN apk add --no-cache ca-certificates git build-base cmake readline-dev ncurses-dev \
    lua5.1 lua5.1-dev luarocks
RUN git clone https://github.com/LuaJIT/LuaJIT.git /tmp/luajit \
    && cd /tmp/luajit \
    && git checkout --detach "${LUAJIT_COMMIT}" \
    && test "$(git rev-parse HEAD)" = "${LUAJIT_COMMIT}" \
    && make -j"$(getconf _NPROCESSORS_ONLN)" \
    && make install PREFIX=/usr/local \
    && rm -rf /tmp/luajit
RUN luarocks-5.1 install luautf8 "${LUA_UTF8_VERSION}" \
    && luarocks-5.1 show luautf8 "${LUA_UTF8_VERSION}" >/dev/null

ENV LUA_PATH="/usr/local/share/lua/5.1/?.lua;/usr/local/share/lua/5.1/?/init.lua;;" \
    LUA_CPATH="/usr/local/lib/lua/5.1/?.so;;"
RUN luajit -v 2>&1 | grep -F 'LuaJIT 2.1.1767980792' \
    && luajit -e 'local u=require("lua-utf8"); assert(u.version == "0.3.0", tostring(u.version))'
ENTRYPOINT ["luajit"]
