// src/utils/formatters.ts

/**
 * Formats a number to Ethiopian Birr (ETB)
 * Example: 4521.5 -> "ETB 4,521.50"
 */
export const formatETB = (amount: number): string => {
  return new Intl.NumberFormat('en-ET', {
    style: 'currency',
    currency: 'ETB',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

/**
 * Formats standard numbers with commas (useful for stock/quantities)
 * Example: 1245 -> "1,245"
 */
export const formatNumber = (num: number): string => {
  return new Intl.NumberFormat('en-US').format(num);
};

/**
 * Formats a database timestamp into a readable date and time
 * Example: "Oct 12, 2023, 02:30 PM"
 */
export const formatDate = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};