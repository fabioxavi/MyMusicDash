require("dotenv").config();
const axios = require("axios");
const db = require("./db");
const { fetchWithRetry } = require("./utils/fetchRetry");
const { sanitizeAxiosConfig, sanitizeError } = require("./utils/sanitizeAxios");

const CONFIG = {
  API_URL: "https://ws.audioscrobbler.com/2.0/",
  REQUEST_DELAY: 300,
  PER_PAGE: 200
};

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function insertScrobble(artist, track, album, playedAt) {
  await db.query(`
    INSERT INTO scrobbles (artist, track, album, played_at)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (artist, track, played_at) DO NOTHING
  `, [artist, track, album, playedAt]);
}

async function getLastPlayedAt() {
  const row = await db.queryOne(`SELECT MAX(played_at) as last FROM scrobbles`);
  return row?.last || 0;
}

async function runSyncTransaction(tracks) {
  let count = 0;
  
  await db.transaction(async (client) => {
    for (const track of tracks) {
      if (!track.date) continue;

      const result = await client.query(`
        INSERT INTO scrobbles (artist, track, album, played_at)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (artist, track, played_at) DO NOTHING
      `, [
        track.artist["#text"],
        track.name,
        track.album["#text"] || null,
        Number(track.date.uts)
      ]);

      if (result.rowCount > 0) count++;
    }
  });
  
  return count;
}

async function fetchLastfmPage(page) {
  try {
    const response = await fetchWithRetry(() =>
      axios.get(CONFIG.API_URL, {
        timeout: 10000,
        params: {
          method: "user.getrecenttracks",
          user: process.env.LASTFM_USERNAME,
          api_key: process.env.LASTFM_API_KEY,
          format: "json",
          limit: CONFIG.PER_PAGE,
          page
        }
      })
    );

    const data = response.data;

    if (data.error) {
      throw new Error(`[Last.fm] ${data.message}`);
    }

    return data.recenttracks;

  } catch (err) {
    console.error(
      "[Last.fm sync error]",
      sanitizeError(err)
    );
    throw err;
  }
}

async function getTotalPages() {
  const data = await fetchLastfmPage(1);
  const totalPages = parseInt(data["@attr"]?.totalPages || 1);
  return totalPages;
}


async function sync(options = {}) {
  const isFullSync = options.full === true;

  console.log(
    isFullSync
      ? "Starting FULL sync with Last.fm..."
      : "Starting incremental sync with Last.fm..."
  );

  const lastPlayedAt = isFullSync ? 0 : await getLastPlayedAt();

  // Get total pages
  const totalPages = await getTotalPages();

  let page = 1;
  let shouldStop = false;
  let totalInserted = 0;

  while (!shouldStop) {
    const data = await fetchLastfmPage(page);
    const tracks = data.track || [];

    if (!tracks.length) {
      break;
    }

    const newTracks = [];

    for (const track of tracks) {
      if (!track.date) continue;
      const playedAt = Number(track.date.uts);
      if (!isFullSync && playedAt <= lastPlayedAt) {
        shouldStop = true;
        break;
      }
      newTracks.push(track);
    }

    const inserted = await runSyncTransaction(newTracks);
    totalInserted += inserted;

    // Show progress every 10 pages
    if (page % 10 === 0 || page === totalPages) {
      const percent = Math.round((page / totalPages) * 100);
      console.log(`[${page}/${totalPages}] ${percent}%`);
    }

    page++;

    await sleep(CONFIG.REQUEST_DELAY);
  }

  console.log(`Sync finished - Total new scrobbles: ${totalInserted}`);
}

module.exports = { sync };
