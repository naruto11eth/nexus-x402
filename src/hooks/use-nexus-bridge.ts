'use client';

import { useState, useCallback } from 'react';
import { useNexus } from '@/components/providers/nexus-provider';
import type { BridgeStep, BridgeParams, BridgeResult, BridgeStatus, SimulationResult } from '@/types/nexus';

// Nexus SDK event types
const NEXUS_EVENTS = {
  STEPS_LIST: 'STEPS_LIST',
  STEP_COMPLETE: 'STEP_COMPLETE',
} as const;

interface UseNexusBridgeReturn {
  bridge: (params: BridgeParams) => Promise<BridgeResult | undefined>;
  simulate: (params: BridgeParams) => Promise<SimulationResult>;
  steps: BridgeStep[];
  status: BridgeStatus;
  error: string | null;
  explorerUrl: string | null;
  reset: () => void;
}

export function useNexusBridge(): UseNexusBridgeReturn {
  const { sdk } = useNexus();
  const [steps, setSteps] = useState<BridgeStep[]>([]);
  const [status, setStatus] = useState<BridgeStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [explorerUrl, setExplorerUrl] = useState<string | null>(null);

  const bridge = useCallback(
    async (params: BridgeParams): Promise<BridgeResult | undefined> => {
      if (!sdk) {
        setError('Nexus SDK not initialized');
        return;
      }

      setStatus('bridging');
      setError(null);
      setSteps([
        { id: 'step-1', status: 'active', description: 'Preparing bridge transaction' },
        { id: 'step-2', status: 'pending', description: 'Setting allowances' },
        { id: 'step-3', status: 'pending', description: 'Executing bridge' },
      ]);
      setExplorerUrl(null);

      try {
        // SDK expects: { token, amount (BigInt in smallest units), toChainId }
        // Amount should be BigInt in smallest units (e.g., BigInt(100) for 0.0001 USDC)
        const bridgeParams = {
          token: params.token,
          amount: params.amount, // Already BigInt from caller
          toChainId: params.toChainId,
        };
        console.log('[Nexus] Bridge params:', {
          ...bridgeParams,
          amount: bridgeParams.amount.toString(),
        });

        // Update step
        setSteps((prev) => prev.map((s, i) =>
          i === 0 ? { ...s, status: 'complete' } :
          i === 1 ? { ...s, status: 'active' } : s
        ));

        // Call bridge with onEvent callback as per official docs
        const result = await (sdk.bridge as Function)(bridgeParams, {
          onEvent: (event: { name: string; args?: unknown }) => {
            console.log('[Nexus] Bridge event:', event.name, event.args);
            if (event.name === NEXUS_EVENTS.STEPS_LIST) {
              // Steps list received
              console.log('[Nexus] Steps list:', event.args);
            } else if (event.name === NEXUS_EVENTS.STEP_COMPLETE) {
              const step = event.args as { type?: string; data?: { explorerURL?: string } };
              console.log('[Nexus] Step complete:', step);
              if (step?.type === 'INTENT_SUBMITTED' && step?.data?.explorerURL) {
                console.log('[Nexus] Explorer URL:', step.data.explorerURL);
                setExplorerUrl(step.data.explorerURL);
              }
              // Update UI steps
              setSteps((prev) => {
                const activeIdx = prev.findIndex(s => s.status === 'active');
                if (activeIdx >= 0) {
                  return prev.map((s, i) =>
                    i === activeIdx ? { ...s, status: 'complete' } :
                    i === activeIdx + 1 ? { ...s, status: 'active' } : s
                  );
                }
                return prev;
              });
            }
          },
        });

        console.log('[Nexus] Bridge result:', JSON.stringify(result, (_, v) =>
          typeof v === 'bigint' ? v.toString() : v, 2));

        // SDK returns { success: boolean, explorerUrl?: string, transactionHash?: string, error?: string }
        const bridgeResult = result as BridgeResult;

        if ('success' in bridgeResult && bridgeResult.success === false) {
          setError(bridgeResult.error || 'Bridge failed');
          setStatus('error');
          setSteps((prev) => prev.map((s) =>
            s.status === 'active' ? { ...s, status: 'error' } : s
          ));
          return bridgeResult;
        }

        if ('success' in bridgeResult && bridgeResult.success === true) {
          console.log('[Nexus] Bridge success! Explorer URL:', bridgeResult.explorerUrl);
          setExplorerUrl(bridgeResult.explorerUrl || null);
          setStatus('success');
          setSteps((prev) => prev.map((s) => ({ ...s, status: 'complete' })));
          return bridgeResult;
        }

        // Fallback for unexpected structure
        console.warn('[Nexus] Unexpected bridge result structure:', result);
        setStatus('success');
        setSteps((prev) => prev.map((s) => ({ ...s, status: 'complete' })));
        return bridgeResult;
      } catch (err) {
        console.error('[Nexus] Bridge error:', err);
        const errorMessage = err instanceof Error ? err.message : 'Bridge failed';

        // Check for user rejection
        if (errorMessage.includes('User rejected') ||
            errorMessage.includes('User denied') ||
            errorMessage.includes('cancelled')) {
          setError('Transaction cancelled by user');
        } else {
          setError(errorMessage);
        }

        setStatus('error');
        setSteps((prev) => prev.map((s) =>
          s.status === 'active' ? { ...s, status: 'error' } : s
        ));
        return undefined;
      }
    },
    [sdk]
  );

  const simulate = useCallback(
    async (params: BridgeParams): Promise<SimulationResult> => {
      if (!sdk) throw new Error('Nexus SDK not initialized');

      setStatus('quoting');
      setError(null);

      try {
        // SDK expects: { token, amount (BigInt in smallest units), toChainId }
        const simulateParams = {
          token: params.token,
          amount: params.amount, // Already BigInt from caller
          toChainId: params.toChainId,
        };
        console.log('[Nexus] Simulate params:', {
          ...simulateParams,
          amount: simulateParams.amount.toString(),
        });

        const simulation = await (sdk.simulateBridge as Function)(simulateParams);
        console.log('[Nexus] Simulation response:', JSON.stringify(simulation, (_, v) =>
          typeof v === 'bigint' ? v.toString() : v, 2));

        setStatus('idle');
        return simulation as SimulationResult;
      } catch (err) {
        console.error('[Nexus] Simulation error:', err);
        setStatus('idle');
        const errorMessage = err instanceof Error ? err.message : 'Simulation failed';
        setError(errorMessage);
        throw err;
      }
    },
    [sdk]
  );

  const reset = useCallback(() => {
    setStatus('idle');
    setError(null);
    setSteps([]);
    setExplorerUrl(null);
  }, []);

  return {
    bridge,
    simulate,
    steps,
    status,
    error,
    explorerUrl,
    reset,
  };
}
