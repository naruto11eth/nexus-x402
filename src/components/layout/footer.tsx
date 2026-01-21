'use client';

import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t border-gray-800 bg-gray-950">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center">
              <span className="text-white font-bold text-xs">N</span>
            </div>
            <span className="text-sm font-medium text-white">Nexus x402 Demo</span>
          </div>

          {/* Links */}
          <div className="flex items-center gap-6 text-sm text-gray-400">
            <Link
              href="https://docs.availproject.org/nexus"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              Nexus Docs
            </Link>
            <Link
              href="https://www.x402.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              x402 Protocol
            </Link>
            <Link
              href="https://github.com/availproject"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              GitHub
            </Link>
          </div>

          {/* Powered By */}
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <span>Powered by</span>
            <Link
              href="https://availproject.org"
              target="_blank"
              rel="noopener noreferrer"
              className="text-green-400 hover:text-green-300 font-medium"
            >
              Avail Nexus
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
