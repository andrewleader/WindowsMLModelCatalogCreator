// Main Application Entry Point - Model Groups with Variants
import * as monaco from 'monaco-editor';
import { loadCatalogs, saveCatalog, deleteCatalog, createNewCatalog, getCatalog, initializeWithSampleData } from './storage.js';
import { modelCatalogSchema, validateModel, formatBytes } from './schema.js';
import { generateCodeSample, generatePlainCodeSample } from './codegen.js';
import { showToast } from './toast.js';

// Application State
let currentCatalogId = null;
let catalogs = [];
let monacoEditor = null;
let monacoEditorSplit = null;

// Editing state for model groups and variants
let editingModelGroupIndex = -1;
let editingVariantModelGroupIndex = -1;
let editingVariantIndex = -1;
let currentModelGroupName = ''; // For variant ID preview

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
  // Model group modal
  modelGroupModal: document.getElementById('model-group-modal'),
  modelGroupForm: document.getElementById('model-group-form'),
  modelGroupModalTitle: document.getElementById('model-group-modal-title'),
  // Variant modal
  variantModal: document.getElementById('variant-modal'),
  variantForm: document.getElementById('variant-form'),
  variantModalTitle: document.getElementById('variant-modal-title'),
  variantFullIdPreview: document.getElementById('variant-full-id-preview')
};

