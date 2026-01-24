// This file runs before the app starts
// Used to set up polyfills

export async function register() {
  if (typeof window !== 'undefined') {
    // Client-side polyfills
    const { Buffer } = await import('buffer');
    (window as typeof window & { Buffer: typeof Buffer }).Buffer = Buffer;
    (globalThis as typeof globalThis & { Buffer: typeof Buffer }).Buffer = Buffer;
  }
}
