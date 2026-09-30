import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const badgeVariants = cva(
	'ddts:inline-flex ddts:items-center ddts:gap-1 ddts:rounded-full ddts:px-2 ddts:py-0.5 ddts:text-xs ddts:font-medium',
	{
		variants: {
			tone: {
				neutral:
					'ddts:bg-stone-100 ddts:text-stone-700 ddts:dark:bg-stone-800 ddts:dark:text-stone-200',
				brand: 'ddts:bg-brand-50 ddts:text-brand-700 ddts:dark:bg-brand-700/20 ddts:dark:text-brand-200',
				success:
					'ddts:bg-emerald-50 ddts:text-emerald-700 ddts:dark:bg-emerald-500/15 ddts:dark:text-emerald-300',
				danger: 'ddts:bg-red-50 ddts:text-red-700 ddts:dark:bg-red-500/15 ddts:dark:text-red-300',
			},
		},
		defaultVariants: { tone: 'neutral' },
	}
);

export interface BadgeProps
	extends React.HTMLAttributes< HTMLSpanElement >,
		VariantProps< typeof badgeVariants > {}

const Badge = React.forwardRef< HTMLSpanElement, BadgeProps >(
	( { className, tone, ...props }, ref ) => (
		<span ref={ ref } className={ cn( badgeVariants( { tone } ), className ) } { ...props } />
	)
);
Badge.displayName = 'Badge';

export { Badge, badgeVariants };
