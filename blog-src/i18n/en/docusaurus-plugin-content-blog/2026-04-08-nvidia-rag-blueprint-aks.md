---
title: "Running the NVIDIA RAG Blueprint on AKS — What One Helm Command Taught Me"
authors: rintaro
tags: [engineering, ai]
description: "Notes from a hands-on session deploying the NVIDIA RAG Blueprint on Azure Kubernetes Service: how the RAG pipeline is put together, what the GPU Operator does, how multimodal ingestion works, and why OCR is still needed after chart detection."
---

At **Microsoft AI Tour for Partners** I took part in "RAG Pipeline with Nemotron on AKS," a hands-on session run by NVIDIA. The session combined the Azure and NVIDIA stacks, and we got to type the commands and bring the system up ourselves.

A few Helm commands were enough to start LLM inference, a vector database and a document ingestion pipeline together, along with a UI for asking questions about a PDF. It gave me more to think about than I expected.

Here is what I noticed along the way.

<!-- truncate -->

---

## What we did

We prepared a Kubernetes cluster on AKS (Azure Kubernetes Service) and deployed the NVIDIA GPU Operator and the RAG Blueprint with Helm. By the end, we could upload a PDF in the browser and ask, "What are the main topics of this document?"

In simple terms, the setup looks like this.

```
Azure
  └── AKS (managed Kubernetes)
        ├── NVIDIA GPU Operator (manages GPUs as Kubernetes resources)
        └── NVIDIA RAG Blueprint (deployed in one go with Helm)
              ├── NIM (LLM inference)
              ├── Embedding model
              ├── nv-ingest (document ingestion pipeline)
              ├── Milvus (vector DB)
              ├── Redis (session management)
              └── Frontend UI
```

This is the architecture diagram shown in the session. Under the theme "Enterprise RAG: multimodal data extraction from PDFs," it lays out the whole pipeline for drawing knowledge out of trillions of PDFs.

![NVIDIA enterprise RAG architecture](/img/nvidia-kaas.jpg)

---

## Task 1: Environment setup — what `az aks get-credentials` does

The first task is to open Azure Cloud Shell, set the environment variables and connect to the AKS cluster.

```bash
az extension add --name aks-preview
export NGC_API_KEY=<YOUR NVIDIA API KEY>
export RESOURCE_GROUP=ResourceGroup1lod60651116
export CLUSTER_NAME=rag-demo
export NAMESPACE=rag

az aks get-credentials --resource-group $RESOURCE_GROUP --name $CLUSTER_NAME
```

`az aks get-credentials` rewrites `~/.kube/config` so that your local `kubectl` points at the cluster in Azure. Every `kubectl` command after that runs against that cluster. You operate Kubernetes in the cloud as if it were local, which is part of what makes AKS pleasant to use.

---

## Task 2: NVIDIA GPU Operator — turning GPUs into Kubernetes resources

```bash
helm repo add nvidia https://helm.ngc.nvidia.com/nvidia --pass-credentials && helm repo update
helm install --create-namespace --namespace gpu-operator nvidia/gpu-operator --wait --generate-name
kubectl get pods -n gpu-operator
```

The GPU Operator lets Kubernetes handle GPUs as `nvidia.com/gpu`. Without it, the following way of assigning GPUs to a Pod does not work.

```yaml
resources:
  limits:
    nvidia.com/gpu: 2
```

You can request GPUs in the same way as CPU and memory because the operator automates driver installation and device plugin registration.

**What I paid attention to**: you have to wait until every Pod is `Running`, and at first I found it hard to tell `Init:0/1` and `PodInitializing` apart from `Running`. Watching the state live with `kubectl get pods -n gpu-operator -w` gave me a feel for the Pod lifecycle.

---

## Task 3: Deploying the RAG Blueprint — why the Helm command is so long

```bash
helm upgrade --install rag --create-namespace --namespace $NAMESPACE \
  https://helm.ngc.nvidia.com/nvidia/blueprint/charts/nvidia-blueprint-rag-v2.3.0.tgz \
  --set imagePullSecret.password=$NGC_API_KEY \
  --set ngcApiSecret.password=$NGC_API_KEY \
  --set nim-llm.resources.limits."nvidia\.com/gpu"=2 \
  --set nv-ingest.nemoretriever-graphic-elements-v1.deployed=false \
  --set nv-ingest.nemoretriever-table-structure-v1.deployed=false \
  --set nv-ingest.paddleocr-nim.deployed=false \
  --set nv-ingest.nemoretriever-ocr.deployed=false \
  --set nvidia-nim-llama-32-nv-rerankqa-1b-v2.enabled=false \
  --set ingestor-server.envVars.APP_NVINGEST_EXTRACTTEXT=True \
  --set ingestor-server.envVars.APP_NVINGEST_EXTRACTINFOGRAPHICS=False \
  --set ingestor-server.envVars.APP_NVINGEST_EXTRACTTABLES=False \
  --set ingestor-server.envVars.APP_NVINGEST_EXTRACTCHARTS=False
```

