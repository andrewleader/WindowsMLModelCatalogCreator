// Main Application Entry Point
import * as monaco from 'monaco-editor';
import { loadCatalogs, saveCatalog, deleteCatalog, createNewCatalog, getCatalog } from './storage.js';
import { modelCatalogSchema, validateModel, formatBytes, commonExecutionProviders, commonLicenses } from './schema.js';
import { generateCodeSample, generatePlainCodeSample } from './codegen.js';
import { showToast } from './toast.js';

// Application State
let currentCatalogId = null;
let catalogs = [];
let monacoEditor = null;
let monacoEditorSplit = null;
let editingModelIndex = -1;

// DOM Elements
const elements = {
  catalogList: document.getElementById('catalog-list'),
  welcomeScreen: document.getElementById('welcome-screen'),
  catalogEditor: document.getElementById('catalog-editor'),
  catalogName: document.getElementById('catalog-name'),
  catalogUrl: document.getElementById('catalog-url'),
  modelsList: document.getElementById('models-list'),
  modelsListSplit: document.getElementById('models-list-split'),
  modelSelect: document.getElementById('model-select'),
  codeSample: document.getElementById('code-sample'),
  monacoContainer: document.getElementById('monaco-editor'),
  monacoContainerSplit: document.getElementById('monaco-editor-split'),
  visualPanel: document.getElementById('visual-panel'),
  jsonPanel: document.getElementById('json-panel'),
  splitPanel: document.getElementById('split-panel'),
  modelModal: document.getElementById('model-modal'),
  modelForm: document.getElementById('model-form'),
  modalTitle: document.getElementById('modal-title')
};

// Initialize the application
function init() {
  catalogs = loadCatalogs();
  renderCatalogList();
  setupEventListeners();
  initMonacoEditors();
  
  // Show welcome or last opened catalog
  if (catalogs.length === 0) {
    showWelcome();
  } else {
    showWelcome();
  }
}

// Initialize Monaco Editors
function initMonacoEditors() {
  // Configure Monaco
  self.MonacoEnvironment = {
    getWorker: function (workerId, label) {
      const getWorkerModule = (moduleUrl, label) => {
        return new Worker(self.MonacoEnvironment.getWorkerUrl(moduleUrl), {
          name: label,
          type: 'module'
        });
      };
      
      switch (label) {
        case 'json':
          return getWorkerModule('/monaco-editor/esm/vs/language/json/json.worker?worker', label);
        default:
          return getWorkerModule('/monaco-editor/esm/vs/editor/editor.worker?worker', label);
      }
    }
  };

  // Create main JSON editor
  monacoEditor = monaco.editor.create(elements.monacoContainer, {
    value: '{\n  "models": []\n}',
    language: 'json',
    theme: 'vs-dark',
    automaticLayout: true,
    minimap: { enabled: false },
    fontSize: 14,
    lineNumbers: 'on',
    scrollBeyondLastLine: false,
    wordWrap: 'on',
    formatOnPaste: true,
    formatOnType: true
  });

  // Create split view JSON editor
  monacoEditorSplit = monaco.editor.create(elements.monacoContainerSplit, {
    value: '{\n  "models": []\n}',
    language: 'json',
    theme: 'vs-dark',
    automaticLayout: true,
    minimap: { enabled: false },
    fontSize: 13,
    lineNumbers: 'on',
    scrollBeyondLastLine: false,
    wordWrap: 'on',
    formatOnPaste: true,
    formatOnType: true
  });

  // Sync editors on change
  monacoEditor.onDidChangeModelContent(() => {
    if (currentCatalogId) {
      syncFromJsonEditor(monacoEditor);
    }
  });

  monacoEditorSplit.onDidChangeModelContent(() => {
    if (currentCatalogId) {
      syncFromJsonEditor(monacoEditorSplit);
    }
  });
  
  // Configure JSON schema validation
  monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
    validate: true,
    schemas: [{
      uri: 'https://winml.catalog.schema.json',
      fileMatch: ['*'],
      schema: modelCatalogSchema
    }]
  });
}

// Sync visual editor from JSON changes
let syncTimeout = null;
function syncFromJsonEditor(editor) {
  clearTimeout(syncTimeout);
  syncTimeout = setTimeout(() => {
    try {
      const content = JSON.parse(editor.getValue());
      const catalog = getCatalog(currentCatalogId);
      if (catalog) {
        catalog.content = content;
        catalog.updatedAt = new Date().toISOString();
        saveCatalog(catalog);
        renderModelCards();
        updateModelSelect();
      }
    } catch (e) {
      // Invalid JSON, ignore
    }
  }, 500);
}

