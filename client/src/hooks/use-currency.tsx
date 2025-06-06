import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';

interface ExchangeRates {
  [key: string]: number;
}

interface CurrencyContextType {
  currentCurrency: string;
  setCurrency: (currency: string) => void;
  exchangeRates: ExchangeRates;
  convertPrice: (zarPrice: number, toCurrency?: string) => number;
  formatPrice: (zarPrice: number, toCurrency?: string) => string;
  supportedCurrencies: { code: string; name: string; symbol: string }[];
  isLoading: boolean;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

const SUPPORTED_CURRENCIES = [
  { code: 'ZAR', name: 'South African Rand', symbol: 'R' },
];

// Free exchange rate API (no key required)
const fetchExchangeRates = async (): Promise<ExchangeRates> => {
  try {
    const response = await fetch('https://api.exchangerate-api.com/v4/latest/ZAR');
    if (!response.ok) {
      throw new Error('Failed to fetch exchange rates');
    }
    const data = await response.json();
    return data.rates;
  } catch (error) {
    console.warn('Failed to fetch live exchange rates, using fallback rates');
    // Fallback rates (approximate)
    return {
      ZAR: 1,
      USD: 0.055,
      EUR: 0.051,
      GBP: 0.044,
      AUD: 0.082,
      CAD: 0.074,
      JPY: 8.2,
      CNY: 0.39,
      INR: 4.6,
      NGN: 88.5,
    };
  }
};

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const currentCurrency = 'ZAR'; // Fixed to ZAR only

  const setCurrency = (currency: string) => {
    // No-op since we only support ZAR
  };

  const convertPrice = (zarPrice: number, toCurrency?: string): number => {
    // Always return ZAR price since we only support ZAR
    return zarPrice;
  };

  const formatPrice = (zarPrice: number, toCurrency?: string): string => {
    return new Intl.NumberFormat('en-ZA', {
      style: 'currency',
      currency: 'ZAR',
    }).format(zarPrice);
  };

  return (
    <CurrencyContext.Provider
      value={{
        currentCurrency,
        setCurrency,
        exchangeRates: { ZAR: 1 },
        convertPrice,
        formatPrice,
        supportedCurrencies: SUPPORTED_CURRENCIES,
        isLoading: false,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (context === undefined) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
}