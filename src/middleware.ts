import { Address } from 'viem';
import { paymentMiddleware, Resource, Network } from 'x402-next';

const contractAddress = (process.env.CONTRACT_ADDRESS ||
  '0xF0d60574850F69Caf0c3591fB3D04035AaB77769') as Address;
const network = (process.env.NETWORK || 'base-sepolia') as Network;
const facilitatorUrl = (process.env.NEXT_PUBLIC_FACILITATOR_URL ||
  'https://api.mrdn.finance/v1') as Resource;

export const middleware = paymentMiddleware(
  contractAddress,
  {
    // Payment routes handled by the middleware
    // Note: /api/protected is handled directly in its route for better control
  },
  {
    url: facilitatorUrl,
    createAuthHeaders: async () => {
      // PK for verify/supported, SK for settle (settlement requires secret key)
      const pk = process.env.NEXT_PUBLIC_MERIDIAN_PK;
      const sk = process.env.MERIDIAN_SK || pk; // Fallback to pk if sk not available
      return {
        verify: {
          Authorization: `Bearer ${pk}`,
        },
        settle: {
          Authorization: `Bearer ${sk}`,
        },
        supported: {
          Authorization: `Bearer ${pk}`,
        },
      };
    },
  },
  {
    appLogo: '/tokens/usdc.svg',
    appName: 'Nexus x402 Demo',
  }
);

// Configure which paths the middleware should run on
// Currently empty - /api/protected is handled directly in its route
export const config = {
  matcher: [],
};
