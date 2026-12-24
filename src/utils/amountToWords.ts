const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitToWords(num: number): string {
  if (num === 0) return '';
  if (num < 20) return ONES[num];
  const ten = Math.floor(num / 10);
  const one = num % 10;
  return `${TENS[ten]}${one ? ` ${ONES[one]}` : ''}`;
}

function threeDigitToWords(num: number): string {
  const hundred = Math.floor(num / 100);
  const rest = num % 100;
  const parts: string[] = [];
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigitToWords(rest));
  return parts.join(' ');
}

function integerToIndianWords(num: number): string {
  if (num === 0) return 'Zero';

  const parts: string[] = [];
  let remaining = Math.floor(num);

  // Support values above 99 Crore gracefully by recursing on crore group
  const crore = Math.floor(remaining / 10000000);
  if (crore > 0) {
    parts.push(`${crore > 99 ? integerToIndianWords(crore) : twoDigitToWords(crore)} Crore`);
    remaining %= 10000000;
  }

  const lakh = Math.floor(remaining / 100000);
  if (lakh > 0) {
    parts.push(`${twoDigitToWords(lakh)} Lakh`);
    remaining %= 100000;
  }

  const thousand = Math.floor(remaining / 1000);
  if (thousand > 0) {
    parts.push(`${twoDigitToWords(thousand)} Thousand`);
    remaining %= 1000;
  }

  if (remaining > 0) {
    parts.push(threeDigitToWords(remaining));
  }

  return parts.join(' ').trim();
}

/**
 * Converts a number into Indian currency words.
 * Example: 5151 -> "Five Thousand One Hundred Fifty One Rupees Only."
 */
export function amountToIndianWords(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return 'Zero Rupees Only.';

  const rounded = Math.round(amount * 100) / 100;
  const rupees = Math.floor(rounded);
  const paise = Math.round((rounded - rupees) * 100);

  if (rupees === 0 && paise === 0) {
    return 'Zero Rupees Only.';
  }

  const parts: string[] = [];
  if (rupees > 0) {
    parts.push(`${integerToIndianWords(rupees)} ${rupees === 1 ? 'Rupee' : 'Rupees'}`);
  }
  if (paise > 0) {
    const prefix = rupees > 0 ? 'and ' : '';
    parts.push(`${prefix}${twoDigitToWords(paise)} Paise`);
  }

  return `${parts.join(' ')} Only.`;
}