// Initialize the application
function init() {
  // Initialize with sample data for first-time users
  const sampleAdded = initializeWithSampleData();
  
  catalogs = loadCatalogs();
  renderCatalogList();
  setupEventListeners();
  initMonacoEditors();
  
  // If sample was just added, open it automatically
  if (sampleAdded && catalogs.length > 0) {
    showCatalogEditor(catalogs[0].id);
    showToast('Welcome! We\'ve loaded a sample catalog to get you started.', 'info');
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
        renderModelGroups();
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
  
  // Add model group
  document.getElementById('add-model-btn').addEventListener('click', () => openModelGroupModal());
  
  // Model group modal
  document.querySelectorAll('.modal-close').forEach(btn => {
    btn.addEventListener('click', () => {
      const modalId = btn.dataset.modal;
      if (modalId === 'model-group-modal') closeModelGroupModal();
      else if (modalId === 'variant-modal') closeVariantModal();
    });
  });
  
  elements.modelGroupModal.querySelector('.modal-backdrop').addEventListener('click', closeModelGroupModal);
  document.getElementById('cancel-model-group-btn').addEventListener('click', closeModelGroupModal);
  document.getElementById('save-model-group-btn').addEventListener('click', handleSaveModelGroup);
  
  // Variant modal
  elements.variantModal.querySelector('.modal-backdrop').addEventListener('click', closeVariantModal);
  document.getElementById('cancel-variant-btn').addEventListener('click', closeVariantModal);
  document.getElementById('save-variant-btn').addEventListener('click', handleSaveVariant);
  
  // Variant distribution type toggle
  document.querySelectorAll('input[name="variant-dist-type"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      document.getElementById('variant-files-section').classList.toggle('hidden', e.target.value !== 'files');
      document.getElementById('variant-packages-section').classList.toggle('hidden', e.target.value !== 'packages');
    });
  });
  
  // Add EP to variant
  document.getElementById('add-variant-ep-btn').addEventListener('click', () => {
    addExecutionProviderInput('variant-ep-list');
  });
  
  // Add file/package to variant
  document.getElementById('add-variant-file-btn').addEventListener('click', () => addFileInput('variant-files-list'));
  document.getElementById('add-variant-package-btn').addEventListener('click', () => addPackageInput('variant-packages-list'));
  
  // Variant ID suffix preview
  document.getElementById('variant-id-suffix').addEventListener('input', updateVariantIdPreview);
  
  // Model select for code sample
  elements.modelSelect.addEventListener('change', updateCodeSample);
  
  // Copy code button
  document.getElementById('copy-code-btn').addEventListener('click', handleCopyCode);
  
  // Delegate remove button clicks in modals
  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('remove-ep')) {
      const list = e.target.closest('.ep-list');
      if (list.querySelectorAll('.ep-item').length > 1) {
        e.target.closest('.ep-item').remove();
      }
    } else if (e.target.classList.contains('remove-file')) {
      const list = e.target.closest('.files-list');
      if (list.querySelectorAll('.file-item').length > 1) {
        e.target.closest('.file-item').remove();
      }
    } else if (e.target.classList.contains('remove-package')) {
      const list = e.target.closest('.packages-list');
      if (list.querySelectorAll('.package-item').length > 1) {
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
  
  // Render model groups
  renderModelGroups();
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
        <div class="meta">${catalog.content.models?.length || 0} model variants</div>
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

// Group models by name
function groupModelsByName(models) {
  const groups = new Map();
  
  for (const model of models) {
    const name = model.name;
    if (!groups.has(name)) {
      groups.set(name, {
        name: name,
        variants: []
      });
    }
    
    const group = groups.get(name);
    group.variants.push({
      id: model.id,
      idSuffix: extractIdSuffix(name, model.id),
      version: model.version,
      publisher: model.publisher,
      license: model.license,
      licenseUri: model.licenseUri,
      licenseText: model.licenseText,
      executionProviders: model.executionProviders,
      modelSizeBytes: model.modelSizeBytes,
      uri: model.uri,
      files: model.files,
      packages: model.packages
    });
  }
  
  return Array.from(groups.values());
}

// Extract ID suffix from full ID
function extractIdSuffix(modelName, fullId) {
  const prefix = modelName.toLowerCase().replace(/\s+/g, '-') + '-';
  if (fullId.toLowerCase().startsWith(prefix)) {
    return fullId.substring(prefix.length);
  }
  return fullId;
}

// Generate full ID from model name and suffix
function generateFullId(modelName, suffix) {
  const baseName = modelName.toLowerCase().replace(/\s+/g, '-');
  if (!suffix || suffix.trim() === '') {
    return baseName;
  }
  return `${baseName}-${suffix.toLowerCase().replace(/\s+/g, '-')}`;
}

// Render model groups in visual editor
function renderModelGroups() {
  const catalog = getCatalog(currentCatalogId);
  if (!catalog) return;
  
  const models = catalog.content.models || [];
  const groups = groupModelsByName(models);
  
  const html = groups.length === 0 
    ? `<div class="empty-state">
        <div class="icon">🤖</div>
        <p>No models in this catalog yet</p>
        <button class="btn btn-primary" onclick="document.getElementById('add-model-btn').click()">Add Your First Model</button>
      </div>`
    : groups.map((group, index) => renderModelGroupCard(group, index)).join('');
  
  elements.modelsList.innerHTML = html;
  elements.modelsListSplit.innerHTML = html;
  
  // Add event listeners
  setupModelGroupListeners();
}

function renderModelGroupCard(group, groupIndex) {
  const variantCount = group.variants.length;
  
  return `
    <div class="model-group-card" data-group-index="${groupIndex}">
      <div class="model-group-header">
        <div class="model-group-info">
          <span class="model-group-expand">▶</span>
          <div>
            <div class="model-group-title">${escapeHtml(group.name)}</div>
            <div class="model-group-meta">${variantCount} variant${variantCount !== 1 ? 's' : ''}</div>
          </div>
        </div>
        <div class="model-group-actions">
          <button class="btn btn-icon add-variant-btn" data-group-index="${groupIndex}" title="Add Variant">➕</button>
          <button class="btn btn-icon edit-model-group-btn" data-group-index="${groupIndex}" title="Rename Model">✏️</button>
          <button class="btn btn-icon delete-model-group-btn" data-group-index="${groupIndex}" title="Delete Model">🗑️</button>
        </div>
      </div>
      <div class="model-group-body">
        <div class="variants-section">
          <div class="variants-header">
            <h4>Variants</h4>
            <button class="btn btn-secondary btn-small add-variant-btn" data-group-index="${groupIndex}">+ Add Variant</button>
          </div>
          <div class="variants-list">
            ${group.variants.length === 0 
              ? `<div class="variants-empty">No variants yet. Add a variant to define specific model files.</div>`
              : group.variants.map((variant, vIndex) => renderVariantCard(variant, groupIndex, vIndex, group.name)).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderVariantCard(variant, groupIndex, variantIndex, modelName) {
  const distType = variant.files ? 'Files' : variant.packages ? 'Packages' : '—';
  const distCount = variant.files?.length || variant.packages?.length || 0;
  const eps = variant.executionProviders?.map(ep => `<span class="tag tag-ep">${escapeHtml(ep.name)}</span>`).join('') || '';
  
  return `
    <div class="variant-card" data-group-index="${groupIndex}" data-variant-index="${variantIndex}">
      <div class="variant-header">
        <div class="variant-id">${escapeHtml(variant.id)}</div>
        <div class="variant-actions">
          <button class="btn btn-icon edit-variant-btn" data-group-index="${groupIndex}" data-variant-index="${variantIndex}" title="Edit">✏️</button>
          <button class="btn btn-icon delete-variant-btn" data-group-index="${groupIndex}" data-variant-index="${variantIndex}" title="Delete">🗑️</button>
        </div>
      </div>
      <div class="variant-details">
        <span><strong>Version:</strong> ${escapeHtml(variant.version)}</span>
        <span><strong>Publisher:</strong> ${escapeHtml(variant.publisher)}</span>
        <span><strong>License:</strong> ${escapeHtml(variant.license)}</span>
        <span><strong>Size:</strong> ${formatBytes(variant.modelSizeBytes)}</span>
        <span><strong>Distribution:</strong> ${distType} (${distCount})</span>
      </div>
      <div class="variant-eps">${eps}</div>
    </div>
  `;
}

function setupModelGroupListeners() {
  // Toggle expand/collapse
  document.querySelectorAll('.model-group-header').forEach(header => {
    header.addEventListener('click', (e) => {
      // Don't toggle if clicking on action buttons
      if (e.target.closest('.model-group-actions')) return;
      
      const card = header.closest('.model-group-card');
      card.classList.toggle('expanded');
    });
  });
  
  // Edit model group
  document.querySelectorAll('.edit-model-group-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openModelGroupModal(parseInt(btn.dataset.groupIndex));
    });
  });
  
  // Delete model group
  document.querySelectorAll('.delete-model-group-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleDeleteModelGroup(parseInt(btn.dataset.groupIndex));
    });
  });
  
  // Add variant
  document.querySelectorAll('.add-variant-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openVariantModal(parseInt(btn.dataset.groupIndex));
    });
  });
  
  // Edit variant
  document.querySelectorAll('.edit-variant-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openVariantModal(parseInt(btn.dataset.groupIndex), parseInt(btn.dataset.variantIndex));
    });
  });
  
  // Delete variant
  document.querySelectorAll('.delete-variant-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleDeleteVariant(parseInt(btn.dataset.groupIndex), parseInt(btn.dataset.variantIndex));
    });
  });
}

// Update model select dropdown
function updateModelSelect() {
  const catalog = getCatalog(currentCatalogId);
  if (!catalog) return;
  
  const models = catalog.content.models || [];
  
  elements.modelSelect.innerHTML = `
    <option value="">-- Select a model variant --</option>
    ${models.map((m, i) => `<option value="${i}">${escapeHtml(m.name)} - ${escapeHtml(m.id)}</option>`).join('')}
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
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  
  elements.visualPanel.classList.toggle('hidden', tab !== 'visual');
  elements.jsonPanel.classList.toggle('hidden', tab !== 'json');
  elements.splitPanel.classList.toggle('hidden', tab !== 'split');
  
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

// ==================== MODEL GROUP MODAL ====================

function openModelGroupModal(groupIndex = -1) {
  editingModelGroupIndex = groupIndex;
  elements.modelGroupModal.classList.remove('hidden');
  
  if (groupIndex >= 0) {
    // Editing existing - show rename dialog
    elements.modelGroupModalTitle.textContent = 'Rename Model';
    const catalog = getCatalog(currentCatalogId);
    const groups = groupModelsByName(catalog.content.models || []);
    document.getElementById('model-group-name').value = groups[groupIndex].name;
    document.getElementById('save-model-group-btn').textContent = 'Save';
  } else {
    // New model
    elements.modelGroupModalTitle.textContent = 'Add Model';
    document.getElementById('save-model-group-btn').textContent = 'Continue to Add Variant';
    resetModelGroupForm();
  }
}

function closeModelGroupModal() {
  elements.modelGroupModal.classList.add('hidden');
  editingModelGroupIndex = -1;
  resetModelGroupForm();
}

function resetModelGroupForm() {
  document.getElementById('model-group-form').reset();
  document.getElementById('model-group-name').value = '';
}

function handleSaveModelGroup() {
  const name = document.getElementById('model-group-name').value.trim();
  
  if (!name) {
    showToast('Model name is required', 'error');
    return;
  }
  
  const catalog = getCatalog(currentCatalogId);
  const models = catalog.content.models || [];
  const groups = groupModelsByName(models);
  
  if (editingModelGroupIndex >= 0) {
    // Renaming existing model - update all variants with this name
    const oldName = groups[editingModelGroupIndex].name;
    
    // Check if new name already exists (excluding current)
    const existingGroup = groups.find((g, i) => i !== editingModelGroupIndex && g.name.toLowerCase() === name.toLowerCase());
    if (existingGroup) {
      showToast('A model with this name already exists', 'error');
      return;
    }
    
    for (let i = 0; i < models.length; i++) {
      if (models[i].name === oldName) {
        // Regenerate ID if name changed
        if (oldName !== name) {
          const suffix = extractIdSuffix(oldName, models[i].id);
          models[i].id = generateFullId(name, suffix);
        }
        models[i].name = name;
      }
    }
    
    catalog.content.models = models;
    catalog.updatedAt = new Date().toISOString();
    saveCatalog(catalog);
    
    refreshUI();
    closeModelGroupModal();
    showToast('Model renamed!', 'success');
  } else {
    // Check if model name already exists
    const existingGroup = groups.find(g => g.name.toLowerCase() === name.toLowerCase());
    if (existingGroup) {
      showToast('A model with this name already exists', 'error');
      return;
    }
    
    // Store pending model name and open variant modal
    currentModelGroupName = name;
    window._pendingModelName = name;
    
    closeModelGroupModal();
    openVariantModalForNewModel();
  }
}

function handleDeleteModelGroup(groupIndex) {
  if (!confirm('Delete this model and all its variants?')) return;
  
  const catalog = getCatalog(currentCatalogId);
  const groups = groupModelsByName(catalog.content.models || []);
  const groupName = groups[groupIndex].name;
  
  // Remove all models with this name
  catalog.content.models = catalog.content.models.filter(m => m.name !== groupName);
  catalog.updatedAt = new Date().toISOString();
  saveCatalog(catalog);
  
  refreshUI();
  showToast('Model deleted', 'info');
}

// ==================== VARIANT MODAL ====================

function openVariantModal(groupIndex, variantIndex = -1) {
  const catalog = getCatalog(currentCatalogId);
  const groups = groupModelsByName(catalog.content.models || []);
  const group = groups[groupIndex];
  
  editingVariantModelGroupIndex = groupIndex;
  editingVariantIndex = variantIndex;
  currentModelGroupName = group.name;
  
  elements.variantModal.classList.remove('hidden');
  
  if (variantIndex >= 0) {
    // Editing existing variant
    elements.variantModalTitle.textContent = 'Edit Variant';
    const variant = group.variants[variantIndex];
    populateVariantForm(variant);
  } else {
    // Adding new variant - pre-populate from existing variant if available
    elements.variantModalTitle.textContent = 'Add Variant';
    if (group.variants.length > 0) {
      // Pre-populate from first existing variant
      const existingVariant = group.variants[0];
      resetVariantFormWithPrePopulation(existingVariant);
    } else {
      resetVariantForm();
    }
  }
  
  updateVariantIdPreview();
}

function openVariantModalForNewModel() {
  editingVariantIndex = -1;
  editingVariantModelGroupIndex = -1;
  elements.variantModal.classList.remove('hidden');
  elements.variantModalTitle.textContent = 'Add Variant';
  resetVariantForm();
  updateVariantIdPreview();
}

function closeVariantModal() {
  elements.variantModal.classList.add('hidden');
  editingVariantModelGroupIndex = -1;
  editingVariantIndex = -1;
  window._pendingModelName = null;
  resetVariantForm();
}

function resetVariantForm() {
  elements.variantForm.reset();
  document.getElementById('variant-id-suffix').value = '';
  document.getElementById('variant-version').value = '1.0.0';
  document.getElementById('variant-publisher').value = '';
  document.getElementById('variant-license').value = '';
  document.getElementById('variant-license-uri').value = '';
  document.getElementById('variant-license-text').value = '';
  
  document.getElementById('variant-ep-list').innerHTML = `
    <div class="ep-item">
      <input type="text" class="ep-input" placeholder="e.g., CPUExecutionProvider" value="CPUExecutionProvider">
      <button type="button" class="btn btn-icon remove-ep">&times;</button>
    </div>
  `;
  
  document.getElementById('variant-files-list').innerHTML = `
    <div class="file-item">
      <input type="text" class="file-name" placeholder="model.onnx" required>
      <input type="url" class="file-uri" placeholder="https://... (optional)">
      <input type="text" class="file-sha" placeholder="SHA256 hash" pattern="^[a-fA-F0-9]{64}$" required>
      <button type="button" class="btn btn-icon remove-file">&times;</button>
    </div>
  `;
  
  document.getElementById('variant-packages-list').innerHTML = `
    <div class="package-item">
      <input type="text" class="package-family" placeholder="Package Family Name" required>
      <input type="url" class="package-uri" placeholder="https://..." required>
      <input type="text" class="package-sha" placeholder="SHA256 hash (required for HTTPS)" pattern="^[a-fA-F0-9]{64}$">
      <button type="button" class="btn btn-icon remove-package">&times;</button>
    </div>
  `;
  
  document.querySelector('input[name="variant-dist-type"][value="files"]').checked = true;
  document.getElementById('variant-files-section').classList.remove('hidden');
  document.getElementById('variant-packages-section').classList.add('hidden');
}

function resetVariantFormWithPrePopulation(existingVariant) {
  // Reset the form first
  resetVariantForm();
  
  // Pre-populate from existing variant (but not the variant-specific fields like ID suffix, files, etc.)
  if (existingVariant) {
    document.getElementById('variant-publisher').value = existingVariant.publisher || '';
    document.getElementById('variant-license').value = existingVariant.license || '';
    document.getElementById('variant-license-uri').value = existingVariant.licenseUri || '';
    document.getElementById('variant-license-text').value = existingVariant.licenseText || '';
    document.getElementById('variant-version').value = existingVariant.version || '1.0.0';
    
    // Pre-populate execution providers
    if (existingVariant.executionProviders && existingVariant.executionProviders.length > 0) {
      document.getElementById('variant-ep-list').innerHTML = existingVariant.executionProviders.map(ep => `
        <div class="ep-item">
          <input type="text" class="ep-input" placeholder="e.g., CPUExecutionProvider" value="${escapeHtml(ep.name)}">
          <button type="button" class="btn btn-icon remove-ep">&times;</button>
        </div>
      `).join('');
    }
  }
}

function populateVariantForm(variant) {
  document.getElementById('variant-id-suffix').value = variant.idSuffix || '';
  document.getElementById('variant-version').value = variant.version || '1.0.0';
  document.getElementById('variant-size').value = variant.modelSizeBytes || '';
  document.getElementById('variant-uri').value = variant.uri || '';
  
  // Populate from variant data
  document.getElementById('variant-publisher').value = variant.publisher || '';
  document.getElementById('variant-license').value = variant.license || '';
  document.getElementById('variant-license-uri').value = variant.licenseUri || '';
  document.getElementById('variant-license-text').value = variant.licenseText || '';
  
  // Execution providers
  if (variant.executionProviders && variant.executionProviders.length > 0) {
    document.getElementById('variant-ep-list').innerHTML = variant.executionProviders.map(ep => `
      <div class="ep-item">
        <input type="text" class="ep-input" placeholder="e.g., CPUExecutionProvider" value="${escapeHtml(ep.name)}">
        <button type="button" class="btn btn-icon remove-ep">&times;</button>
      </div>
    `).join('');
  }
  
  const hasPackages = variant.packages && variant.packages.length > 0;
  document.querySelector(`input[name="variant-dist-type"][value="${hasPackages ? 'packages' : 'files'}"]`).checked = true;
  document.getElementById('variant-files-section').classList.toggle('hidden', hasPackages);
  document.getElementById('variant-packages-section').classList.toggle('hidden', !hasPackages);
  
  if (variant.files && variant.files.length > 0) {
    document.getElementById('variant-files-list').innerHTML = variant.files.map(file => `
      <div class="file-item">
        <input type="text" class="file-name" placeholder="model.onnx" value="${escapeHtml(file.name)}" required>
        <input type="url" class="file-uri" placeholder="https://... (optional)" value="${escapeHtml(file.uri || '')}">
        <input type="text" class="file-sha" placeholder="SHA256 hash" value="${escapeHtml(file.sha256)}" pattern="^[a-fA-F0-9]{64}$" required>
        <button type="button" class="btn btn-icon remove-file">&times;</button>
      </div>
    `).join('');
  }
  
  if (variant.packages && variant.packages.length > 0) {
    document.getElementById('variant-packages-list').innerHTML = variant.packages.map(pkg => `
      <div class="package-item">
        <input type="text" class="package-family" placeholder="Package Family Name" value="${escapeHtml(pkg.packageFamilyName)}" required>
        <input type="url" class="package-uri" placeholder="https://..." value="${escapeHtml(pkg.uri)}" required>
        <input type="text" class="package-sha" placeholder="SHA256 hash" value="${escapeHtml(pkg.sha256 || '')}" pattern="^[a-fA-F0-9]{64}$">
        <button type="button" class="btn btn-icon remove-package">&times;</button>
      </div>
    `).join('');
  }
}

function updateVariantIdPreview() {
  const suffix = document.getElementById('variant-id-suffix').value.trim();
  const fullId = generateFullId(currentModelGroupName, suffix);
  elements.variantFullIdPreview.textContent = fullId;
}

function handleSaveVariant() {
  const suffix = document.getElementById('variant-id-suffix').value.trim();
  const version = document.getElementById('variant-version').value.trim();
  const publisher = document.getElementById('variant-publisher').value.trim();
  const license = document.getElementById('variant-license').value.trim();
  const licenseUri = document.getElementById('variant-license-uri').value.trim();
  const licenseText = document.getElementById('variant-license-text').value.trim();
  const size = document.getElementById('variant-size').value;
  const uri = document.getElementById('variant-uri').value.trim();
  
  const distType = document.querySelector('input[name="variant-dist-type"]:checked').value;
  
  // Collect execution providers
  const executionProviders = [];
  document.querySelectorAll('#variant-ep-list .ep-input').forEach(input => {
    const epName = input.value.trim();
    if (epName) executionProviders.push({ name: epName });
  });
  
  // Validation
  if (!version) {
    showToast('Version is required', 'error');
    return;
  }
  if (!publisher) {
    showToast('Publisher is required', 'error');
    return;
  }
  if (!license) {
    showToast('License is required', 'error');
    return;
  }
  if (executionProviders.length === 0) {
    showToast('At least one execution provider is required', 'error');
    return;
  }
  
  // Collect files or packages
  let files = null;
  let packages = null;
  
  if (distType === 'files') {
    files = [];
    document.querySelectorAll('#variant-files-list .file-item').forEach(item => {
      const name = item.querySelector('.file-name').value.trim();
      const fileUri = item.querySelector('.file-uri').value.trim();
      const sha256 = item.querySelector('.file-sha').value.trim();
      
      if (name) {
        const file = { name, sha256 };
        if (fileUri) file.uri = fileUri;
        files.push(file);
      }
    });
    
    if (files.length === 0) {
      showToast('At least one file is required', 'error');
      return;
    }
    
    for (const file of files) {
      if (!file.sha256 || !/^[a-fA-F0-9]{64}$/.test(file.sha256)) {
        showToast('Valid SHA256 hash required for all files', 'error');
        return;
      }
    }
  } else {
    packages = [];
    document.querySelectorAll('#variant-packages-list .package-item').forEach(item => {
      const packageFamilyName = item.querySelector('.package-family').value.trim();
      const pkgUri = item.querySelector('.package-uri').value.trim();
      const sha256 = item.querySelector('.package-sha').value.trim();
      
      if (packageFamilyName && pkgUri) {
        const pkg = { packageFamilyName, uri: pkgUri };
        if (sha256) pkg.sha256 = sha256;
        packages.push(pkg);
      }
    });
    
    if (packages.length === 0) {
      showToast('At least one package is required', 'error');
      return;
    }
  }
  
  const catalog = getCatalog(currentCatalogId);
  if (!catalog.content.models) catalog.content.models = [];
  
  const fullId = generateFullId(currentModelGroupName, suffix);
  
  // Check for pending new model (new model without existing variants)
  if (window._pendingModelName) {
    const newModel = {
      id: fullId,
      name: window._pendingModelName,
      version,
      publisher,
      executionProviders,
      license
    };
    
    if (licenseUri) newModel.licenseUri = licenseUri;
    if (licenseText) newModel.licenseText = licenseText;
    if (size) newModel.modelSizeBytes = parseInt(size);
    if (uri) newModel.uri = uri;
    if (files) newModel.files = files;
    if (packages) newModel.packages = packages;
    
    catalog.content.models.push(newModel);
    window._pendingModelName = null;
  } else {
    // Editing/adding to existing group
    const groups = groupModelsByName(catalog.content.models);
    const group = groups[editingVariantModelGroupIndex];
    
    if (editingVariantIndex >= 0) {
      // Editing existing variant
      const oldId = group.variants[editingVariantIndex].id;
      const modelIndex = catalog.content.models.findIndex(m => m.id === oldId);
      
      if (modelIndex >= 0) {
        catalog.content.models[modelIndex].id = fullId;
        catalog.content.models[modelIndex].version = version;
        catalog.content.models[modelIndex].publisher = publisher;
        catalog.content.models[modelIndex].license = license;
        catalog.content.models[modelIndex].licenseUri = licenseUri || undefined;
        catalog.content.models[modelIndex].licenseText = licenseText || undefined;
        catalog.content.models[modelIndex].executionProviders = executionProviders;
        catalog.content.models[modelIndex].modelSizeBytes = size ? parseInt(size) : undefined;
        catalog.content.models[modelIndex].uri = uri || undefined;
        
        if (files) {
          catalog.content.models[modelIndex].files = files;
          delete catalog.content.models[modelIndex].packages;
        } else {
          catalog.content.models[modelIndex].packages = packages;
          delete catalog.content.models[modelIndex].files;
        }
      }
    } else {
      // Adding new variant
      // Check for duplicate ID
      if (catalog.content.models.some(m => m.id === fullId)) {
        showToast('A variant with this ID already exists', 'error');
        return;
      }
      
      const newModel = {
        id: fullId,
        name: group.name,
        version,
        publisher,
        executionProviders,
        license
      };
      
      if (licenseUri) newModel.licenseUri = licenseUri;
      if (licenseText) newModel.licenseText = licenseText;
      if (size) newModel.modelSizeBytes = parseInt(size);
      if (uri) newModel.uri = uri;
      if (files) newModel.files = files;
      if (packages) newModel.packages = packages;
      
      catalog.content.models.push(newModel);
    }
  }
  
  catalog.updatedAt = new Date().toISOString();
  saveCatalog(catalog);
  
  refreshUI();
  closeVariantModal();
  showToast(editingVariantIndex >= 0 ? 'Variant updated!' : 'Variant added!', 'success');
}

function handleDeleteVariant(groupIndex, variantIndex) {
  if (!confirm('Delete this variant?')) return;
  
  const catalog = getCatalog(currentCatalogId);
  const groups = groupModelsByName(catalog.content.models);
  const variantId = groups[groupIndex].variants[variantIndex].id;
  
  catalog.content.models = catalog.content.models.filter(m => m.id !== variantId);
  catalog.updatedAt = new Date().toISOString();
  saveCatalog(catalog);
  
  refreshUI();
  showToast('Variant deleted', 'info');
}

// ==================== HELPERS ====================

function addExecutionProviderInput(listId) {
  const list = document.getElementById(listId);
  const div = document.createElement('div');
  div.className = 'ep-item';
  div.innerHTML = `
    <input type="text" class="ep-input" placeholder="e.g., CPUExecutionProvider">
    <button type="button" class="btn btn-icon remove-ep">&times;</button>
  `;
  list.appendChild(div);
}

function addFileInput(listId) {
  const list = document.getElementById(listId);
  const div = document.createElement('div');
  div.className = 'file-item';
  div.innerHTML = `
    <input type="text" class="file-name" placeholder="model.onnx" required>
    <input type="url" class="file-uri" placeholder="https://... (optional)">
    <input type="text" class="file-sha" placeholder="SHA256 hash" pattern="^[a-fA-F0-9]{64}$" required>
    <button type="button" class="btn btn-icon remove-file">&times;</button>
  `;
  list.appendChild(div);
}

function addPackageInput(listId) {
  const list = document.getElementById(listId);
  const div = document.createElement('div');
  div.className = 'package-item';
  div.innerHTML = `
    <input type="text" class="package-family" placeholder="Package Family Name" required>
    <input type="url" class="package-uri" placeholder="https://..." required>
    <input type="text" class="package-sha" placeholder="SHA256 hash (required for HTTPS)" pattern="^[a-fA-F0-9]{64}$">
    <button type="button" class="btn btn-icon remove-package">&times;</button>
  `;
  list.appendChild(div);
}

function refreshUI() {
  const catalog = getCatalog(currentCatalogId);
  const jsonStr = JSON.stringify(catalog.content, null, 2);
  monacoEditor.setValue(jsonStr);
  monacoEditorSplit.setValue(jsonStr);
  renderModelGroups();
  renderCatalogList();
  updateModelSelect();
  updateCodeSample();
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

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', init);
