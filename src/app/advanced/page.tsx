'use client';

import { useState } from 'react';

const CODE_EXAMPLES = {
  nexusInit: `import { NexusSDK } from '@avail-project/nexus-core';

// Initialize SDK
const nexusSDK = new NexusSDK({
  network: 'testnet' // or 'mainnet'
});

// Initialize with wallet provider
async function initializeNexus(provider) {
  if (!nexusSDK.isInitialized()) {
    await nexusSDK.initialize(provider);
  }
  return nexusSDK;
}`,

  bridge: `import { NEXUS_EVENTS } from '@avail-project/nexus-core';

async function bridgeUSDC({ sdk, amount, toChainId }) {
  const result = await sdk.bridge(
    {
      token: 'USDC',
      amount: parseUnits(amount, 6),
      toChainId,
    },
    {
      onEvent: (event) => {
        if (event.name === NEXUS_EVENTS.STEPS_LIST) {
          console.log('Steps:', event.args);
        }
        if (event.name === NEXUS_EVENTS.STEP_COMPLETE) {
          console.log('Completed step:', event.args.index);
        }
      },
      onIntentHook: async ({ allow, intent }) => {
        console.log('Intent:', intent);
        await allow(); // Approve the intent
      },
      onAllowanceHook: async ({ allow }) => {
        await allow(['max']); // Approve max allowance
      },
    }
  );

  return result.explorerUrl;
}`,

  unifiedBalance: `// Get unified balance across all chains
const balances = await sdk.getBalancesForBridge();

// Response structure:
// [
//   {
//     symbol: 'USDC',
//     balance: '1234.56',
//     balanceInFiat: 1234.56,
//     breakdown: [
//       { chain: { id: 1, name: 'Ethereum' }, balance: '500' },
//       { chain: { id: 8453, name: 'Base' }, balance: '734.56' },
//     ]
//   }
// ]`,

  bridgeAndExecute: `// Bridge and execute a contract call in one transaction
const result = await sdk.bridgeAndExecute({
  token: 'USDC',
  amount: parseUnits('100', 6),
  toChainId: 8453, // Base
  execute: {
    to: '0x...', // Contract address
    data: encodeFunctionData({
      abi: myContractABI,
      functionName: 'deposit',
      args: [amount],
    }),
    tokenApproval: {
      token: 'USDC',
      amount: parseUnits('100', 6),
    },
  },
});`,

  x402Middleware: `// middleware.ts
import { NextResponse } from 'next/server';

const PROTECTED_ROUTES = {
  '/api/premium': {
    price: '$0.01',
    network: 'base-sepolia',
    asset: 'USDC',
  },
};

export async function middleware(request) {
  const requirement = PROTECTED_ROUTES[request.nextUrl.pathname];

  if (!requirement) return NextResponse.next();

  const paymentHeader = request.headers.get('X-Payment');

  if (!paymentHeader) {
    return new NextResponse(JSON.stringify({
      error: 'Payment Required',
      x402Version: 1,
      paymentRequirements: [{
        scheme: 'exact',
        network: requirement.network,
        maxAmountRequired: requirement.price,
        asset: requirement.asset,
      }],
    }), { status: 402 });
  }

  // Verify and proceed...
}`,

  x402Client: `async function fetchProtectedContent(url) {
  // Initial request
  const response = await fetch(url);

  if (response.status !== 402) {
    return response.json();
  }

  // Parse payment requirements
  const { paymentRequirements } = await response.json();
  const requirement = paymentRequirements[0];

  // Sign payment
  const signature = await signTypedData({
    domain: { name: 'x402 Payment', version: '1' },
    types: {
      Payment: [
        { name: 'resource', type: 'string' },
        { name: 'amount', type: 'string' },
        { name: 'nonce', type: 'string' },
      ],
    },
    message: {
      resource: requirement.resource,
      amount: requirement.maxAmountRequired,
      nonce: crypto.randomUUID(),
    },
  });

  // Retry with payment
  return fetch(url, {
    headers: {
      'X-Payment': JSON.stringify({ signature, amount: requirement.maxAmountRequired }),
    },
  });
}`,
};

type TabKey = keyof typeof CODE_EXAMPLES;

const TABS: { id: TabKey; label: string }[] = [
  { id: 'nexusInit', label: 'SDK Init' },
  { id: 'bridge', label: 'Bridge' },
  { id: 'unifiedBalance', label: 'Balance' },
  { id: 'bridgeAndExecute', label: 'Bridge & Execute' },
  { id: 'x402Middleware', label: 'x402 Server' },
  { id: 'x402Client', label: 'x402 Client' },
];

