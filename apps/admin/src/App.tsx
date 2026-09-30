import { AppProviders } from '@/app/providers';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Toaster } from '@/components/Toaster';
import { SettingsPage } from '@/features/settings/SettingsPage';

export function App() {
	return (
		<AppProviders>
			{ /* Inside the providers so the fallback still gets the theme wrapper,
			     and so a crash in the settings screen cannot blank the page. */ }
			<ErrorBoundary>
				<SettingsPage />
			</ErrorBoundary>
			<Toaster />
		</AppProviders>
	);
}
