import { api, messageOf } from "~/utils/api";

const LAST = "last_mobility";

// Les écritures partent une par une : chaque réponse décrit la mobilité entière, la dernière a raison
let queue = Promise.resolve();
let waiting = 0;

export function useMobility() {
  const mobility = useState("mobility", () => null);
  const list = useState("mobilities", () => null); // mes mobilités, gardées d’une page à l’autre
  const last = useState("last-mobility", () => null); // onglet « Mobilité » de la navbar
  const status = useState("mobility-status", () => ""); // "", "saving", "saved", "error"
  const { notify } = useNotification();

  function remember(value) {
    last.value = value && { id: value.id, name: value.name };
    if (value) localStorage.setItem(LAST, JSON.stringify(last.value));
    else localStorage.removeItem(LAST);
  }
  function recall() {
    try {
      last.value = JSON.parse(localStorage.getItem(LAST));
    } catch {
      localStorage.removeItem(LAST);
    }
  }

  async function load(id) {
    if (mobility.value?.id !== id) mobility.value = list.value?.find((m) => m.id === id) ?? null;
    status.value = "";
    try {
      mobility.value = await api.mobility(id);
    } catch (err) {
      // Supprimée ailleurs : l’onglet de la navbar ne doit plus y mener
      if (err?.response?.status === 404 && last.value?.id === id) remember(null);
      throw err;
    }
    if (mobility.value.canEdit) remember(mobility.value);
  }

  /** Lance une écriture à son tour. Renvoie la mobilité à jour, ou null si elle a échoué. */
  function save(write) {
    const id = mobility.value?.id;
    waiting++;
    status.value = "saving";
    const turn = queue.then(write).then(
      (fresh) => {
        waiting--;
        if (fresh?.id === id && mobility.value?.id === id) {
          mobility.value = fresh;
          if (last.value?.id === id) remember(fresh);
          list.value = list.value?.map((m) => (m.id === id ? fresh : m)) ?? null;
        }
        if (!waiting && status.value === "saving") status.value = "saved";
        return fresh ?? true;
      },
      (err) => {
        waiting--;
        status.value = "error";
        notify("error", messageOf(err));
        return null;
      },
    );
    queue = turn;
    return turn;
  }

  async function loadList() {
    list.value = await api.mobilities();
  }
  /** Copie une mobilité (la mienne ou celle d’un autre) et l’ouvre. */
  async function duplicate(id) {
    const copy = await save(() => api.duplicateMobility(id));
    if (!copy) return;
    list.value = list.value && [copy, ...list.value];
    notify("success", "Copie créée.");
    return navigateTo(`/mobilite/${copy.id}/trajets`);
  }
  async function remove(id) {
    if (!(await save(() => api.removeMobility(id)))) return false;
    list.value = list.value?.filter((m) => m.id !== id) ?? null;
    if (last.value?.id === id) remember(null);
    notify("success", "Mobilité supprimée.");
    return true;
  }
  async function exportFile(id, format) {
    try {
      await api.download(id, format);
    } catch (err) {
      notify("error", messageOf(err));
    }
  }

  return { mobility, list, last, status, recall, load, save, loadList, duplicate, remove, exportFile };
}
