import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers/providers";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Nexus x402 Demo - Cross-Chain Payments",
  description: "One-signature cross-chain payments powered by Avail Nexus SDK and x402 protocol",
  keywords: ["x402", "cross-chain", "payments", "Avail", "Nexus", "crypto", "USDC"],
  openGraph: {
    title: "Nexus x402 Demo",
    description: "Cross-chain payments with one signature",
    type: "website",
  },
};

// Inline script to patch Buffer.alloc to add missing methods
const bufferPolyfillScript = `
(function() {
  if (typeof window === 'undefined') return;

  // Polyfill for missing Buffer methods on Uint8Array-based Buffers
  function addBufferMethods(buf) {
    if (!buf) return buf;

    if (!buf.writeUint32BE && !buf.writeUInt32BE) {
      buf.writeUint32BE = buf.writeUInt32BE = function(value, offset) {
        offset = offset || 0;
        this[offset] = (value >>> 24) & 0xff;
        this[offset + 1] = (value >>> 16) & 0xff;
        this[offset + 2] = (value >>> 8) & 0xff;
        this[offset + 3] = value & 0xff;
        return offset + 4;
      };
    }

    if (!buf.readUint32BE && !buf.readUInt32BE) {
      buf.readUint32BE = buf.readUInt32BE = function(offset) {
        offset = offset || 0;
        return ((this[offset] << 24) | (this[offset + 1] << 16) | (this[offset + 2] << 8) | this[offset + 3]) >>> 0;
      };
    }

    if (!buf.writeUint16BE && !buf.writeUInt16BE) {
      buf.writeUint16BE = buf.writeUInt16BE = function(value, offset) {
        offset = offset || 0;
        this[offset] = (value >>> 8) & 0xff;
        this[offset + 1] = value & 0xff;
        return offset + 2;
      };
    }

    if (!buf.readUint16BE && !buf.readUInt16BE) {
      buf.readUint16BE = buf.readUInt16BE = function(offset) {
        offset = offset || 0;
        return (this[offset] << 8) | this[offset + 1];
      };
    }

    return buf;
  }

  // Hook into Uint8Array to add methods
  var OriginalUint8Array = Uint8Array;
  window.Uint8Array = function() {
    var arr = new (Function.prototype.bind.apply(OriginalUint8Array, [null].concat(Array.prototype.slice.call(arguments))));
    return addBufferMethods(arr);
  };
  window.Uint8Array.prototype = OriginalUint8Array.prototype;
  window.Uint8Array.from = function() {
    return addBufferMethods(OriginalUint8Array.from.apply(OriginalUint8Array, arguments));
  };
  window.Uint8Array.of = function() {
    return addBufferMethods(OriginalUint8Array.of.apply(OriginalUint8Array, arguments));
  };
  window.Uint8Array.BYTES_PER_ELEMENT = OriginalUint8Array.BYTES_PER_ELEMENT;
  Object.setPrototypeOf(window.Uint8Array, OriginalUint8Array);

  // Add methods to existing Uint8Array prototype for instances created via subarray, slice etc
  if (!OriginalUint8Array.prototype.writeUint32BE) {
    OriginalUint8Array.prototype.writeUint32BE = OriginalUint8Array.prototype.writeUInt32BE = function(value, offset) {
      offset = offset || 0;
      this[offset] = (value >>> 24) & 0xff;
      this[offset + 1] = (value >>> 16) & 0xff;
      this[offset + 2] = (value >>> 8) & 0xff;
      this[offset + 3] = value & 0xff;
      return offset + 4;
    };
  }

  if (!OriginalUint8Array.prototype.readUint32BE) {
    OriginalUint8Array.prototype.readUint32BE = OriginalUint8Array.prototype.readUInt32BE = function(offset) {
      offset = offset || 0;
      return ((this[offset] << 24) | (this[offset + 1] << 16) | (this[offset + 2] << 8) | this[offset + 3]) >>> 0;
    };
  }

  if (!OriginalUint8Array.prototype.writeUint16BE) {
    OriginalUint8Array.prototype.writeUint16BE = OriginalUint8Array.prototype.writeUInt16BE = function(value, offset) {
      offset = offset || 0;
      this[offset] = (value >>> 8) & 0xff;
      this[offset + 1] = value & 0xff;
      return offset + 2;
    };
  }

  if (!OriginalUint8Array.prototype.readUint16BE) {
    OriginalUint8Array.prototype.readUint16BE = OriginalUint8Array.prototype.readUInt16BE = function(offset) {
      offset = offset || 0;
      return (this[offset] << 8) | this[offset + 1];
    };
  }

  console.log('[Buffer Polyfill] Uint8Array methods patched');
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <script dangerouslySetInnerHTML={{ __html: bufferPolyfillScript }} />
      </head>
      <body className={`${inter.variable} font-sans antialiased bg-gray-950 text-white min-h-screen flex flex-col`}>
        <Providers>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
