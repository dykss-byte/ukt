-- SQL Schema for Login Dashboard
-- Run this after creating the database

CREATE TABLE IF NOT EXISTS users (
  id        SERIAL PRIMARY KEY,
  username  VARCHAR(100) UNIQUE NOT NULL,
  password  TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
