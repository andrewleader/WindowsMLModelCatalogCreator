// Storage Manager - handles localStorage operations
const STORAGE_KEY = 'winml-catalogs';

export function loadCatalogs() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    console.error('Failed to load catalogs:', e);
    return [];
  }
}

export function saveCatalogs(catalogs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(catalogs));
    return true;
  } catch (e) {
    console.error('Failed to save catalogs:', e);
    return false;
  }
}

export function getCatalog(id) {
  const catalogs = loadCatalogs();
  return catalogs.find(c => c.id === id);
}

export function saveCatalog(catalog) {
  const catalogs = loadCatalogs();
  const index = catalogs.findIndex(c => c.id === catalog.id);
  
  if (index >= 0) {
    catalogs[index] = catalog;
  } else {
    catalogs.push(catalog);
  }
  
  return saveCatalogs(catalogs);
}

export function deleteCatalog(id) {
  const catalogs = loadCatalogs();
  const filtered = catalogs.filter(c => c.id !== id);
  return saveCatalogs(filtered);
}

export function createNewCatalog() {
  return {
    id: generateId(),
    name: 'New Catalog',
    url: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    content: {
      models: []
    }
  };
}

function generateId() {
  return 'catalog-' + Date.now() + '-' + Math.random().toString(36).substring(2, 9);
}
