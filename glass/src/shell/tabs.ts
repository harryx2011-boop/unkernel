/** The tab strip: one pinned terminal, a set of open pages, and a linear history. */
export type Tabs = {
  pinned: string;
  open: string[];
  active: string;
  history: string[];
  index: number;
};

export type TabsAction =
  | { type: "visit"; page: string }
  | { type: "back" }
  | { type: "forward" }
  | { type: "close"; page: string };

export const initialTabs = (pinned: string): Tabs => ({
  pinned,
  open: [pinned],
  active: pinned,
  history: [pinned],
  index: 0,
});

/** The app opens on the Browser home; the pinned terminal stays behind it in
 *  the tab history (the shell's Back only drives the browser while it is up). */
export const startTabs = (pinned: string, first: string): Tabs => ({
  pinned,
  open: [pinned, first],
  active: first,
  history: [pinned, first],
  index: 1,
});

const opened = (tabs: Tabs, page: string): Tabs => ({
  ...tabs,
  active: page,
  open: tabs.open.includes(page) ? tabs.open : [...tabs.open, page],
});

export function tabsReducer(tabs: Tabs, action: TabsAction): Tabs {
  switch (action.type) {
    case "visit": {
      if (action.page === tabs.active) return opened(tabs, action.page);
      const history = [...tabs.history.slice(0, tabs.index + 1), action.page];
      return { ...opened(tabs, action.page), history, index: history.length - 1 };
    }
    case "back":
    case "forward": {
      const index = tabs.index + (action.type === "back" ? -1 : 1);
      if (index < 0 || index >= tabs.history.length) return tabs;
      return { ...opened(tabs, tabs.history[index]), index };
    }
    case "close": {
      if (action.page === tabs.pinned || !tabs.open.includes(action.page)) return tabs;
      const at = tabs.open.indexOf(action.page);
      const open = tabs.open.filter((id) => id !== action.page);
      return {
        ...tabs,
        open,
        active: tabs.active === action.page ? open[Math.max(0, at - 1)] : tabs.active,
      };
    }
  }
}
