import * as React from 'react';
import { cn } from '@/lib/cn';

export type InputProps = React.InputHTMLAttributes< HTMLInputElement >;

/**
 * The `ddts-control` marker is load-bearing: wp-admin's forms.css styles bare
 * `input[type=…]` unlayered, which beats every Tailwind utility. The marker is
 * what the override block in styles/index.css re-asserts against.
 */
const Input = React.forwardRef< HTMLInputElement, InputProps >(
	( { className, type = 'text', ...props }, ref ) => (
		<input
			ref={ ref }
			type={ type }
			className={ cn(
				'ddts-control',
				'ddts:h-9 ddts:w-full ddts:rounded-md ddts:px-3 ddts:py-1 ddts:text-sm ddts:transition-colors',
				'ddts:placeholder:text-stone-400 ddts:disabled:cursor-not-allowed ddts:disabled:opacity-50',
				className
			) }
			{ ...props }
		/>
	)
);
Input.displayName = 'Input';

export { Input };
