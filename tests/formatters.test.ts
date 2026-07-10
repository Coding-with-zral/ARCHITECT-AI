import { describe, it, expect } from 'vitest';
import { formatKES, getStatusColor, capitalizeFirst, getEnergyRatingColor } from '../src/utils/formatters';

describe('formatKES', () => {
  it('formats zero', () => {
    expect(formatKES(0)).toContain('0');
  });
  it('formats large numbers', () => {
    expect(formatKES(1000000)).toBeTruthy();
  });
  it('formats negative numbers', () => {
    expect(formatKES(-5000)).toBeTruthy();
  });
});

describe('getStatusColor', () => {
  it('returns correct colors for known statuses', () => {
    expect(getStatusColor('draft')).toContain('surface');
    expect(getStatusColor('in_progress')).toContain('blue');
    expect(getStatusColor('approved')).toContain('green');
    expect(getStatusColor('construction')).toContain('purple');
  });
  it('returns default for unknown status', () => {
    expect(getStatusColor('unknown')).toContain('surface');
  });
});

describe('capitalizeFirst', () => {
  it('replaces underscores with spaces', () => {
    expect(capitalizeFirst('hello_world')).toBe('Hello World');
  });
  it('capitalizes first letter of each word', () => {
    expect(capitalizeFirst('foundation')).toBe('Foundation');
  });
});

describe('getEnergyRatingColor', () => {
  it('returns green for A ratings', () => {
    expect(getEnergyRatingColor('A')).toContain('green');
    expect(getEnergyRatingColor('A+')).toContain('green');
  });
  it('returns yellow for C rating', () => {
    expect(getEnergyRatingColor('C')).toContain('yellow');
  });
});
