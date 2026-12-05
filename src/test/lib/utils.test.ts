import { describe, it, expect } from 'vitest';
import type { ClassValue } from 'clsx';
import { cn } from '@/lib/utils';

describe('cn utility function', () => {
  it('should merge class names correctly', (): void => {
    const result: string = cn('class1', 'class2');
    expect(result).toBe('class1 class2');
  });

  it('should handle conditional class names', () => {
    const condition1 = false;
    const condition2 = true;
    const result = cn('base', condition1 && 'hidden', condition2 && 'visible');
    expect(result).toBe('base visible');
  });

  it('should merge Tailwind classes and resolve conflicts', (): void => {
    // Later class should override earlier class for same property
    const result: string = cn('p-4', 'p-8');
    expect(result).toBe('p-8');
  });

  it('should handle arrays of class names', (): void => {
    const classes: string[] = ['class1', 'class2'];
    const result: string = cn(classes, 'class3');
    expect(result).toBe('class1 class2 class3');
  });

  it('should handle objects with boolean values', (): void => {
    const classConfig: Record<string, boolean> = {
      active: true,
      disabled: false,
      'has-error': true,
    };
    const result: string = cn(classConfig);
    expect(result).toContain('active');
    expect(result).toContain('has-error');
    expect(result).not.toContain('disabled');
  });

  it('should handle empty or undefined inputs', (): void => {
    const emptyString: string = '';
    const undefinedValue: undefined = undefined;
    const nullValue: null = null;
    const result: string = cn(emptyString, undefinedValue, nullValue, 'valid');
    expect(result).toBe('valid');
  });

  it('should handle complex Tailwind class merging', (): void => {
    // Test that tailwind-merge properly merges conflicting utilities
    const baseClasses: string = 'bg-red-500 hover:bg-blue-500';
    const overrideClasses: string = 'bg-green-500';
    const result: string = cn(baseClasses, overrideClasses);
    expect(result).toContain('bg-green-500');
    expect(result).toContain('hover:bg-blue-500');
    expect(result).not.toContain('bg-red-500');
  });

  it('should handle multiple arguments of different types', (): void => {
    const baseClass: string = 'base';
    const arrayClasses: string[] = ['array1', 'array2'];
    const conditionalClasses: Record<string, boolean> = { conditional: true, hidden: false };
    const undefinedValue: undefined = undefined;
    const finalClass: string = 'final';

    const result: string = cn(
      baseClass,
      arrayClasses,
      conditionalClasses,
      undefinedValue,
      finalClass
    );
    expect(result).toContain('base');
    expect(result).toContain('array1');
    expect(result).toContain('array2');
    expect(result).toContain('conditional');
    expect(result).toContain('final');
    expect(result).not.toContain('hidden');
  });
});
