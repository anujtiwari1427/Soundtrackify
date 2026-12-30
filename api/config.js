module.exports = (_, res) =>
  res.json({ client: process.env.SPOTIFY_CLIENT_ID || "" });
