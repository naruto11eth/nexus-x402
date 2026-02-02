'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount } from 'wagmi';
import { useDualNexus } from '@/components/providers/dual-nexus-provider';

const NAV_ITEMS = [
  { href: '/', label: 'Home' },
];

function ChainBalance() {
  const { address, chain } = useAccount();
  const { getBalanceForNetwork } = useDualNexus();

  if (!address || !chain) return null;

  const { balance: bridgableBalance, loading } = getBalanceForNetwork(chain.id);

  if (loading) return <span className="text-gray-400 text-sm">...</span>;

  // Get balance for current chain from breakdown
  const usdcAsset = bridgableBalance?.find((b) => b.symbol === 'USDC');
  const chainBalance = usdcAsset?.breakdown?.find((bd) => bd.chain?.id === chain.id);
  const balance = chainBalance?.balance ?? '0';
  const formatted = parseFloat(balance).toFixed(2);

  return (
    <span className="text-white text-sm font-medium">
      {formatted} USDC
    </span>
  );
}

export function Header() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-800 bg-gray-950/80 backdrop-blur-lg">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center">
                <span className="text-white font-bold text-sm">N</span>
              </div>
              <span className="text-lg font-bold text-white">Nexus x402</span>
            </Link>

            {/* Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-green-600/20 text-green-400'
                        : 'text-gray-400 hover:text-white hover:bg-gray-800'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Wallet Connect */}
          <div className="flex items-center gap-4">
            <div className="hidden sm:block">
              <ChainBalance />
            </div>
            <ConnectButton
              chainStatus="icon"
              accountStatus={{
                smallScreen: 'avatar',
                largeScreen: 'full',
              }}
              showBalance={false}
            />
          </div>
        </div>
      </div>

      {/* Mobile Navigation */}
      <nav className="md:hidden flex items-center gap-1 px-4 pb-3 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-green-600/20 text-green-400'
                  : 'text-gray-400 hover:text-white hover:bg-gray-800'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
