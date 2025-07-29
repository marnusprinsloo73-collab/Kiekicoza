// Simple currency formatting utility for South African Rand
export const formatPrice = (price: number | string): string => {
  const numPrice = typeof price === 'string' ? parseFloat(price) : price;
  if (isNaN(numPrice)) return 'R0.00';
  return `R${numPrice.toFixed(2)}`;
};

export const parsePrice = (priceString: string): number => {
  const cleaned = priceString.replace(/[R\s,]/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
};