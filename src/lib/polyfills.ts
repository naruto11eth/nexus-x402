// Polyfills for browser environment
// This must be imported before any code that uses Buffer
import { Buffer } from 'buffer';

// Make Buffer available globally for libraries that expect it
if (typeof globalThis !== 'undefined') {
  (globalThis as typeof globalThis & { Buffer: typeof Buffer }).Buffer = Buffer;
}

if (typeof window !== 'undefined') {
  (window as typeof window & { Buffer: typeof Buffer }).Buffer = Buffer;
}

if (typeof global !== 'undefined') {
  (global as typeof global & { Buffer: typeof Buffer }).Buffer = Buffer;
}

export { Buffer };
