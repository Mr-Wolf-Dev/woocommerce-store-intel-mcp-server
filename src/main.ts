import { pathToFileURL } from 'node:url';
import { runActorBatch, type WooBillingEvent } from './adapters/apify-actor.js';
import { createConfiguredMcpServer, createWooMcpHttpServer } from './adapters/mcp-server.js';
import { WooHttpClient } from './adapters/woo-http-client.js';
import { runDualModeActor } from './shared/actor-runner.js';
import { createApifyBillingMeter } from './shared/billing-meter.js';

export async function main(): Promise<void> {
  const source = new WooHttpClient();
  const billing = createApifyBillingMeter<WooBillingEvent>();

  await runDualModeActor({
    runBatch: () => runActorBatch(source, billing),
    createMcpServer: () => createWooMcpHttpServer({ source, billing }),
    createStdioMcpServer: () => createConfiguredMcpServer({ source, billing }),
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main();
}
