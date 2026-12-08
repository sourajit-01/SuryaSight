import type { Metadata } from 'next';
import { getLocale } from '../auth/server-ui';
import { DeviceLibrary } from './device-library';

export const metadata: Metadata = {
  title: 'Saved comparisons | SuryaSight',
  description: 'Reopen and export rooftop solar estimates saved to this browser.',
};

export default async function SavedPage() {
  return <DeviceLibrary locale={await getLocale()} />;
}
