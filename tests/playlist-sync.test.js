const { test } = require("node:test");
const assert = require("node:assert/strict");
const sync = require("../public/playlist-sync");
const uri = (i) => "spotify:track:" + i;
function server(length = 0) {
  const rows = Array.from({ length }, (_, i) => ({ item: { uri: uri(i) } }));
  const writes = [];
  return {
    rows,
    writes,
    async request(path, body) {
      if (body) {
        assert.equal(path, "playlists/example/items");
        writes.push(body.uris);
        rows.push(...body.uris.map((uri) => ({ item: { uri } })));
        return { snapshot_id: "ack" };
      }
      const offset = Number(
        new URLSearchParams(path.split("?")[1]).get("offset"),
      );
      return {
        items: rows.slice(offset, offset + 50),
        offset,
        total: rows.length,
      };
    },
  };
}
test("Check reads multiple pages, including legacy and relinked tracks, without writes", async () => {
  const s = server(55);
  s.rows.push(null, { track: { linked_from: { uri: uri(85) } } });
  const r = await sync(s.request, "example", [uri(54), uri(85), uri(99)], {
    checkOnly: true,
  });
  assert.equal(r.existing, 2);
  assert.equal(s.writes.length, 0);
});
test("Only missing tracks are added, checked in batches and not repeated", async () => {
  const s = server(5);
  const tracks = Array.from({ length: 108 }, (_, i) => uri(i));
  const r = await sync(s.request, "example", [...tracks, uri(105)]);
  assert.deepEqual(r, { added: 103, existing: 5, total: 108 });
  assert.deepEqual(
    s.writes.map((w) => w.length),
    [100, 3],
  );
  assert.equal((await sync(s.request, "example", tracks)).added, 0);
  assert.equal(s.writes.length, 2);
});
test("A successful POST with the wrong track never shows verified or repeats a write", async () => {
  let writes = 0;
  const request = async (path, data) => {
    if (data) {
      writes++;
      return { snapshot_id: "ok" };
    }
    return { items: [{ item: { uri: uri(9) } }], total: 1 };
  };
  await assert.rejects(
    sync(request, "example", [uri(1)], { fresh: true }),
    /hasn’t confirmed/,
  );
  assert.equal(writes, 1);
});
test("Delayed readback succeeds without duplicate writes", async () => {
  let reads = 0,
    writes = 0;
  const request = async (path, data) => {
    if (data) {
      writes++;
      return {};
    }
    return ++reads === 1
      ? { items: [], total: 0 }
      : { items: [{ item: { uri: uri(1) } }], total: 1 };
  };
  assert.equal(
    (await sync(request, "example", [uri(1)], { fresh: true })).added,
    1,
  );
  assert.equal(writes, 1);
});
test("Read permission errors prevent writes", async () => {
  let writes = 0;
  await assert.rejects(
    sync(
      async (path, data) => {
        if (data) writes++;
        throw Error("denied");
      },
      "example",
      [uri(1)],
    ),
    /denied/,
  );
  assert.equal(writes, 0);
});
test("Partial failures report the verified count", async () => {
  const s = server();
  await assert.rejects(
    sync(
      (path, data) => {
        if (data && s.writes.length) throw Error("rate limited");
        return s.request(path, data);
      },
      "example",
      Array.from({ length: 101 }, (_, i) => uri(i)),
      { fresh: true },
    ),
    /100 verified/,
  );
});
