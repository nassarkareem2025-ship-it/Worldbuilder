// Every request to the server. Callers decide what to tell the person when one fails.

/** The server answered, and refused. A failure to reach it stays a plain error. */
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const jsonBody = (method, body) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
const fileBody = (file) => ({ method: "POST", headers: { "Content-Type": file.type }, body: file });
const DELETE = { method: "DELETE" };

const worldPath = (id) => `/api/worlds/${id}`;

function createClient(fetcher) {
  async function request(url, options) {
    const response = await fetcher(url, options);
    if (!response.ok) throw new ApiError(response.status, (await response.text()) || String(response.status));
    return response;
  }
  const read = async (url, options) => (await request(url, options)).json();
  return { fetcher, request, read };
}

const worldCalls = ({ read }) => ({
  listWorlds: () => read("/api/worlds"),
  getWorld: (id) => read(worldPath(id)),
  createWorld: (name) => read("/api/worlds", jsonBody("POST", { name })),
  renameWorld: (id, name) => read(worldPath(id), jsonBody("PATCH", { name })),
  deleteWorld: (id) => read(worldPath(id), DELETE),
});

function contentCalls({ read }) {
  const get = (part) => (id) => read(`${worldPath(id)}/${part}`);
  const put = (part) => (id, value) => read(`${worldPath(id)}/${part}`, jsonBody("PUT", value));
  return {
    getCards: get("cards"),
    putCards: put("cards"),
    getTabs: get("workspaces"),
    putTabs: put("workspaces"),
    getDocs: get("docs"),
    putDocs: put("docs"),
    getBoards: get("boards"),
    putBoards: put("boards"),
    listBackups: get("backups"),
    restoreBackup: (id, day) => read(`${worldPath(id)}/backups/${day}/restore`, { method: "POST" }),
  };
}

// A file the server will not remove is only left over, so a refusal is not worth reporting.
function ignoreRefusal(error) {
  if (!(error instanceof ApiError)) throw error;
}

function imageCalls({ fetcher, request, read }) {
  const picture = (id, file) => `/images/${id}/${file}`;
  return {
    listImages: (id) => read(`${worldPath(id)}/images`),
    uploadImage: async (id, file) => (await read(`${worldPath(id)}/images`, fileBody(file))).file,
    removeImage: (id, file) => request(`${worldPath(id)}/images/${file}`, DELETE).then(() => {}, ignoreRefusal),
    hasImage: async (id, file) => (await fetcher(picture(id, file))).ok,
    imageBlob: async (id, file) => (await request(picture(id, file))).blob(),
    uploadBackground: async (file) => (await read("/api/backgrounds", fileBody(file))).file,
    removeBackground: (file) => request(`/api/backgrounds/${file}`, DELETE).then(() => {}, ignoreRefusal),
  };
}

/** Builds the API over anything that behaves like fetch. */
export function createApi(fetcher) {
  const client = createClient(fetcher);
  return {
    ...worldCalls(client),
    ...contentCalls(client),
    ...imageCalls(client),
    readFile: (path) => client.read(path),
  };
}

export const api = createApi((url, options) => fetch(url, options));
