import { Flag, MessageSquare, Server, Settings } from "lucide-react";
import { BanditPanel } from "../bandit/BanditPanel";
import { ChatPanel } from "../ai/ChatPanel";
import { HostsPanel } from "../hosts/HostsPanel";
import { SettingsPanel } from "../settings/SettingsPanel";
import type { PanelDef } from "./types";

export const PANELS: PanelDef[] = [
  { id: "claude", label: "Claude", icon: MessageSquare, shortcut: "Alt+1", component: ChatPanel },
  { id: "bandit", label: "Bandit", icon: Flag, shortcut: "Alt+2", component: BanditPanel },
  { id: "hosts", label: "SSH hosts", icon: Server, shortcut: "Alt+3", component: HostsPanel },
  { id: "settings", label: "Settings", icon: Settings, shortcut: "Alt+4", component: SettingsPanel },
];

export const panelById = (id: string | null) => PANELS.find((p) => p.id === id) ?? null;
