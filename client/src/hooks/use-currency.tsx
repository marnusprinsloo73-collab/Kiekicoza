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
  const [currentCurrency, setCurrentCurrency] = useState<string>(() => {
    return localStorage.getItem('selectedCurrency') || 'ZAR';
  });

  const { data: exchangeRates = {}, isLoading } = useQuery({
    queryKey: ['exchange-rates'],
    queryFn: fetchExchangeRates,
    staleTime: 1000 * 60 * 60, // 1 hour
    refetchInterval: 1000 * 60 * 60, // Refetch every hour
  });

  const setCurrency = (currency: string) => {
    setCurrentCurrency(currency);
    localStorage.setItem('selectedCurrency', currency);
  };

  const convertPrice = (zarPrice: number, toCurrency?: string): number => {
    const targetCurrency = toCurrency || currentCurrency;
    if (targetCurrency === 'ZAR') return zarPrice;
    
    const rate = exchangeRates[targetCurrency];
    if (!rate) return zarPrice;
    
    return zarPrice * rate;
  };

  const formatPrice = (zarPrice: number, toCurrency?: string): string => {
    const targetCurrency = toCurrency || currentCurrency;
    const convertedPrice = convertPrice(zarPrice, targetCurrency);
    const currencyInfo = SUPPORTED_CURRENCIES.find(c => c.code === targetCurrency);
    
    if (targetCurrency === 'ZAR') {
      return new Intl.NumberFormat('en-ZA', {
        style: 'currency',
        currency: 'ZAR',
      }).format(convertedPrice);
    }
    
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: targetCurrency,
    }).format(convertedPrice);
  };

  // Auto-detect user's currency based on location
  useEffect(() => {
    if (currentCurrency === 'ZAR') {
      try {
        const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const userLocale = navigator.language;
        
        // Auto-detect common currencies based on locale/timezone
        if (userLocale.startsWith('en-US') || userTimezone.includes('America')) {
          setCurrency('USD');
        } else if (userLocale.startsWith('en-GB') || userTimezone.includes('London')) {
          setCurrency('GBP');
        } else if (userTimezone.includes('Europe')) {
          setCurrency('EUR');
        } else if (userTimezone.includes('Australia')) {
          setCurrency('AUD');
        }
      } catch (error) {
        // Keep ZAR as default if detection fails
      }
    }
  }, []);

  return (
    <CurrencyContext.Provider
      value={{
        currentCurrency,
        setCurrency,
        exchangeRates,
        convertPrice,
        formatPrice,
        supportedCurrencies: SUPPORTED_CURRENCIES,
        isLoading,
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