export default function AdvancedPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('nexusInit');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(CODE_EXAMPLES[activeTab]);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 py-12">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-purple-500/10 rounded-full border border-purple-500/20 mb-6">
            <span className="text-sm text-purple-400 font-medium">Integration Guide</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-4">
            Advanced Integration
          </h1>
          <p className="text-lg text-gray-400 max-w-2xl mx-auto">
            Learn how to integrate the Avail Nexus SDK and x402 payment protocol into your applications.
          </p>
        </div>

        {/* Code Examples */}
        <div className="bg-gray-900 rounded-2xl border border-gray-700 overflow-hidden">
          {/* Tabs */}
          <div className="flex overflow-x-auto border-b border-gray-700">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? 'text-purple-400 border-b-2 border-purple-400 bg-gray-800/50'
                    : 'text-gray-400 hover:text-white hover:bg-gray-800/30'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Code Block */}
          <div className="relative">
            <button
              onClick={handleCopy}
              className="absolute top-4 right-4 px-3 py-1.5 text-sm bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg transition-colors flex items-center gap-2"
            >
              {copied ? (
                <>
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Copied!
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                    />
                  </svg>
                  Copy
                </>
              )}
            </button>
            <pre className="p-6 overflow-x-auto text-sm">
              <code className="text-gray-300">{CODE_EXAMPLES[activeTab]}</code>
            </pre>
          </div>
        </div>

        {/* Resources */}
        <div className="mt-12 grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          <a
            href="https://docs.availproject.org/nexus/nexus-quickstart/nexus-core"
            target="_blank"
            rel="noopener noreferrer"
            className="group p-6 bg-gray-900 rounded-xl border border-gray-800 hover:border-gray-600 transition-all"
          >
            <div className="w-10 h-10 rounded-lg bg-green-500/20 text-green-400 flex items-center justify-center mb-4">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-white mb-2 group-hover:text-green-400 transition-colors">
              Nexus SDK Docs
            </h3>
            <p className="text-sm text-gray-400">
              Complete documentation for the Avail Nexus SDK including all methods and hooks.
            </p>
          </a>

          <a
            href="https://www.x402.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="group p-6 bg-gray-900 rounded-xl border border-gray-800 hover:border-gray-600 transition-all"
          >
            <div className="w-10 h-10 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center mb-4">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-white mb-2 group-hover:text-blue-400 transition-colors">
              x402 Protocol
            </h3>
            <p className="text-sm text-gray-400">
              Learn about HTTP 402 payment protocol for web monetization and API access control.
            </p>
          </a>

          <a
            href="https://github.com/availproject/nexus-nextjs-template"
            target="_blank"
            rel="noopener noreferrer"
            className="group p-6 bg-gray-900 rounded-xl border border-gray-800 hover:border-gray-600 transition-all"
          >
            <div className="w-10 h-10 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center mb-4">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path
                  fillRule="evenodd"
                  d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-white mb-2 group-hover:text-purple-400 transition-colors">
              Next.js Template
            </h3>
            <p className="text-sm text-gray-400">
              Official Next.js template with Nexus SDK integration ready to use.
            </p>
          </a>
        </div>

        {/* API Reference */}
        <div className="mt-12 p-6 bg-gray-900 rounded-xl border border-gray-700">
          <h2 className="text-xl font-bold text-white mb-6">Quick Reference</h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
                Nexus SDK Methods
              </h3>
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <code className="px-2 py-0.5 bg-gray-800 rounded text-green-400">bridge()</code>
                  <span className="text-gray-500">- Simple cross-chain transfer</span>
                </li>
                <li className="flex items-center gap-2">
                  <code className="px-2 py-0.5 bg-gray-800 rounded text-green-400">
                    bridgeAndTransfer()
                  </code>
                  <span className="text-gray-500">- Bridge to different recipient</span>
                </li>
                <li className="flex items-center gap-2">
                  <code className="px-2 py-0.5 bg-gray-800 rounded text-green-400">
                    bridgeAndExecute()
                  </code>
                  <span className="text-gray-500">- Bridge + contract call</span>
                </li>
                <li className="flex items-center gap-2">
                  <code className="px-2 py-0.5 bg-gray-800 rounded text-green-400">swap()</code>
                  <span className="text-gray-500">- Cross-chain swap</span>
                </li>
                <li className="flex items-center gap-2">
                  <code className="px-2 py-0.5 bg-gray-800 rounded text-green-400">
                    getBalancesForBridge()
                  </code>
                  <span className="text-gray-500">- Unified balance view</span>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3">
                x402 HTTP Flow
              </h3>
              <ul className="space-y-2 text-sm text-gray-400">
                <li>1. Client: GET /api/protected</li>
                <li>2. Server: 402 + payment requirements</li>
                <li>3. Client: Sign payment message</li>
                <li>4. Client: GET /api/protected + X-Payment header</li>
                <li>5. Server: Verify signature, return content</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