// Setup Event Listeners
function setupEventListeners() {
  // New catalog buttons
  document.getElementById('new-catalog-btn').addEventListener('click', handleNewCatalog);
  document.getElementById('welcome-new-btn').addEventListener('click', handleNewCatalog);
  
  // Catalog actions
  document.getElementById('export-btn').addEventListener('click', handleExport);
  document.getElementById('delete-catalog-btn').addEventListener('click', handleDeleteCatalog);
  
  // Import
  document.getElementById('import-btn').addEventListener('click', () => {
    document.getElementById('import-file').click();
  });
  document.getElementById('import-file').addEventListener('change', handleImport);
  
  // Catalog name/url changes
  elements.catalogName.addEventListener('input', debounce(handleCatalogNameChange, 300));
  elements.catalogUrl.addEventListener('input', debounce(handleCatalogUrlChange, 300));
  
  // Tab switching
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => handleTabSwitch(btn.dataset.tab));
  });
  
  // Add model
  document.getElementById('add-model-btn').addEventListener('click', () => openModelModal());
  
  // Model modal
  document.querySelector('.modal-close').addEventListener('click', closeModelModal);
  document.querySelector('.modal-backdrop').addEventListener('click', closeModelModal);
  document.getElementById('cancel-model-btn').addEventListener('click', closeModelModal);
  document.getElementById('save-model-btn').addEventListener('click', handleSaveModel);
  
  // Distribution type toggle
  document.querySelectorAll('input[name="dist-type"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      document.getElementById('files-section').classList.toggle('hidden', e.target.value !== 'files');
      document.getElementById('packages-section').classList.toggle('hidden', e.target.value !== 'packages');
    });
  });
  
  // Add execution provider
  document.getElementById('add-ep-btn').addEventListener('click', addExecutionProviderInput);
  
  // Add file
  document.getElementById('add-file-btn').addEventListener('click', addFileInput);
  
  // Add package
  document.getElementById('add-package-btn').addEventListener('click', addPackageInput);
  
  // Model select for code sample
  elements.modelSelect.addEventListener('change', updateCodeSample);
  
  // Copy code button
  document.getElementById('copy-code-btn').addEventListener('click', handleCopyCode);
  
  // Delegate remove button clicks
  elements.modelModal.addEventListener('click', (e) => {
    if (e.target.classList.contains('remove-ep')) {
      e.target.closest('.ep-item').remove();
    } else if (e.target.classList.contains('remove-file')) {
      const items = document.querySelectorAll('.file-item');
      if (items.length > 1) {
        e.target.closest('.file-item').remove();
      }
    } else if (e.target.classList.contains('remove-package')) {
      const items = document.querySelectorAll('.package-item');
      if (items.length > 1) {
        e.target.closest('.package-item').remove();
      }
    }
  });
}

// Utility function for debouncing
function debounce(fn, delay) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn.apply(this, args), delay);
  };
}

// Show welcome screen
function showWelcome() {
  elements.welcomeScreen.classList.remove('hidden');
  elements.catalogEditor.classList.add('hidden');
  currentCatalogId = null;
  updateCatalogListSelection();
}

// Show catalog editor
function showCatalogEditor(catalogId) {
  const catalog = getCatalog(catalogId);
  if (!catalog) return;
  
  currentCatalogId = catalogId;
  elements.welcomeScreen.classList.add('hidden');
  elements.catalogEditor.classList.remove('hidden');
  
  // Populate fields
  elements.catalogName.value = catalog.name;
  elements.catalogUrl.value = catalog.url || '';
  
  // Update JSON editors
  const jsonStr = JSON.stringify(catalog.content, null, 2);
  monacoEditor.setValue(jsonStr);
  monacoEditorSplit.setValue(jsonStr);
  
  // Render model cards
  renderModelCards();
  updateModelSelect();
  updateCodeSample();
  updateCatalogListSelection();
}

