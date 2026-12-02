import { Flag, MessageSquare, Server, Settings, Terminal } from "lucide-react";
import { ChatPage } from "../ai/ChatPage";
import { BanditPanel } from "../bandit/BanditPanel";
import { HostsPanel } from "../hosts/HostsPanel";
import { SettingsPanel } from "../settings/SettingsPanel";
import type { PageDef } from "./types";

export const PAGES: PageDef[] = [
  { id: "terminal", label: "Terminal", icon: Terminal },
  { id: "claude", label: "Claude", icon: MessageSquare, component: ChatPage },
  { id: "bandit", label: "Bandit", icon: Flag, component: BanditPanel },
  { id: "hosts", label: "SSH hosts", icon: Server, component: HostsPanel },
  { id: "settings", label: "Settings", icon: Settings, component: SettingsPanel },
];

export const terminalPage = PAGES[0].id;

export const pageById = (id: string) => PAGES.find((p) => p.id === id) ?? null;
