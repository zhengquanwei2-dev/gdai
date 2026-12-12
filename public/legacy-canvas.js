// Older canvas bookmarks can lack the Moshu project ID. Locate the existing
// canvas in the databases on this origin without creating or changing a draft.
(async () => {
  const input = new URL(location.href);
  const canvas =
    input.pathname.match(/\/canvas\/([\w-]+)\/?$/)?.[1] ||
    input.searchParams.get('canvas');
  const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
  let remembered;
  try {
    remembered = sessionStorage.getItem('moshu:image-project');
  } catch {}
  async function ownsCanvas(name) {
    return new Promise((resolve) => {
      const open = indexedDB.open(name);
      open.onupgradeneeded = () => open.transaction.abort();
      open.onerror = () => resolve(false);
      open.onsuccess = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains('app_state')) {
          db.close();
          return resolve(false);
        }
        const reader = db
          .transaction('app_state')
          .objectStore('app_state')
          .get('infinite-canvas:canvas_store');
        reader.onerror = () => {
          db.close();
          resolve(false);
        };
        reader.onsuccess = () => {
          db.close();
          try {
            const record =
              typeof reader.result === 'string'
                ? JSON.parse(reader.result)
                : reader.result;
            resolve(!!record?.state?.projects?.some((p) => p.id === canvas));
          } catch {
            resolve(false);
          }
        };
      };
    });
  }
  let projects = [];
  try {
    const response = await fetch('/api/projects');
    if (response.ok)
      projects = (await response.json()).projects
        .map((p) => p.id)
        .filter((id) => uuid.test(id));
  } catch {}
  let owner;
  try {
    const names = new Set((await indexedDB.databases()).map((db) => db.name));
    for (const id of projects) {
      const name = 'infinite-canvas-' + id;
      if (names.has(name) && (await ownsCanvas(name))) {
        owner = id;
        break;
      }
    }
  } catch {}
  owner ||= projects.includes(remembered) ? remembered : null;
  const target = owner
    ? '/#/project/' + owner + '/workflow?canvas=' + encodeURIComponent(canvas)
    : '/#/projects';
  location.replace(target);
})();
