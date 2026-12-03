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
`;

export const EXPORT_TABLES = ["chats", "messages"] as const;

export const COLUMNS: Record<(typeof EXPORT_TABLES)[number], readonly string[]> = {
  chats: ["id", "title", "created_at"],
  messages: ["id", "chat_id", "role", "content", "created_at"],
};
