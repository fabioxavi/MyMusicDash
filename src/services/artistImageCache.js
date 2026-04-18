const db = require("../db");
const { fetchArtistImage } = require("./deezerArtistImage"); 

async function ensureArtistImage(artist) {
  const cached = await db.queryOne(`
    SELECT artist_image
    FROM artists
    WHERE artist = $1
  `, [artist]);

  if (cached?.artist_image) {
    return cached.artist_image;
  }

  const image = await fetchArtistImage(artist);

  if (!image) {
    return null;
  }

  await db.query(`
    INSERT INTO artists (artist, artist_image)
    VALUES ($1, $2)
    ON CONFLICT (artist) DO UPDATE SET artist_image = $2
  `, [artist, image]);

  return image;
}

module.exports = { ensureArtistImage };
