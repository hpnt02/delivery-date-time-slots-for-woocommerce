import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
	'ddts-press ddts:inline-flex ddts:items-center ddts:justify-center ddts:gap-1.5 ddts:whitespace-nowrap ddts:rounded-md ddts:text-sm ddts:font-medium ddts:cursor-pointer ddts:focus-visible:outline-none ddts:focus-visible:ring-3 ddts:focus-visible:ring-brand-200 ddts:disabled:pointer-events-none ddts:disabled:opacity-45 ddts:[&_svg]:size-4 ddts:[&_svg]:shrink-0',
	{
		variants: {
			variant: {
				default:
					'ddts:bg-brand-700 ddts:text-white ddts:hover:bg-brand-800 ddts:dark:bg-brand-500 ddts:dark:hover:bg-brand-400 ddts:dark:text-stone-950',
				outline:
					'ddts:border ddts:border-stone-300 ddts:bg-white ddts:text-stone-800 ddts:hover:border-stone-400 ddts:hover:bg-stone-50 ddts:dark:border-stone-700 ddts:dark:bg-stone-900 ddts:dark:text-stone-100 ddts:dark:hover:bg-stone-800',
				ghost:
					'ddts:text-stone-600 ddts:hover:bg-stone-100 ddts:hover:text-stone-900 ddts:dark:text-stone-300 ddts:dark:hover:bg-stone-800 ddts:dark:hover:text-stone-50',
				destructive:
					'ddts:bg-red-700 ddts:text-white ddts:hover:bg-red-800 ddts:focus-visible:ring-red-200',
				// Tertiary: reduces the "one filled + one ghost" pairing that makes
				// every dialog footer look the same.
				link: 'ddts:text-brand-700 ddts:underline ddts:underline-offset-4 ddts:decoration-brand-700/30 ddts:hover:decoration-brand-700 ddts:dark:text-brand-300',
			},
			size: {
				default: 'ddts:h-9 ddts:px-3.5',
				sm: 'ddts:h-8 ddts:px-3 ddts:text-[0.8125rem]',
				lg: 'ddts:h-10 ddts:px-5',
				icon: 'ddts:h-8 ddts:w-8',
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
