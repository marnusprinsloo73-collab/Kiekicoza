import React, { createContext, useContext, useState, useEffect } from 'react';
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
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦' },
];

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

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentCurrency, setCurrentCurrency] = useState<string>('ZAR');

  React.useEffect(() => {
    const savedCurrency = localStorage.getItem('selectedCurrency');
    if (savedCurrency) {
      setCurrentCurrency(savedCurrency);
    }
  }, []);

  const { data: exchangeRates = {}, isLoading } = useQuery({
    queryKey: ['exchange-rates'],
    queryFn: fetchExchangeRates,
    staleTime: 1000 * 60 * 60 * 4,
    refetchOnWindowFocus: false,
  });

  const setCurrency = React.useCallback((currency: string) => {
    setCurrentCurrency(currency);
    localStorage.setItem('selectedCurrency', currency);
  }, []);

  const convertPrice = React.useCallback((zarPrice: number, toCurrency?: string): number => {
    const targetCurrency = toCurrency || currentCurrency;
    if (targetCurrency === 'ZAR') return zarPrice;
    
    const rate = exchangeRates[targetCurrency];
    return rate ? zarPrice * rate : zarPrice;
  }, [currentCurrency, exchangeRates]);

  const formatPrice = React.useCallback((zarPrice: number, toCurrency?: string): string => {
    const targetCurrency = toCurrency || currentCurrency;
    const convertedPrice = convertPrice(zarPrice, targetCurrency);
    const currency = SUPPORTED_CURRENCIES.find(c => c.code === targetCurrency);
    
    if (!currency) return `R${zarPrice.toFixed(2)}`;
    
    if (targetCurrency === 'JPY' || targetCurrency === 'CNY') {
      return `${currency.symbol}${Math.round(convertedPrice)}`;
    }
    
    return `${currency.symbol}${convertedPrice.toFixed(2)}`;
  }, [currentCurrency, convertPrice]);

  const value = React.useMemo<CurrencyContextType>(() => ({
    currentCurrency,
    setCurrency,
    exchangeRates,
    convertPrice,
    formatPrice,
    supportedCurrencies: SUPPORTED_CURRENCIES,
    isLoading,
  }), [currentCurrency, setCurrency, exchangeRates, convertPrice, formatPrice, isLoading]);

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = (): CurrencyContextType => {
  const context = useContext(CurrencyContext);
  if (context === undefined) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
};