// Storage Manager - handles localStorage operations
const STORAGE_KEY = 'winml-catalogs';
const SAMPLE_INITIALIZED_KEY = 'winml-sample-initialized';

// Sample catalog data for first-time users
const sampleCatalog = {
  id: 'sample-catalog-intel',
  name: 'Sample Intel Models',
  url: 'https://example.com/models/catalog.json',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  content: {
    models: [
      {
        "id": "polite-guard-generic",
        "name": "polite-guard",
        "version": "1.0.0",
        "publisher": "Intel",
        "executionProviders": [
          { "name": "CPUExecutionProvider" },
          { "name": "DmlExecutionProvider" },
          { "name": "QNNExecutionProvider" }
        ],
        "modelSizeBytes": 438000000,
        "license": "apache-2.0",
        "licenseUri": "https://huggingface.co/datasets/choosealicense/licenses/blob/main/markdown/apache-2.0.md",
        "uri": "https://huggingface.co/Intel/polite-guard",
        "files": [
          {
            "name": "model.onnx",
            "uri": "https://huggingface.co/Intel/polite-guard/resolve/b302b4b49319b6c7fb79dda6607d53526ac3a022/onnx/model.onnx?download=true",
            "sha256": "DD4BACE681C19F71CFA0C42B2EDE6B49BC53A7B5A16EE8D49F43BED26A9B813B"
          }
        ]
      }
    ]
  }
};

export function initializeWithSampleData() {
  // Only initialize sample data once per browser
  const initialized = localStorage.getItem(SAMPLE_INITIALIZED_KEY);
  if (initialized) return false;
  
  const catalogs = loadCatalogs();
  if (catalogs.length === 0) {
    saveCatalog(sampleCatalog);
    localStorage.setItem(SAMPLE_INITIALIZED_KEY, 'true');
    return true;
  }
  
  localStorage.setItem(SAMPLE_INITIALIZED_KEY, 'true');
  return false;
}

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
