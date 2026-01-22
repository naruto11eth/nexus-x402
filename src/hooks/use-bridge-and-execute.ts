'use client';

import { useState, useCallback } from 'react';
import { encodeFunctionData, type Abi } from 'viem';
import { useNexus } from '@/components/providers/nexus-provider';
import type { BridgeStatus } from '@/types/nexus';

interface ExecuteParams {
  token: string;
  amount: bigint;
  toChainId: number;
  contractAddress: `0x${string}`;
  abi: Abi;
  functionName: string;
  args: unknown[];
  tokenApproval?: { token: string; amount: bigint };
}

interface ExecuteResult {
  explorerUrl: string;
  txHash: string;
}

export function useBridgeAndExecute() {
  const { sdk } = useNexus();
  const [status, setStatus] = useState<BridgeStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback(
    async (params: ExecuteParams): Promise<ExecuteResult> => {
      if (!sdk) throw new Error('Nexus SDK not initialized');

      setStatus('bridging');
      setError(null);

      try {
        const calldata = encodeFunctionData({
          abi: params.abi,
          functionName: params.functionName,
          args: params.args,
        });

        // Use type assertions to match SDK's strict types
        const result = await (sdk.bridgeAndExecute as Function)({
          token: params.token,
          amount: params.amount.toString(),
          toChainId: params.toChainId,
          execute: {
            to: params.contractAddress,
            data: calldata,
            tokenApproval: params.tokenApproval ? {
              token: params.tokenApproval.token,
              amount: params.tokenApproval.amount.toString(),
            } : undefined,
          },
        });

        setStatus('success');
        return result as ExecuteResult;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Execution failed';
        setError(errorMessage);
        setStatus('error');
        throw err;
      }
    },
    [sdk]
  );

  const reset = useCallback(() => {
    setStatus('idle');
    setError(null);
  }, []);

  return {
    execute,
    status,
    error,
    reset,
  };
}