// Render catalog list in sidebar
function renderCatalogList() {
  catalogs = loadCatalogs();
  
  if (catalogs.length === 0) {
    elements.catalogList.innerHTML = `
      <div class="empty-state">
        <p>No catalogs yet</p>
      </div>
    `;
    return;
  }
  
  elements.catalogList.innerHTML = catalogs.map(catalog => `
    <div class="catalog-item ${catalog.id === currentCatalogId ? 'active' : ''}" data-id="${catalog.id}">
      <span class="icon">📦</span>
      <div class="info">
        <div class="name">${escapeHtml(catalog.name)}</div>
        <div class="meta">${catalog.content.models?.length || 0} models</div>
      </div>
    </div>
  `).join('');
  
  // Add click handlers
  elements.catalogList.querySelectorAll('.catalog-item').forEach(item => {
    item.addEventListener('click', () => showCatalogEditor(item.dataset.id));
  });
}

function updateCatalogListSelection() {
  elements.catalogList.querySelectorAll('.catalog-item').forEach(item => {
    item.classList.toggle('active', item.dataset.id === currentCatalogId);
  });
}

// Render model cards in visual editor
function renderModelCards() {
  const catalog = getCatalog(currentCatalogId);
  if (!catalog) return;
  
  const models = catalog.content.models || [];
  
  const html = models.length === 0 
    ? `<div class="empty-state">
        <div class="icon">🤖</div>
        <p>No models in this catalog yet</p>
        <button class="btn btn-primary" onclick="document.getElementById('add-model-btn').click()">Add Your First Model</button>
      </div>`
    : models.map((model, index) => renderModelCard(model, index)).join('');
  
  elements.modelsList.innerHTML = html;
  elements.modelsListSplit.innerHTML = html;
  
  // Add event listeners to edit/delete buttons
  document.querySelectorAll('.edit-model-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openModelModal(parseInt(btn.dataset.index));
    });
  });
  
  document.querySelectorAll('.delete-model-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleDeleteModel(parseInt(btn.dataset.index));
    });
  });
}

function renderModelCard(model, index) {
  const eps = model.executionProviders?.map(ep => `<span class="tag tag-ep">${escapeHtml(ep.name)}</span>`).join('') || '';
  const distType = model.files ? 'Files' : model.packages ? 'Packages' : '—';
  const distCount = model.files?.length || model.packages?.length || 0;
  
  return `
    <div class="model-card">
      <div class="model-card-header">
        <div>
          <div class="model-card-title">${escapeHtml(model.name)}</div>
          <div class="model-card-id">${escapeHtml(model.id)}</div>
        </div>
        <div class="model-card-actions">
          <button class="btn btn-icon edit-model-btn" data-index="${index}" title="Edit">✏️</button>
          <button class="btn btn-icon delete-model-btn" data-index="${index}" title="Delete">🗑️</button>
        </div>
      </div>
      <div class="model-card-body">
        <div class="model-card-field"><strong>Version:</strong> ${escapeHtml(model.version)}</div>
        <div class="model-card-field"><strong>Publisher:</strong> ${escapeHtml(model.publisher)}</div>
        <div class="model-card-field"><strong>License:</strong> ${escapeHtml(model.license)}</div>
        <div class="model-card-field"><strong>Size:</strong> ${formatBytes(model.modelSizeBytes)}</div>
        <div class="model-card-field"><strong>Distribution:</strong> ${distType} (${distCount})</div>
      </div>
      <div class="model-card-tags">${eps}</div>
    </div>
  `;
}

// Update model select dropdown
function updateModelSelect() {
  const catalog = getCatalog(currentCatalogId);
  if (!catalog) return;
  
  const models = catalog.content.models || [];
  
  elements.modelSelect.innerHTML = `
    <option value="">-- Select a model --</option>
    ${models.map((m, i) => `<option value="${i}">${escapeHtml(m.name)} (${escapeHtml(m.id)})</option>`).join('')}
  `;
}

// Update code sample
function updateCodeSample() {
  const catalog = getCatalog(currentCatalogId);
  if (!catalog) {
    elements.codeSample.innerHTML = '// No catalog selected';
    return;
  }
  
  const selectedIndex = elements.modelSelect.value;
  const model = selectedIndex !== '' ? catalog.content.models[parseInt(selectedIndex)] : null;
  
  elements.codeSample.innerHTML = generateCodeSample(catalog.url, model);
}

// Handle new catalog creation
function handleNewCatalog() {
  const catalog = createNewCatalog();
  saveCatalog(catalog);
  catalogs = loadCatalogs();
  renderCatalogList();
  showCatalogEditor(catalog.id);
  showToast('New catalog created!', 'success');
}

