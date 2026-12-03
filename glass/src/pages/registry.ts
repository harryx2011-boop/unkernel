import { lazy, type ComponentType } from "react";
import { PAGE_META } from "./meta";
import type { PageDef, PageProps } from "./types";

/** Each component is its own chunk: the terminal boots without loading the
 *  chat, SQLite, settings or the proxy engine. */
const lazyPage = (load: () => Promise<{ default: ComponentType<PageProps> }>) => lazy(load);

const BrowserRoute = lazyPage(() => import("../browser/BrowserRoute").then((m) => ({ default: m.BrowserRoute })));
const ChatPage = lazyPage(() => import("../ai/ChatPage").then((m) => ({ default: m.ChatPage })));
const SettingsPanel = lazyPage(() => import("../settings/SettingsPanel").then((m) => ({ default: m.SettingsPanel })));

const COMPONENTS: Record<string, PageDef["component"]> = {
  browser: BrowserRoute,
  claude: ChatPage,
  settings: SettingsPanel,
};

export const PAGES: PageDef[] = PAGE_META.map((page) => ({ ...page, component: COMPONENTS[page.id] }));

export const terminalPage = PAGE_META[0].id;

export const pageById = (id: string) => PAGES.find((p) => p.id === id) ?? null;
