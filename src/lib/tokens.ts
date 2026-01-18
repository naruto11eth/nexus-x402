export interface Token {
  symbol: string;
  name: string;
  decimals: number;
  icon: string;
  addresses: Record<number, `0x${string}`>;
}

export const SUPPORTED_TOKENS: Token[] = [
  {
    symbol: 'USDC',
    name: 'USD Coin',
    decimals: 6,
    icon: '/tokens/usdc.svg',
    addresses: {
      // Mainnets
      1: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
      8453: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
      42161: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831',
      10: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85',
      137: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359',
      // Testnets
      11155111: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
      84532: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
      421614: '0x75faf114eafb1BDbe2F0316DF893fd58CE46AA4d',
      11155420: '0x5fd84259d66Cd46123540766Be93DFE6D43130D7',
    },
  },
  {
    symbol: 'USDT',
    name: 'Tether USD',
    decimals: 6,
    icon: '/tokens/usdt.svg',
    addresses: {
      1: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
      8453: '0xfde4C96c8593536E31F229EA8f37b2ADa2699bb2',
      42161: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9',
      10: '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58',
      137: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
    },
  },
];

export function getTokenBySymbol(symbol: string): Token | undefined {
  return SUPPORTED_TOKENS.find(t => t.symbol === symbol);
}

export function getTokenAddress(symbol: string, chainId: number): `0x${string}` | undefined {
  const token = getTokenBySymbol(symbol);
  return token?.addresses[chainId];
}
