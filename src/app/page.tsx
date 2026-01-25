'use client';

import Link from 'next/link';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount } from 'wagmi';

const FEATURES = [
  {
    title: 'One Signature',
    description: 'Complete cross-chain payments with a single signature. No more multi-step transactions.',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
      </svg>
    ),
  },
  {
    title: 'Gas Abstracted',
    description: 'Pay gas in USDC. The protocol handles native token management across all chains.',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    title: '13+ Chains',
    description: 'Seamlessly bridge assets across Ethereum, Arbitrum, Base, Optimism, Polygon, and more.',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
      </svg>
    ),
  },
  {
    title: 'x402 Payment Walls',
    description: 'Monetize APIs and content with HTTP 402 payment requirements. Perfect for AI agents.',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
    ),
  },
];

const DEMO_PAGES = [
  {
    title: 'Cross-Chain Bridge',
    description: 'Bridge USDC across chains with a unified balance view and one-click execution.',
    href: '/cross-chain',
    badge: 'Main Demo',
    color: 'green',
  },
  {
    title: 'Protected Content',
    description: 'Experience x402 payment walls. Pay $0.01 to access protected content.',
    href: '/protected',
    badge: 'x402',
    color: 'blue',
  },
  {
    title: 'Advanced Integration',
    description: 'See the code. Learn how to integrate Nexus SDK and x402 in your own apps.',
    href: '/advanced',
    badge: 'Docs',
    color: 'purple',
  },
];

export default function Home() {
  const { isConnected } = useAccount();

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-green-500/10 via-transparent to-blue-500/10" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(34,197,94,0.15),transparent_50%)]" />

        <div className="relative max-w-6xl mx-auto px-4 py-20 md:py-32">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-green-500/10 rounded-full border border-green-500/20 mb-6">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-sm text-green-400 font-medium">Powered by Avail Nexus</span>
            </div>

            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold text-white mb-6 tracking-tight">
              Cross-Chain Payments<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-emerald-500">
                Made Simple
              </span>
            </h1>

            <p className="text-lg md:text-xl text-gray-400 max-w-2xl mx-auto mb-10">
              One signature. Zero gas worries. Unified balance across 13+ chains.
              Built for the next generation of web3 applications and AI agents.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              {isConnected ? (
                <Link
                  href="/cross-chain"
                  className="px-8 py-4 bg-green-600 hover:bg-green-500 text-white font-semibold rounded-xl transition-colors text-lg"
                >
                  Launch Demo
                </Link>
              ) : (
                <ConnectButton label="Connect Wallet to Start" />
              )}
              <Link
                href="/advanced"
                className="px-8 py-4 bg-gray-800 hover:bg-gray-700 text-white font-semibold rounded-xl transition-colors text-lg border border-gray-700"
              >
                View Integration Guide
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 bg-gray-900/50">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="text-2xl md:text-3xl font-bold text-white text-center mb-12">
            Why Nexus x402?
          </h2>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="p-6 bg-gray-900 rounded-xl border border-gray-800 hover:border-gray-700 transition-colors"
              >
                <div className="w-12 h-12 rounded-lg bg-green-500/10 text-green-400 flex items-center justify-center mb-4">
                  {feature.icon}
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-sm text-gray-400">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Demo Pages */}
      <section className="py-20">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="text-2xl md:text-3xl font-bold text-white text-center mb-4">
            Explore the Demo
          </h2>
          <p className="text-gray-400 text-center mb-12 max-w-xl mx-auto">
            Experience cross-chain payments, x402 payment walls, and see the integration code.
          </p>

          <div className="grid md:grid-cols-3 gap-6">
            {DEMO_PAGES.map((page) => (
              <Link
                key={page.href}
                href={page.href}
                className="group p-6 bg-gray-900 rounded-xl border border-gray-800 hover:border-gray-600 transition-all hover:-translate-y-1"
              >
                <div className="flex items-center gap-2 mb-4">
                  <span
                    className={`px-2 py-1 text-xs font-semibold rounded ${
                      page.color === 'green'
                        ? 'bg-green-500/20 text-green-400'
                        : page.color === 'blue'
                          ? 'bg-blue-500/20 text-blue-400'
                          : 'bg-purple-500/20 text-purple-400'
                    }`}
                  >
                    {page.badge}
                  </span>
                </div>
                <h3 className="text-xl font-semibold text-white mb-2 group-hover:text-green-400 transition-colors">
                  {page.title}
                </h3>
                <p className="text-gray-400 text-sm">{page.description}</p>
                <div className="mt-4 flex items-center gap-2 text-sm text-green-400 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span>Explore</span>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-r from-green-900/20 via-gray-900 to-green-900/20">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">
            Ready to build the future of payments?
          </h2>
          <p className="text-gray-400 mb-8">
            The x402 protocol and Avail Nexus SDK are ready for your applications.
            Start building today.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <a
              href="https://docs.availproject.org/nexus"
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 bg-white text-gray-900 font-semibold rounded-lg hover:bg-gray-100 transition-colors"
            >
              Read the Docs
            </a>
            <a
              href="https://github.com/availproject"
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 bg-gray-800 text-white font-semibold rounded-lg hover:bg-gray-700 transition-colors border border-gray-700"
            >
              View on GitHub
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
