module.exports = async (req, res) => {
  const q = String(req.query.q || "")
    .trim()
    .slice(0, 90);
  if (!q) return res.json([]);
  const key = process.env.TMDB_READ_TOKEN;
  const url = key
    ? "https://api.themoviedb.org/3/search/movie?query="
    : "https://itunes.apple.com/search?country=US&media=movie&entity=movie&limit=12&term=";
  try {
    const response = await fetch(url + encodeURIComponent(q), {
      headers: key ? { Authorization: "Bearer " + key } : {},
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    res.setHeader("Cache-Control", "public, s-maxage=86400");
    res.json(
      data.results
        .slice(0, 12)
        .map((m) => ({
          title: m.title || m.trackName,
          year: (m.release_date || m.releaseDate || "").slice(0, 4),
          img: m.poster_path
            ? "https://image.tmdb.org/t/p/w500" + m.poster_path
            : m.artworkUrl100?.replace("100x100bb", "400x600bb") || "",
        }))
        .filter((m) => m.title),
    );
  } catch {
    res.status(502).json([]);
  }
};
