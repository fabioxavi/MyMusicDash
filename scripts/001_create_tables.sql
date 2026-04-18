-- PostgreSQL Migration Script for MyMusicDash
-- Run this script on your PostgreSQL database to create the necessary tables

-- Scrobbles table
CREATE TABLE IF NOT EXISTS scrobbles (
    id SERIAL PRIMARY KEY,
    artist TEXT NOT NULL,
    track TEXT NOT NULL,
    track_duration INTEGER,
    album TEXT,
    album_image TEXT,
    played_at INTEGER NOT NULL,
    UNIQUE(artist, track, played_at)
);

-- Artists table for caching artist images
CREATE TABLE IF NOT EXISTS artists (
    artist TEXT PRIMARY KEY,
    artist_image TEXT,
    updated_at INTEGER
);

-- Indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_scrobbles_played_at ON scrobbles(played_at);
CREATE INDEX IF NOT EXISTS idx_scrobbles_artist ON scrobbles(artist);
CREATE INDEX IF NOT EXISTS idx_scrobbles_album ON scrobbles(album);
CREATE INDEX IF NOT EXISTS idx_scrobbles_artist_album ON scrobbles(artist, album);
CREATE INDEX IF NOT EXISTS idx_scrobbles_artist_track ON scrobbles(artist, track);
