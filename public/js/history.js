// Going back to one of the daily backups.
import { $ } from "./dom.js";
import { toast } from "./ui.js";
import { showList } from "./list-dialog.js";
import { worldId } from "./world.js";
import { api } from "./api.js";

async function restore(day) {
  try {
    await api.restoreBackup(worldId, day);
  } catch {
    return toast("Couldn’t restore that backup.");
  }
  location.reload();
}

async function openHistory() {
  let days;
  try {
    days = await api.listBackups(worldId);
  } catch {
    return toast("Couldn’t list the backups. Restart “node server.js”.");
  }
  showList({
    title: "Restore a backup",
    rows: days.map((day) => ({ key: day, title: day, detail: "The world as it was before the first change that day" })),
    empty: "No backups yet.",
    actions: { restore: { label: "Restore", confirm: "Replace everything?", run: restore } },
  });
}

/** Wires up the settings entry. */
export function bindHistory() {
  $("historyBtn").onclick = openHistory;
}