// Handle catalog name change
function handleCatalogNameChange() {
  const catalog = getCatalog(currentCatalogId);
  if (catalog) {
    catalog.name = elements.catalogName.value || 'Untitled Catalog';
    catalog.updatedAt = new Date().toISOString();
    saveCatalog(catalog);
    renderCatalogList();
  }
}

// Handle catalog URL change
function handleCatalogUrlChange() {
  const catalog = getCatalog(currentCatalogId);
  if (catalog) {
    catalog.url = elements.catalogUrl.value;
    catalog.updatedAt = new Date().toISOString();
    saveCatalog(catalog);
    updateCodeSample();
  }
}

// Handle tab switching
function handleTabSwitch(tab) {
  // Update tab buttons
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  
  // Update panels
  elements.visualPanel.classList.toggle('hidden', tab !== 'visual');
  elements.jsonPanel.classList.toggle('hidden', tab !== 'json');
  elements.splitPanel.classList.toggle('hidden', tab !== 'split');
  
  // Refresh Monaco layout
  if (tab === 'json') {
    setTimeout(() => monacoEditor.layout(), 100);
  } else if (tab === 'split') {
    setTimeout(() => monacoEditorSplit.layout(), 100);
  }
}

// Handle export
function handleExport() {
  const catalog = getCatalog(currentCatalogId);
  if (!catalog) return;
  
  const json = JSON.stringify(catalog.content, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = `${catalog.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.json`;
  a.click();
  
  URL.revokeObjectURL(url);
  showToast('Catalog exported!', 'success');
}

// Handle import
function handleImport(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const content = JSON.parse(event.target.result);
      
      // Validate structure
      if (!content.models || !Array.isArray(content.models)) {
        throw new Error('Invalid catalog format');
      }
      
      const catalog = createNewCatalog();
      catalog.name = file.name.replace('.json', '');
      catalog.content = content;
      saveCatalog(catalog);
      
      catalogs = loadCatalogs();
      renderCatalogList();
      showCatalogEditor(catalog.id);
      showToast('Catalog imported successfully!', 'success');
    } catch (err) {
      showToast('Failed to import: ' + err.message, 'error');
    }
  };
  reader.readAsText(file);
  
  // Reset input
  e.target.value = '';
}

// Handle delete catalog
function handleDeleteCatalog() {
  if (!currentCatalogId) return;
  
  if (confirm('Are you sure you want to delete this catalog?')) {
    deleteCatalog(currentCatalogId);
    catalogs = loadCatalogs();
    renderCatalogList();
    showWelcome();
    showToast('Catalog deleted', 'info');
  }
}

// Model Modal Functions
function openModelModal(index = -1) {
  editingModelIndex = index;
  elements.modelModal.classList.remove('hidden');
  
  if (index >= 0) {
    elements.modalTitle.textContent = 'Edit Model';
    const catalog = getCatalog(currentCatalogId);
    const model = catalog.content.models[index];
    populateModelForm(model);
  } else {
    elements.modalTitle.textContent = 'Add Model';
    resetModelForm();
  }
}

function closeModelModal() {
  elements.modelModal.classList.add('hidden');
  editingModelIndex = -1;
  resetModelForm();
}

function resetModelForm() {
  elements.modelForm.reset();
  
  // Reset execution providers
  document.getElementById('ep-list').innerHTML = `
    <div class="ep-item">
      <input type="text" class="ep-input" placeholder="e.g., CPUExecutionProvider" value="CPUExecutionProvider">
      <button type="button" class="btn btn-icon remove-ep">&times;</button>
    </div>
  `;
  
  // Reset files
  document.getElementById('files-list').innerHTML = `
    <div class="file-item">
      <input type="text" class="file-name" placeholder="model.onnx" required>
      <input type="url" class="file-uri" placeholder="https://... (optional)">
      <input type="text" class="file-sha" placeholder="SHA256 hash" pattern="^[a-fA-F0-9]{64}$" required>
      <button type="button" class="btn btn-icon remove-file">&times;</button>
    </div>
  `;
  
  // Reset packages
  document.getElementById('packages-list').innerHTML = `
    <div class="package-item">
      <input type="text" class="package-family" placeholder="Package Family Name" required>
      <input type="url" class="package-uri" placeholder="https://..." required>
      <input type="text" class="package-sha" placeholder="SHA256 hash (required for HTTPS)" pattern="^[a-fA-F0-9]{64}$">
      <button type="button" class="btn btn-icon remove-package">&times;</button>
    </div>
  `;
  
  // Reset distribution type
  document.querySelector('input[name="dist-type"][value="files"]').checked = true;
  document.getElementById('files-section').classList.remove('hidden');
  document.getElementById('packages-section').classList.add('hidden');
}

