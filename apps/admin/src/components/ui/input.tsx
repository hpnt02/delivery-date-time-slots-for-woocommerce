import * as React from 'react';
import { cn } from '@/lib/cn';

export type InputProps = React.InputHTMLAttributes< HTMLInputElement >;

/**
 * The `fd-control` marker is load-bearing: wp-admin's forms.css styles bare
 * `input[type=…]` unlayered, which beats every Tailwind utility. The marker is
 * what the override block in styles/index.css re-asserts against.
 */
const Input = React.forwardRef< HTMLInputElement, InputProps >(
	( { className, type = 'text', ...props }, ref ) => (
		<input
			ref={ ref }
			type={ type }
			className={ cn(
				'fd-control',
				'fd:h-9 fd:w-full fd:rounded-md fd:px-3 fd:py-1 fd:text-sm fd:transition-colors',
				'fd:placeholder:text-slate-400 fd:disabled:cursor-not-allowed fd:disabled:opacity-50',
				className
			) }
			{ ...props }
		/>
	)
);
Input.displayName = 'Input';

export { Input };
