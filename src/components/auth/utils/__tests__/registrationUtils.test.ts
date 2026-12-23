import { describe, it, expect } from 'vitest';
import { formatBirthDate } from '../registrationUtils';

describe('formatBirthDate', () => {
  it('should format Date object correctly', () => {
    const date = new Date('1990-12-25');
    const result = formatBirthDate(date);
    expect(result).toBe('1990-12-25');
  });

  it('should return null for undefined date', () => {
    const result = formatBirthDate(undefined);
    expect(result).toBeNull();
  });

  it('should return null for invalid Date object', () => {
    const result = formatBirthDate(new Date('invalid'));
    expect(result).toBeNull();
  });
});