function populateModelForm(model) {
  document.getElementById('model-id').value = model.id || '';
  document.getElementById('model-name').value = model.name || '';
  document.getElementById('model-version').value = model.version || '';
  document.getElementById('model-publisher').value = model.publisher || '';
  document.getElementById('model-size').value = model.modelSizeBytes || '';
  document.getElementById('model-uri').value = model.uri || '';
  document.getElementById('model-license').value = model.license || '';
  document.getElementById('model-license-uri').value = model.licenseUri || '';
  document.getElementById('model-license-text').value = model.licenseText || '';
  
  // Execution providers
  const epList = document.getElementById('ep-list');
  epList.innerHTML = (model.executionProviders || [{ name: '' }]).map(ep => `
    <div class="ep-item">
      <input type="text" class="ep-input" placeholder="e.g., CPUExecutionProvider" value="${escapeHtml(ep.name)}">
      <button type="button" class="btn btn-icon remove-ep">&times;</button>
    </div>
  `).join('');
  
  // Distribution type
  const hasPackages = model.packages && model.packages.length > 0;
  document.querySelector(`input[name="dist-type"][value="${hasPackages ? 'packages' : 'files'}"]`).checked = true;
  document.getElementById('files-section').classList.toggle('hidden', hasPackages);
  document.getElementById('packages-section').classList.toggle('hidden', !hasPackages);
  
  // Files
  if (model.files && model.files.length > 0) {
    document.getElementById('files-list').innerHTML = model.files.map(file => `
      <div class="file-item">
        <input type="text" class="file-name" placeholder="model.onnx" value="${escapeHtml(file.name)}" required>
        <input type="url" class="file-uri" placeholder="https://... (optional)" value="${escapeHtml(file.uri || '')}">
        <input type="text" class="file-sha" placeholder="SHA256 hash" value="${escapeHtml(file.sha256)}" pattern="^[a-fA-F0-9]{64}$" required>
        <button type="button" class="btn btn-icon remove-file">&times;</button>
      </div>
    `).join('');
  }
  
  // Packages
  if (model.packages && model.packages.length > 0) {
    document.getElementById('packages-list').innerHTML = model.packages.map(pkg => `
      <div class="package-item">
        <input type="text" class="package-family" placeholder="Package Family Name" value="${escapeHtml(pkg.packageFamilyName)}" required>
        <input type="url" class="package-uri" placeholder="https://..." value="${escapeHtml(pkg.uri)}" required>
        <input type="text" class="package-sha" placeholder="SHA256 hash" value="${escapeHtml(pkg.sha256 || '')}" pattern="^[a-fA-F0-9]{64}$">
        <button type="button" class="btn btn-icon remove-package">&times;</button>
      </div>
    `).join('');
  }
}

function addExecutionProviderInput() {
  const epList = document.getElementById('ep-list');
  const div = document.createElement('div');
  div.className = 'ep-item';
  div.innerHTML = `
    <input type="text" class="ep-input" placeholder="e.g., CPUExecutionProvider">
    <button type="button" class="btn btn-icon remove-ep">&times;</button>
  `;
  epList.appendChild(div);
}

function addFileInput() {
  const filesList = document.getElementById('files-list');
  const div = document.createElement('div');
  div.className = 'file-item';
  div.innerHTML = `
    <input type="text" class="file-name" placeholder="model.onnx" required>
    <input type="url" class="file-uri" placeholder="https://... (optional)">
    <input type="text" class="file-sha" placeholder="SHA256 hash" pattern="^[a-fA-F0-9]{64}$" required>
    <button type="button" class="btn btn-icon remove-file">&times;</button>
  `;
  filesList.appendChild(div);
}

function addPackageInput() {
  const packagesList = document.getElementById('packages-list');
  const div = document.createElement('div');
  div.className = 'package-item';
  div.innerHTML = `
    <input type="text" class="package-family" placeholder="Package Family Name" required>
    <input type="url" class="package-uri" placeholder="https://..." required>
    <input type="text" class="package-sha" placeholder="SHA256 hash (required for HTTPS)" pattern="^[a-fA-F0-9]{64}$">
    <button type="button" class="btn btn-icon remove-package">&times;</button>
  `;
  packagesList.appendChild(div);
}

