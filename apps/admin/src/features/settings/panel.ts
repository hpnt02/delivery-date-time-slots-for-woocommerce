import type { DeliverySettings, SettingsResponse } from '@/types';

export interface PanelProps {
	draft: DeliverySettings;
	update: ( patch: Partial< DeliverySettings > ) => void;
	meta: SettingsResponse;
}
