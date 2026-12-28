import { SettingsDialog } from '@/desktop/settings/SettingsDialog';
import { PhoneSettings } from '@/features/settings/PhoneSettings';
import { useDesktop } from '@/ui/desktop';

export default function SettingsRoute() {
  return useDesktop() ? <SettingsDialog /> : <PhoneSettings />;
}
