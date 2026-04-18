const db = require("../db");
const { getTrackDuration } = require("./lastfm-track");

const FALLBACK_SECONDS = 180;

async function ensureTrackDuration(artist, track) {
  const row = await db.queryOne(`
    SELECT track_duration
    FROM scrobbles
    WHERE artist = $1 AND track = $2
      AND track_duration IS NOT NULL
    LIMIT 1
  `, [artist, track]);

  if (row?.track_duration) {
    return row.track_duration;
  }

  const duration = await getTrackDuration(artist, track);

  const finalDuration = duration || FALLBACK_SECONDS;

  await db.execute(`
    UPDATE scrobbles
    SET track_duration = $1
    WHERE artist = $2 AND track = $3
  `, [finalDuration, artist, track]);

  return finalDuration;
}

module.exports = { ensureTrackDuration };
