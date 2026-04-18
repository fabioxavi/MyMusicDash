const db = require("../db");
const fastCsv = require("fast-csv");
const { Readable } = require("stream");

// Import scrobble from CSV File
// we receive a buffer and a response object, so we can read the csv file buffer
async function importScrobbleCSV(buffer, res) {
  try {
    const stream = Readable.from(buffer.toString());
    const rows = [];

    await new Promise((resolve, reject) => {
      stream
        .pipe(fastCsv.parse({ headers: true, ignoreEmpty: true }))
        .on("error", (err) => {
          reject(err);
        })
        .on("data", (row) => {
          rows.push(row);
        })
        .on("end", () => {
          resolve();
        });
    });

    // Insert rows using transaction
    await db.transaction(async (client) => {
      for (const row of rows) {
        await client.query(`
          INSERT INTO scrobbles (artist, track, album, album_image, played_at)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (artist, track, played_at) DO NOTHING
        `, [
          row.artist,
          row.track,
          row.album || null,
          row.album_image || null,
          Number(row.played_at)
        ]);
      }
    });

    res.json({ imported: rows.length });

  } catch (err) {
    console.error(err);
    if (err.message === 'Invalid CSV') {
      res.status(400).json({ error: "Invalid CSV" });
    } else {
      res.status(500).json({ error: "Internal server error" });
    }
  }
}

module.exports = { importScrobbleCSV };
