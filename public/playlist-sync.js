"use strict";

// Read Spotify's catalogue identifiers only. Never send local audio or account data elsewhere.
async function syncPlaylist(
  request,
  id,
  uris,
  { checkOnly = false, fresh = false, progress = () => {} } = {},
) {
  if (
    !id ||
    !uris.length ||
    uris.some((uri) => !/^spotify:track:[A-Za-z0-9]+$/.test(uri))
  )
    throw new Error("Choose a Spotify track and playlist first.");
  const endpoint = "playlists/" + encodeURIComponent(id) + "/items";
  const selected = [...new Set(uris)];
  async function scan(wanted, offset = 0) {
    const missing = new Set(wanted);
    let total = offset;
    for (;;) {
      const page = await request(endpoint + "?limit=50&offset=" + offset);
      if (
        !Array.isArray(page?.items) ||
        !Number.isInteger(page.total) ||
        (page.offset != null && page.offset !== offset)
      )
        throw new Error("Spotify returned an incomplete playlist.");
      total = page.total;
      for (const entry of page.items) {
        const track = entry?.item ?? entry?.track;
        if (!track || track.is_local) continue;
        missing.delete(track.uri);
        missing.delete(track.linked_from?.uri);
        if (track.id) missing.delete("spotify:track:" + track.id);
      }
      offset += page.items.length;
      if (!missing.size || offset >= total) break;
      if (!page.items.length)
        throw new Error("Could not read the whole Spotify playlist.");
    }
    return { missing: [...missing], total };
  }
  progress("Checking Spotify…");
  const initial =
    fresh && !checkOnly
      ? { missing: selected, total: 0 }
      : await scan(selected);
  const existing = selected.length - initial.missing.length;
  if (checkOnly || !initial.missing.length)
    return { existing, added: 0, total: selected.length };
  let added = 0;
  for (let i = 0; i < initial.missing.length; i += 100) {
    const batch = initial.missing.slice(i, i + 100);
    progress("Saving to Spotify…");
    try {
      await request(endpoint, { uris: batch });
      progress("Verifying tracks with Spotify…");
      // Spotify appends without a position. Retry only reads if changes are still propagating.
      for (const delay of [0, 500, 1500]) {
        if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
        const result = await scan(batch, initial.total + added);
        if (!result.missing.length) break;
        if (delay === 1500)
          throw new Error("Spotify hasn’t confirmed all the tracks yet.");
      }
      added += batch.length;
    } catch (error) {
      throw new Error(
        (added ? added + " verified before the interruption. " : "") +
          error.message +
          " Use Check before trying again.",
      );
    }
  }
  return { existing, added, total: selected.length };
}
if (typeof module !== "undefined") module.exports = syncPlaylist;
