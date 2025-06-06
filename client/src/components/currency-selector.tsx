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
  // Since we only support ZAR, display it as a simple indicator
  return (
    <div className="flex items-center text-sm text-muted-foreground">
      <Globe className="w-4 h-4 mr-2" />
      R ZAR
    </div>
  );
}