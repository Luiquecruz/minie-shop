import { describe, expect, it } from 'vitest';
import {
  formatBrazilPhone,
  formatCardExpiry,
  formatCardNumber,
  formatCep,
  formatCpf,
  maskCpf,
} from './checkoutMasks';

describe('checkoutMasks', () => {
  it('formats and masks CPF values without leaking raw digits', () => {
    expect(formatCpf('52998224725')).toBe('529.982.247-25');
    expect(formatCpf('529982')).toBe('529.982');
    expect(formatCpf('52998224725999')).toBe('529.982.247-25');

    expect(maskCpf('52998224725')).toBe('***.***.***-25');
    expect(maskCpf('529.982.247-25')).toBe('***.***.***-25');
    expect(maskCpf('1')).toBe('***.***.***-**');
  });

  it('formats CEP postal codes as 00000-000', () => {
    expect(formatCep('01001')).toBe('01001');
    expect(formatCep('01001000')).toBe('01001-000');
    expect(formatCep('01001-00099')).toBe('01001-000');
  });

  it('formats 10- and 11-digit Brazilian phone numbers and preserves DDD 55', () => {
    expect(formatBrazilPhone('11999998888')).toBe('(11) 99999-8888');
    expect(formatBrazilPhone('1133334444')).toBe('(11) 3333-4444');
    expect(formatBrazilPhone('+5511999998888')).toBe('(11) 99999-8888');
    expect(formatBrazilPhone('55999998888')).toBe('(55) 99999-8888');
    expect(formatBrazilPhone('')).toBe('');
  });

  it('formats card numbers in 4-digit groups and Amex 4-6-5 grouping', () => {
    expect(formatCardNumber('4111111111111111')).toBe('4111 1111 1111 1111');
    expect(formatCardNumber('378282246310005')).toBe('3782 822463 10005');
    expect(formatCardNumber('')).toBe('');
  });

  it('formats card expiry progressively as MM/YY', () => {
    expect(formatCardExpiry('12')).toBe('12');
    expect(formatCardExpiry('1230')).toBe('12/30');
    expect(formatCardExpiry('12/3099')).toBe('12/30');
  });
});
