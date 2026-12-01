import { all, run } from "../db/db";
import type { ChatTurn } from "./claude";

export type ChatRow = { id: number; title: string; created_at: number };

export const TITLE_MAX = 48;

export function titleFrom(text: string) {
  const line = text.trim().split("\n")[0] ?? "";
  return line.length > TITLE_MAX ? `${line.slice(0, TITLE_MAX - 1)}…` : line || "New chat";
}

export const listChats = () => all<ChatRow>("SELECT * FROM chats ORDER BY created_at DESC LIMIT 100");

export const loadTurns = (chatId: number) =>
  all<ChatTurn>("SELECT role, content FROM messages WHERE chat_id = ? ORDER BY id", [chatId]);

export const createChat = (firstMessage: string) =>
  run("INSERT INTO chats (title, created_at) VALUES (?, ?)", [titleFrom(firstMessage), Date.now()]);

export const addTurn = (chatId: number, turn: ChatTurn) =>
  run("INSERT INTO messages (chat_id, role, content, created_at) VALUES (?, ?, ?, ?)", [
    chatId,
    turn.role,
    turn.content,
    Date.now(),
  ]);

export const deleteChat = (chatId: number) => run("DELETE FROM chats WHERE id = ?", [chatId]);
