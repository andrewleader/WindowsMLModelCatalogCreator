// JSON Schema for validation
export const modelCatalogSchema = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "WinML Model Catalog Schema",
  "description": "JSON schema for WindowsML Model catalog configuration",
  "type": "object",
  "required": ["models"],
  "properties": {
    "models": {
      "type": "array",
      "description": "Array of machine learning models in the catalog",
      "items": {
        "$ref": "#/$defs/Model"
      }
    }
  },
  "$defs": {
    "Model": {
      "type": "object",
      "required": ["id", "name", "version", "publisher", "executionProviders", "license"],
      "properties": {
        "id": { "type": "string" },
        "name": { "type": "string" },
        "version": { "type": "string" },
        "publisher": { "type": "string" },
        "executionProviders": {
          "type": "array",
          "items": { "$ref": "#/$defs/ExecutionProvider" }
        },
        "modelSizeBytes": { "type": "integer", "minimum": 0 },
        "license": { "type": "string" },
        "licenseUri": { "type": "string", "format": "uri" },
        "licenseText": { "type": "string" },
        "uri": { "type": "string", "format": "uri" },
        "files": {
          "type": "array",
          "items": { "$ref": "#/$defs/File" }
        },
        "packages": {
          "type": "array",
          "items": { "$ref": "#/$defs/Package" }
        }
      }
    },
    "File": {
      "type": "object",
      "required": ["name", "sha256"],
      "properties": {
        "name": { "type": "string" },
        "uri": { "type": "string", "format": "uri" },
        "sha256": { "type": "string", "pattern": "^[a-fA-F0-9]{64}$" }
      }
    },
    "Package": {
      "type": "object",
      "required": ["packageFamilyName", "uri"],
      "properties": {
        "packageFamilyName": { "type": "string" },
        "uri": { "type": "string", "format": "uri" },
        "sha256": { "type": "string", "pattern": "^[a-fA-F0-9]{64}$" }
      }
    },
    "ExecutionProvider": {
      "type": "object",
      "required": ["name"],
      "properties": {
        "name": { "type": "string" }
      }
    }
  }
};

// Common execution providers
export const commonExecutionProviders = [
  'CPUExecutionProvider',
  'DmlExecutionProvider',
  'CUDAExecutionProvider',
  'TensorrtExecutionProvider',
  'QNNExecutionProvider',
  'CoreMLExecutionProvider'
];

// Common license types
export const commonLicenses = [
  'MIT',
  'Apache-2.0',
  'BSD-3-Clause',
  'BSD-2-Clause',
  'GPL-3.0',
  'LGPL-3.0',
  'MPL-2.0',
  'CC-BY-4.0',
  'CC-BY-NC-4.0',
  'Proprietary'
];

// Create empty model template
export function createEmptyModel() {
  return {
    id: '',
    name: '',
    version: '1.0.0',
    publisher: '',
    executionProviders: [{ name: 'CPUExecutionProvider' }],
    license: 'MIT',
    files: [{ name: '', sha256: '' }]
  };
}

// Validate a single model
export function validateModel(model) {
  const errors = [];
  
  if (!model.id || model.id.trim() === '') {
    errors.push('Model ID is required');
  }
  
  if (!model.name || model.name.trim() === '') {
    errors.push('Model name is required');
  }
  
  if (!model.version || model.version.trim() === '') {
    errors.push('Model version is required');
  }
  
  if (!model.publisher || model.publisher.trim() === '') {
    errors.push('Publisher is required');
  }
  
  if (!model.license || model.license.trim() === '') {
    errors.push('License is required');
  }
  
  if (!model.executionProviders || model.executionProviders.length === 0) {
    errors.push('At least one execution provider is required');
  }
  
  // Check for files or packages
  const hasFiles = model.files && model.files.length > 0;
  const hasPackages = model.packages && model.packages.length > 0;
  
  if (!hasFiles && !hasPackages) {
    errors.push('Either files or packages must be specified');
  }
  
  if (hasFiles && hasPackages) {
    errors.push('Cannot have both files and packages - choose one');
  }
  
  if (hasFiles) {
    model.files.forEach((file, i) => {
      if (!file.name || file.name.trim() === '') {
        errors.push(`File ${i + 1}: name is required`);
      }
      if (!file.sha256 || !/^[a-fA-F0-9]{64}$/.test(file.sha256)) {
        errors.push(`File ${i + 1}: valid SHA256 hash is required (64 hex characters)`);
      }
    });
  }
  
  if (hasPackages) {
    model.packages.forEach((pkg, i) => {
      if (!pkg.packageFamilyName || pkg.packageFamilyName.trim() === '') {
        errors.push(`Package ${i + 1}: package family name is required`);
      }
      if (!pkg.uri || pkg.uri.trim() === '') {
        errors.push(`Package ${i + 1}: URI is required`);
      }
      // SHA256 required for HTTPS URIs
      if (pkg.uri && pkg.uri.startsWith('https://') && (!pkg.sha256 || !/^[a-fA-F0-9]{64}$/.test(pkg.sha256))) {
        errors.push(`Package ${i + 1}: SHA256 hash is required for HTTPS URIs`);
      }
    });
  }
  
  return errors;
}

// Format file size
export function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '—';
  
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
}
