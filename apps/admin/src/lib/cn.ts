import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** All class merging goes through here — never string-concatenate classes. */
export function cn( ...inputs: ClassValue[] ): string {
	return twMerge( clsx( inputs ) );
}
