import { Component, type ErrorInfo, type ReactNode } from 'react';
import { __ } from '@/lib/i18n';

interface Props {
	children: ReactNode;
}

interface State {
	error: Error | null;
}

/**
 * Turns a crash into a message instead of a blank screen.
 *
 * Without this, any uncaught error tears down the React root and the settings
 * page renders as empty white — indistinguishable from a broken install, a
 * failed enqueue or a permissions problem. Showing the actual error is the
 * difference between a five-minute fix and a bug report that says "nothing
 * appears".
 */
export class ErrorBoundary extends Component< Props, State > {
	state: State = { error: null };

	static getDerivedStateFromError( error: Error ): State {
		return { error };
	}

	componentDidCatch( error: Error, info: ErrorInfo ): void {
		// eslint-disable-next-line no-console
		console.error( '[DDTS] admin crashed', error, info.componentStack );
	}

	render() {
		const { error } = this.state;

		if ( ! error ) {
			return this.props.children;
		}

		return (
			<div className="ddts:m-6 ddts:max-w-2xl ddts:rounded-lg ddts:border ddts:border-red-200 ddts:bg-red-50 ddts:px-5 ddts:py-4 ddts:dark:border-red-500/30 ddts:dark:bg-red-500/10">
				<h2 className="ddts:text-[0.9375rem] ddts:font-semibold ddts:text-red-900 ddts:dark:text-red-200">
					{ __( 'The delivery settings screen hit an error.' ) }
				</h2>
				<p className="ddts:mt-1 ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-red-800/85 ddts:dark:text-red-300/85">
					{ __(
						'Your settings are unaffected. Reload the page; if it keeps happening, the details below identify the cause.'
					) }
				</p>

				<pre className="ddts:mt-3 ddts:max-h-48 ddts:overflow-auto ddts:rounded ddts:bg-white/70 ddts:p-3 ddts:font-mono ddts:text-[0.75rem] ddts:text-red-900 ddts:dark:bg-black/30 ddts:dark:text-red-200">
					{ error.message }
				</pre>

				<button
					type="button"
					onClick={ () => window.location.reload() }
					className="ddts-press ddts:mt-3 ddts:cursor-pointer ddts:rounded-md ddts:bg-red-700 ddts:px-3 ddts:py-1.5 ddts:text-[0.8125rem] ddts:font-medium ddts:text-white ddts:hover:bg-red-800"
				>
					{ __( 'Reload' ) }
				</button>
			</div>
		);
	}
}
