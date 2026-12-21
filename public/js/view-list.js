// The full-screen views that open as closable tabs. Adding one is adding a row (and its renderer).
export const VIEW_TABS = [
  { id: "graph", label: "Graph", element: "graph" },
  { id: "timeline", label: "Timeline", element: "timeline" },
  { id: "maps", label: "Maps", element: "mapsv" },
  { id: "canvas", label: "Canvas", element: "canvasv" },
];

export const VIEW_IDS = VIEW_TABS.map((view) => view.id);
export const viewInfo = (id) => VIEW_TABS.find((view) => view.id === id);
