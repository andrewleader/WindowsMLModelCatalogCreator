// Code Sample Generator - Generates C# code for using the model catalog

export function generateCodeSample(catalogUrl, model) {
  if (!model) {
    return `// Select a model above to see the sample code`;
  }

  const modelName = model.name || model.id;
  const safeModelId = model.id;

  return `<span class="keyword">using</span> Microsoft.Windows.AI.MachineLearning;
<span class="keyword">using</span> Windows.Foundation;
<span class="keyword">using</span> System;
<span class="keyword">using</span> System.Threading.Tasks;

<span class="comment">// Create a catalog source from your hosted catalog</span>
<span class="keyword">var</span> source = <span class="keyword">await</span> <span class="type">ModelCatalogSource</span>.<span class="method">CreateFromUriAsync</span>(
    <span class="keyword">new</span> <span class="type">Uri</span>(<span class="string">"${catalogUrl || 'https://your-domain.com/models'}"</span>));

<span class="comment">// Create the catalog with the source</span>
<span class="keyword">var</span> catalog = <span class="keyword">new</span> <span class="type">ModelCatalog</span>(<span class="keyword">new</span> <span class="type">ModelCatalogSource</span>[] { source });

<span class="comment">// Find the "${modelName}" model by its ID</span>
<span class="type">CatalogModelInfo</span> model = <span class="keyword">await</span> catalog.<span class="method">FindModelAsync</span>(<span class="string">"${safeModelId}"</span>);

<span class="comment">// Get an instance of the model (downloads if necessary)</span>
<span class="keyword">var</span> progress = <span class="keyword">new</span> <span class="type">Progress</span>&lt;<span class="type">double</span>&gt;(percent =&gt; 
    <span class="type">Console</span>.<span class="method">WriteLine</span>(<span class="string">$"Download progress: {percent:P}"</span>));

<span class="type">CatalogModelInstanceResult</span> result = <span class="keyword">await</span> model.<span class="method">GetInstanceAsync</span>().<span class="method">AsTask</span>(progress);

<span class="keyword">if</span> (result.Status == <span class="type">CatalogModelInstanceStatus</span>.Available)
{
    <span class="type">CatalogModelInstance</span> instance = result.<span class="method">GetInstance</span>();

    <span class="comment">// Get the model path for inference</span>
    <span class="keyword">string</span> modelPath = instance.ModelPaths[<span class="number">0</span>];
    
    <span class="type">Console</span>.<span class="method">WriteLine</span>(<span class="string">$"Model path: {modelPath}"</span>);
    
    <span class="comment">// Now use your preferred ML framework to load and run inference</span>
    <span class="comment">// Example with ONNX Runtime:</span>
    <span class="comment">// var session = new InferenceSession(modelPath);</span>
}
<span class="keyword">else</span>
{
    <span class="type">Console</span>.<span class="method">WriteLine</span>(<span class="string">$"Failed to get model: {result.ExtendedError}"</span>);
    <span class="type">Console</span>.<span class="method">WriteLine</span>(<span class="string">$"Details: {result.DiagnosticText}"</span>);
}`;
}

export function generatePlainCodeSample(catalogUrl, model) {
  if (!model) {
    return `// Select a model above to see the sample code`;
  }

  const modelName = model.name || model.id;
  const safeModelId = model.id;

  return `using Microsoft.Windows.AI.MachineLearning;
using Windows.Foundation;
using System;
using System.Threading.Tasks;

// Create a catalog source from your hosted catalog
var source = await ModelCatalogSource.CreateFromUriAsync(
    new Uri("${catalogUrl || 'https://your-domain.com/models'}"));

// Create the catalog with the source
var catalog = new ModelCatalog(new ModelCatalogSource[] { source });

// Find the "${modelName}" model by its ID
CatalogModelInfo model = await catalog.FindModelAsync("${safeModelId}");

// Get an instance of the model (downloads if necessary)
var progress = new Progress<double>(percent => 
    Console.WriteLine($"Download progress: {percent:P}"));

CatalogModelInstanceResult result = await model.GetInstanceAsync().AsTask(progress);

if (result.Status == CatalogModelInstanceStatus.Available)
{
    CatalogModelInstance instance = result.GetInstance();

    // Get the model path for inference
    string modelPath = instance.ModelPaths[0];
    
    Console.WriteLine($"Model path: {modelPath}");
    
    // Now use your preferred ML framework to load and run inference
    // Example with ONNX Runtime:
    // var session = new InferenceSession(modelPath);
}
else
{
    Console.WriteLine($"Failed to get model: {result.ExtendedError}");
    Console.WriteLine($"Details: {result.DiagnosticText}");
}`;
}
