import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
	'fd-press fd:inline-flex fd:items-center fd:justify-center fd:gap-2 fd:whitespace-nowrap fd:rounded-md fd:text-sm fd:font-medium fd:cursor-pointer fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-500 fd:focus-visible:ring-offset-2 fd:disabled:pointer-events-none fd:disabled:opacity-50 fd:[&_svg]:size-4 fd:[&_svg]:shrink-0',
	{
		variants: {
			variant: {
				default:
					'fd:bg-brand-600 fd:text-white fd:hover:bg-brand-700',
				outline:
					'fd:border fd:border-solid fd:border-slate-300 fd:bg-white fd:text-slate-800 fd:hover:border-brand-300 fd:hover:bg-brand-50 fd:hover:text-brand-700 fd:dark:border-slate-700 fd:dark:bg-slate-900 fd:dark:text-slate-100 fd:dark:hover:bg-slate-800',
				ghost:
					'fd:text-slate-600 fd:hover:bg-slate-100 fd:hover:text-slate-900 fd:dark:text-slate-300 fd:dark:hover:bg-slate-800 fd:dark:hover:text-slate-50',
				destructive:
					'fd:bg-red-700 fd:text-white fd:hover:bg-red-800 fd:focus-visible:ring-red-200',
				// Tertiary: reduces the "one filled + one ghost" pairing that makes
				// every dialog footer look the same.
				link: 'fd:text-brand-700 fd:underline fd:underline-offset-4 fd:decoration-brand-700/30 fd:hover:decoration-brand-700 fd:dark:text-brand-300',
			},
			size: {
				default: 'fd:h-9 fd:px-4',
				sm: 'fd:h-8 fd:px-3 fd:text-[0.8125rem]',
				lg: 'fd:h-10 fd:px-5',
				icon: 'fd:h-8 fd:w-8',
			},
		},
		defaultVariants: {
			variant: 'default',
			size: 'default',
		},
	}
);

export interface ButtonProps
	extends React.ButtonHTMLAttributes< HTMLButtonElement >,
		VariantProps< typeof buttonVariants > {
	asChild?: boolean;
}

const Button = React.forwardRef< HTMLButtonElement, ButtonProps >(
	( { className, variant, size, asChild = false, type = 'button', ...props }, ref ) => {
		const Comp = asChild ? Slot : 'button';

		return (
			<Comp
				ref={ ref }
				type={ asChild ? undefined : type }
				// className last so callers can always override.
				className={ cn( buttonVariants( { variant, size } ), className ) }
				{ ...props }
			/>
		);
	}
);
Button.displayName = 'Button';

export { Button, buttonVariants };
