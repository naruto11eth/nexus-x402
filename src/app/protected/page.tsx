'use client';

import { useState } from 'react';
import { useAccount } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useX402Payment } from '@/hooks/use-x402-payment';

interface ProtectedContent {
  success: boolean;
  message: string;
  data: {
    secret: string;
    timestamp: string;
    features: string[];
  };
}

export default function ProtectedPage() {
  const { isConnected } = useAccount();
  const { signAndVerifyPayment, status, error } = useX402Payment();
  const isLoading = status === 'signing' || status === 'verifying';

  const [content, setContent] = useState<ProtectedContent | null>(null);
  const [accessError, setAccessError] = useState<string | null>(null);

  const handleAccessContent = async () => {
    setAccessError(null);
    setContent(null);

    try {
      // Sign and verify the payment
      const result = await signAndVerifyPayment({
        amount: '0.01',
        network: 'base-sepolia',
        description: 'Access to premium content',
      });

      if (!result.success) {
        throw new Error(result.error || 'Payment failed');
      }

      // If payment is verified, fetch the protected content
      const response = await fetch('/api/protected', {
        headers: {
          'X-PAYMENT': result.paymentHeader || '',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to access content');
      }

      const data = await response.json();
      setContent(data);
    } catch (err) {
      setAccessError(err instanceof Error ? err.message : 'Failed to access content');
    }
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 py-12">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500/10 rounded-full border border-blue-500/20 mb-6">
            <span className="text-sm text-blue-400 font-medium">x402 Payment Required</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-4">
            Protected Content Demo
          </h1>
          <p className="text-lg text-gray-400 max-w-2xl mx-auto">
            This page demonstrates the x402 payment protocol. Pay $0.01 to access protected content
            with a single signature.
          </p>
        </div>

        {/* Payment Card */}
        <div className="bg-gray-900 rounded-2xl border border-gray-700 overflow-hidden max-w-lg mx-auto">
          {/* Preview Section */}
          <div className="p-6 border-b border-gray-700">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">Premium Access</h2>
                <p className="text-sm text-gray-400">Unlock exclusive content</p>
              </div>
            </div>

            <ul className="space-y-2 text-sm text-gray-400">
              <li className="flex items-center gap-2">
                <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
                Exclusive market insights
              </li>
              <li className="flex items-center gap-2">
                <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
                Real-time price alerts
              </li>
              <li className="flex items-center gap-2">
                <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
                Priority API access
              </li>
              <li className="flex items-center gap-2">
                <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
                Advanced analytics dashboard
              </li>
            </ul>
          </div>

          {/* Payment Section */}
          <div className="p-6 bg-gray-800/50">
            {!isConnected ? (
              <div className="text-center">
                <p className="text-gray-400 mb-4">Connect wallet to pay</p>
                <ConnectButton />
              </div>
            ) : content ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-green-400">
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span className="font-semibold">Access Granted</span>
                </div>
                <div className="p-4 bg-gray-900 rounded-lg">
                  <p className="text-white font-medium mb-2">{content.data.secret}</p>
                  <p className="text-xs text-gray-500">
                    Accessed at: {new Date(content.data.timestamp).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() => setContent(null)}
                  className="w-full py-2 text-gray-400 hover:text-white text-sm transition-colors"
                >
                  Reset Demo
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">Price</span>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold text-white">$0.01</span>
                    <span className="text-sm text-gray-500">USDC</span>
                  </div>
                </div>

                {(error || accessError) && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                    <p className="text-sm text-red-400">{error || accessError}</p>
                  </div>
                )}

                <button
                  onClick={handleAccessContent}
                  disabled={isLoading}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                        />
                      </svg>
                      Processing Payment...
                    </span>
                  ) : (
                    'Pay & Access Content'
                  )}
                </button>

                <p className="text-xs text-gray-500 text-center">
                  You will be asked to sign a message. No on-chain transaction required.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* How it Works */}
        <div className="mt-12 grid md:grid-cols-3 gap-6">
          {[
            {
              step: '1',
              title: 'Request Content',
              description: 'Client makes a request to the protected endpoint',
            },
            {
              step: '2',
              title: 'Sign Payment',
              description: 'Server returns 402 with payment requirements. Client signs payment message.',
            },
            {
              step: '3',
              title: 'Access Granted',
              description: 'Client retries with payment header. Server verifies and grants access.',
            },
          ].map((item) => (
            <div key={item.step} className="p-6 bg-gray-900 rounded-xl border border-gray-800">
              <div className="w-8 h-8 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold mb-3">
                {item.step}
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">{item.title}</h3>
              <p className="text-sm text-gray-400">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