The number of options is daunting, but read through it and you see that the command is selectively switching off the components that need a GPU.

| Switched off | Reason |
|---|---|
| `nemoretriever-graphic-elements-v1` | Chart and figure detection model, needs a GPU |
| `nemoretriever-table-structure-v1` | Table structure model, needs a GPU |
| `paddleocr-nim` / `nemoretriever-ocr` | OCR, needs a GPU |
| `rerankqa` | Reranking model, needs a GPU |
| `ENABLEGPUINDEX` / `ENABLEGPUSEARCH` | GPU acceleration for vector search |

In other words, what we ran was a **minimal, text-only configuration** of the RAG Blueprint. The length of the switched-off list tells you, in reverse, what the full configuration can do.

---

## An observation: why is OCR needed after chart detection?

One thing puzzled me during the session. There is already `graphic-elements` for charts and `table-structure` for tables, so why is separate OCR needed?

It works like this.

```
Detect the chart image (graphic-elements)
    ↓  recognizes "there is a chart here"
Read the text inside the chart (OCR)
    ↓  gets "X axis: 2020-2024", "Y axis: revenue"
Store it as text in the vector DB
```

```
Recognize the table structure (table-structure)
    ↓  understands how rows, columns and cells relate
Read the text inside the cells (OCR)
    ↓  gets "| Q1 | 1M yen | +5% YoY |"
Store it as text in the vector DB
```

**Structure models understand what is where, but they do not read the characters.** OCR takes care of what is written there. Two kinds of models split the work, each doing its own specialty.

What RAG searches in the end is text, so the information in charts and tables only becomes searchable once it is turned into strings. The two-stage design makes sense.

---

## Task 4: Opening the UI — the LoadBalancer and waiting for the external IP

```bash
kubectl -n $NAMESPACE expose deployment rag-frontend \
  --name=rag-frontend-lb --type=LoadBalancer --port=80 --target-port=3000

kubectl -n $NAMESPACE get svc rag-frontend-lb --watch
```

With the `--watch` flag you can see the external IP being assigned in real time. When `<pending>` turned into an actual IP address, it really felt as though the Azure load balancer had connected to the Kubernetes Service.

Opening the address, I found a working UI where you upload PDFs, create a collection and start asking questions.

---

## What I learned by doing it

### A single Helm chart carries a lot

Setting up the LLM, vector DB, ingestion pipeline and UI separately means a lot of work on configuration, version compatibility and networking. Here it all comes from one Helm chart and its parameters. That is valuable when you are validating a prototype.

Another strength of Helm is that **switching between environments only takes a change of `--set` values**. We turned several components off to save GPU resources, and all of it was controlled with `--set`.

```bash
# Personal or test environment: minimal GPU cost, text only
--set nim-llm.resources.limits."nvidia\.com/gpu"=1
--set nv-ingest.nemoretriever-graphic-elements-v1.deployed=false
--set ingestor-server.envVars.APP_VECTORSTORE_ENABLEGPUINDEX=False

# Commercial or production environment: full configuration, high accuracy
--set nim-llm.resources.limits."nvidia\.com/gpu"=4
--set nv-ingest.nemoretriever-graphic-elements-v1.deployed=true
--set ingestor-server.envVars.APP_VECTORSTORE_ENABLEGPUINDEX=True
```

With the same chart, flipping switches takes you from a low-cost PoC to a full-performance production environment. Managing this by hand tends to scatter configuration files across environments. With Helm, the chart stays the same and you only manage the differences in `values.yaml` or `--set`.

### I am curious about the components we switched off

We ran text only this time, but the full configuration enables multimodal ingestion. It could cover documents that keyword search has never handled well, such as technical papers and financial reports full of tables and charts.

I especially want to try it with Japanese PDFs. How well does PaddleOCR read Japanese? How does nv-ingest's text splitting deal with Japanese phrase boundaries? Even in the text-only configuration, accuracy on Japanese documents is something I want to check.

### While Pods start, it is hard to tell failure from normal

The Pods take about ten minutes to start. When `Init:0/1` or `CrashLoopBackOff` appears, it is hard to know whether something has failed or is still initializing. Knowing the Pod statuses beforehand makes the wait much calmer.

### Handle API keys with care in real work

The session exported the key straight into an environment variable with `export NGC_API_KEY=...`, but doing that in real work is dangerous. You need Kubernetes Secrets or, on Azure, integration with Key Vault. It is worth staying aware of the gap between the convenience of a workshop and the safety that production requires.

---

## What I want to try next

- **Enable the multimodal configuration**: how accuracy changes on PDFs with tables and charts
- **Test with Japanese PDFs**: garbled characters and how text is split
- **Compare with reranking enabled**: measure how answer quality changes
- **Set up Guardrails**: how to configure responses to inappropriate questions

As the shortest way to experience the shape of RAG, this blueprint leaves nothing to complain about. The next step is to run it on our own data.

---

*Environment: Azure Kubernetes Service (AKS) + NVIDIA GPU Operator + NVIDIA RAG Blueprint v2.3.0*
