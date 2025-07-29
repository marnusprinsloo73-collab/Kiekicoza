import { Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCurrency } from '@/hooks/use-currency';

export function CurrencySelector() {
  const { currentCurrency, setCurrency, supportedCurrencies, isLoading } = useCurrency();

  const currentCurrencyInfo = supportedCurrencies.find(c => c.code === currentCurrency);

  if (isLoading) {
    return (
      <Button variant="outline" size="sm" disabled>
        <Globe className="w-4 h-4 mr-2" />
        Loading...
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Globe className="w-4 h-4 mr-2" />
          {currentCurrencyInfo?.symbol} {currentCurrency}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {supportedCurrencies.map((currency) => (
          <DropdownMenuItem
            key={currency.code}
            onClick={() => setCurrency(currency.code)}
            className={currentCurrency === currency.code ? 'bg-accent' : ''}
          >
            <span className="mr-2">{currency.symbol}</span>
            <span className="flex-1">{currency.name}</span>
            <span className="text-sm text-muted-foreground">{currency.code}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}