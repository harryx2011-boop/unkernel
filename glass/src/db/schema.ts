export const SCHEMA = `
CREATE TABLE IF NOT EXISTS chats (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY,
  chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS bandit (
  level INTEGER PRIMARY KEY,
  password TEXT NOT NULL DEFAULT '',
  solved_at INTEGER
);
CREATE TABLE IF NOT EXISTS hosts (
  id INTEGER PRIMARY KEY,
  label TEXT NOT NULL,
  host TEXT NOT NULL,
  port INTEGER NOT NULL DEFAULT 22,
  user TEXT NOT NULL
);
`;

export const EXPORT_TABLES = ["chats", "messages", "bandit", "hosts"] as const;

export const COLUMNS: Record<(typeof EXPORT_TABLES)[number], readonly string[]> = {
  chats: ["id", "title", "created_at"],
  messages: ["id", "chat_id", "role", "content", "created_at"],
  bandit: ["level", "password", "solved_at"],
  hosts: ["id", "label", "host", "port", "user"],
};
