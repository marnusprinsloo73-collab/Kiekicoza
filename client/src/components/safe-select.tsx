import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface SafeSelectProps {
  value: string | undefined | null;
  onValueChange: (value: string) => void;
  placeholder?: string;
  defaultValue?: string;
  children: React.ReactNode;
  className?: string;
}

export function SafeSelect({ 
  value, 
  onValueChange, 
  placeholder, 
  defaultValue = "none", 
  children,
  className 
}: SafeSelectProps) {
  // Ensure value is never empty string or null/undefined
  const safeValue = value && value.trim() !== "" ? value : defaultValue;
  
  return (
    <Select value={safeValue} onValueChange={onValueChange}>
      <SelectTrigger className={className}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {children}
      </SelectContent>
    </Select>
  );
}