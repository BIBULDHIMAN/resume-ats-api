import crypto from "crypto";
import path from "path";
import { BlobServiceClient } from "@azure/storage-blob";
import { config, isFakeKey } from "../config.js";

let containerClientPromise = null;

function assertAzureConfigured() {
  if (isFakeKey(config.azureConnectionString)) {
    const err = new Error(
      "Azure Blob Storage is not configured yet. Replace AZURE_STORAGE_CONNECTION_STRING in .env with your real key."
    );
    err.status = 503;
    throw err;
  }
}

async function getContainerClient() {
  assertAzureConfigured();

  if (!containerClientPromise) {
    containerClientPromise = (async () => {
      const blobServiceClient = BlobServiceClient.fromConnectionString(
        config.azureConnectionString
      );
      const client = blobServiceClient.getContainerClient(config.azureContainerName);
      await client.createIfNotExists();
      return client;
    })().catch((err) => {
      containerClientPromise = null;
      throw err;
    });
  }

  return containerClientPromise;
}

export function buildBlobKey(userId, originalFileName) {
  const ext = path.extname(originalFileName).toLowerCase() || ".bin";
  const uniqueId = crypto.randomUUID();
  return `${userId}/${uniqueId}${ext}`;
}

export async function uploadToAzure({ blobKey, buffer, mimeType }) {
  const containerClient = await getContainerClient();
  const blockBlobClient = containerClient.getBlockBlobClient(blobKey);

  await blockBlobClient.uploadData(buffer, {
    blobHTTPHeaders: {
      blobContentType: mimeType,
    },
  });

  return blobKey;
}

export async function downloadFromAzure(blobKey) {
  const containerClient = await getContainerClient();
  const blockBlobClient = containerClient.getBlockBlobClient(blobKey);
  return blockBlobClient.download();
}

export async function deleteFromAzure(blobKey) {
  const containerClient = await getContainerClient();
  const blockBlobClient = containerClient.getBlockBlobClient(blobKey);
  await blockBlobClient.deleteIfExists();
}
