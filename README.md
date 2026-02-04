# Windows ML Model Catalog Creator

A web-based tool for creating and managing Windows ML Model Catalog JSON files with a visual editor and C# code generation.

## Features

- **📝 Visual Editor**: Create and edit model catalogs without writing JSON manually
- **📋 Raw JSON Editor**: Monaco-powered JSON editor with schema validation
- **🔄 Split View**: See both visual and JSON editors side by side
- **💾 Local Storage**: Your catalogs are saved in your browser automatically
- **📤 Import/Export**: Import existing catalogs or export your work
- **🧑‍💻 C# Code Generation**: Get ready-to-use C# code for consuming your models

## Getting Started

### Prerequisites

- Node.js 18+ and npm

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

This will start a development server at http://localhost:3000

### Build for Production

```bash
npm run build
```

The built files will be in the `dist` folder, ready to be deployed to any static hosting.

## Usage

1. **Create a New Catalog**: Click "New Catalog" in the sidebar
2. **Add Models**: Use the "Add Model" button to open the model form
3. **Fill in Model Details**: 
   - Basic info (ID, name, version, publisher)
   - License information
   - Execution providers (e.g., CPUExecutionProvider, DmlExecutionProvider)
   - Distribution files or packages with SHA256 hashes
4. **Set Catalog URL**: Enter where you'll host the JSON file
5. **Generate Code**: Select a model to see the C# sample code
6. **Export**: Download the JSON file to host on your server

## Model Catalog Schema

The catalog follows the WinML Model Catalog Schema:

```json
{
  "models": [
    {
      "id": "unique-model-id",
      "name": "Model Display Name",
      "version": "1.0.0",
      "publisher": "Your Organization",
      "executionProviders": [
        { "name": "CPUExecutionProvider" }
      ],
      "license": "MIT",
      "files": [
        {
          "name": "model.onnx",
          "uri": "https://your-domain.com/models/model.onnx",
          "sha256": "64-character-hex-hash"
        }
      ]
    }
  ]
}
```

## C# Usage Example

```csharp
using Microsoft.Windows.AI.MachineLearning;
using Windows.Foundation;

// Create a catalog source from your hosted catalog
var source = await ModelCatalogSource.CreateFromUriAsync(
    new Uri("https://your-domain.com/models"));

// Create the catalog with the source
var catalog = new ModelCatalog(new ModelCatalogSource[] { source });

// Find a model by its ID
CatalogModelInfo model = await catalog.FindModelAsync("your-model-id");

// Get an instance of the model (downloads if necessary)
CatalogModelInstanceResult result = await model.GetInstanceAsync();

if (result.Status == CatalogModelInstanceStatus.Available)
{
    string modelPath = result.GetInstance().ModelPaths[0];
    // Use your preferred ML framework to load and run inference
}
```

## License

MIT
