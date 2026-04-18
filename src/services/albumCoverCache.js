const { getAlbumImage } = require("./lastfm-album");
const { getDeezerAlbumImage } = require("./deezer-album");
const db = require("../db");

async function ensureAlbumCover(artist, album) {

  const row = await db.queryOne(`
    SELECT album_image
    FROM scrobbles
    WHERE artist = $1 AND album = $2
      AND album_image IS NOT NULL
    LIMIT 1
  `, [artist, album]);

  if (row?.album_image) {
    return row.album_image;
  }

  let image = null;

  image = await getAlbumImage(artist, album);

  if (!image) {
    image = await getDeezerAlbumImage(artist, album);
  }

  if (!image) {
    return null;
  }

  await db.execute(`
    UPDATE scrobbles
    SET album_image = $1
    WHERE artist = $2 AND album = $3
  `, [image, artist, album]);

  return image;
}

module.exports = { ensureAlbumCover };