function handleSaveModel() {
  // Collect form data
  const model = {
    id: document.getElementById('model-id').value.trim(),
    name: document.getElementById('model-name').value.trim(),
    version: document.getElementById('model-version').value.trim(),
    publisher: document.getElementById('model-publisher').value.trim(),
    license: document.getElementById('model-license').value.trim(),
    executionProviders: []
  };
  
  // Optional fields
  const modelSize = document.getElementById('model-size').value;
  if (modelSize) model.modelSizeBytes = parseInt(modelSize);
  
  const modelUri = document.getElementById('model-uri').value.trim();
  if (modelUri) model.uri = modelUri;
  
  const licenseUri = document.getElementById('model-license-uri').value.trim();
  if (licenseUri) model.licenseUri = licenseUri;
  
  const licenseText = document.getElementById('model-license-text').value.trim();
  if (licenseText) model.licenseText = licenseText;
  
  // Execution providers
  document.querySelectorAll('.ep-input').forEach(input => {
    const name = input.value.trim();
    if (name) {
      model.executionProviders.push({ name });
    }
  });
  
  // Distribution type
  const distType = document.querySelector('input[name="dist-type"]:checked').value;
  
  if (distType === 'files') {
    model.files = [];
    document.querySelectorAll('.file-item').forEach(item => {
      const name = item.querySelector('.file-name').value.trim();
      const uri = item.querySelector('.file-uri').value.trim();
      const sha256 = item.querySelector('.file-sha').value.trim();
      
      if (name) {
        const file = { name, sha256 };
        if (uri) file.uri = uri;
        model.files.push(file);
      }
    });
  } else {
    model.packages = [];
    document.querySelectorAll('.package-item').forEach(item => {
      const packageFamilyName = item.querySelector('.package-family').value.trim();
      const uri = item.querySelector('.package-uri').value.trim();
      const sha256 = item.querySelector('.package-sha').value.trim();
      
      if (packageFamilyName && uri) {
        const pkg = { packageFamilyName, uri };
        if (sha256) pkg.sha256 = sha256;
        model.packages.push(pkg);
      }
    });
  }
  
  // Validate
  const errors = validateModel(model);
  if (errors.length > 0) {
    showToast(errors[0], 'error');
    return;
  }
  
  // Save to catalog
  const catalog = getCatalog(currentCatalogId);
  if (!catalog.content.models) {
    catalog.content.models = [];
  }
  
  if (editingModelIndex >= 0) {
    catalog.content.models[editingModelIndex] = model;
  } else {
    // Check for duplicate ID
    const existingIndex = catalog.content.models.findIndex(m => m.id === model.id);
    if (existingIndex >= 0) {
      showToast('A model with this ID already exists', 'error');
      return;
    }
    catalog.content.models.push(model);
  }
  
  catalog.updatedAt = new Date().toISOString();
  saveCatalog(catalog);
  
  // Update UI
  const jsonStr = JSON.stringify(catalog.content, null, 2);
  monacoEditor.setValue(jsonStr);
  monacoEditorSplit.setValue(jsonStr);
  renderModelCards();
  renderCatalogList();
  updateModelSelect();
  updateCodeSample();
  
  closeModelModal();
  showToast(editingModelIndex >= 0 ? 'Model updated!' : 'Model added!', 'success');
}

function handleDeleteModel(index) {
  if (!confirm('Are you sure you want to delete this model?')) return;
  
  const catalog = getCatalog(currentCatalogId);
  catalog.content.models.splice(index, 1);
  catalog.updatedAt = new Date().toISOString();
  saveCatalog(catalog);
  
  // Update UI
  const jsonStr = JSON.stringify(catalog.content, null, 2);
  monacoEditor.setValue(jsonStr);
  monacoEditorSplit.setValue(jsonStr);
  renderModelCards();
  renderCatalogList();
  updateModelSelect();
  updateCodeSample();
  
  showToast('Model deleted', 'info');
}

function handleCopyCode() {
  const catalog = getCatalog(currentCatalogId);
  if (!catalog) return;
  
  const selectedIndex = elements.modelSelect.value;
  const model = selectedIndex !== '' ? catalog.content.models[parseInt(selectedIndex)] : null;
  
  const plainCode = generatePlainCodeSample(catalog.url, model);
  
  navigator.clipboard.writeText(plainCode).then(() => {
    showToast('Code copied to clipboard!', 'success');
  }).catch(() => {
    showToast('Failed to copy code', 'error');
  });
}

// Utility: Escape HTML
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', init);
