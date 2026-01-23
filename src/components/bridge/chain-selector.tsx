'use client';

import { useState, useRef, useEffect } from 'react';
import { CHAIN_LOGOS, type ChainInfo } from '@/config/chains';

interface ChainSelectorProps {
  label: string;
  chains: ChainInfo[];
  selected: ChainInfo;
  onSelect: (chain: ChainInfo) => void;
  disabled?: boolean;
}

export function ChainSelector({ label, chains, selected, onSelect, disabled = false }: ChainSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <label className="block text-sm font-medium text-gray-400 mb-2">{label}</label>
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={`w-full flex items-center gap-3 p-3 bg-gray-800 rounded-lg border border-gray-600 transition-all ${
          disabled
            ? 'opacity-50 cursor-not-allowed'
            : 'hover:border-gray-500 focus:border-green-500 focus:ring-1 focus:ring-green-500'
        }`}
      >
        <div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center overflow-hidden">
          <img
            src={selected.logo}
            alt={selected.name}
            className="w-6 h-6"
            onError={(e) => {
              e.currentTarget.src = '/chains/default.svg';
            }}
          />
        </div>
        <span className="flex-1 text-left text-white font-medium">{selected.name}</span>
        <svg
          className={`w-5 h-5 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute z-50 w-full mt-2 py-1 bg-gray-800 rounded-lg border border-gray-600 shadow-xl max-h-64 overflow-y-auto">
          {chains.map((chain) => (
            <button
              key={chain.id}
              type="button"
              onClick={() => {
                onSelect(chain);
                setIsOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-2 transition-colors ${
                chain.id === selected.id
                  ? 'bg-green-600/20 text-green-400'
                  : 'hover:bg-gray-700 text-white'
              }`}
            >
              <div className="w-6 h-6 rounded-full bg-gray-700 flex items-center justify-center overflow-hidden">
                <img
                  src={chain.logo}
                  alt={chain.name}
                  className="w-5 h-5"
                  onError={(e) => {
                    e.currentTarget.src = '/chains/default.svg';
                  }}
                />
              </div>
              <span className="font-medium">{chain.name}</span>
              {chain.id === selected.id && (
                <svg className="w-4 h-4 ml-auto" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
