// Import polyfills first - MUST be before any library imports
import './polyfills';

import { NexusSDK, type EthereumProvider } from '@avail-project/nexus-core';

const isMainnet = process.env.NEXT_PUBLIC_NETWORK === 'mainnet';

export const nexusSDK = new NexusSDK({
  network: isMainnet ? 'mainnet' : 'testnet',
  debug: true, // Enable debug logging
});

let isInitializing = false;

export async function initializeNexus(provider: EthereumProvider): Promise<typeof nexusSDK> {
  if (nexusSDK.isInitialized()) {
    return nexusSDK;
  }

  if (isInitializing) {
    // Wait for ongoing initialization
    await new Promise<void>((resolve) => {
      const check = () => {
        if (nexusSDK.isInitialized()) {
          resolve();
        } else {
          setTimeout(check, 100);
        }
      };
      check();
    });
    return nexusSDK;
  }

  isInitializing = true;
  try {
    await nexusSDK.initialize(provider);
    console.log('[Nexus] SDK initialized successfully');
    return nexusSDK;
  } finally {
    isInitializing = false;
  }
}

export async function deinitNexus(): Promise<void> {
  if (nexusSDK.isInitialized()) {
    await nexusSDK.deinit();
  }
}

export function isNexusInitialized(): boolean {
  return nexusSDK.isInitialized();
}
