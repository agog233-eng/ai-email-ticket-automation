import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IntegrationHealth } from '../components/IntegrationHealth';
import { SettingsForm } from '../components/SettingsForm';
import { SettingsInfo } from '../components/SettingsInfo';
import { useToast } from '../components/ui';
import { useHealth } from '../hooks/health-context';

// Messages for the ?google=... result of the OAuth callback (whitelisted on the backend).
const GOOGLE_RESULTS = {
  connected: ['success', 'Google connected. Gmail and Sheets are now readable.'],
  denied: ['error', 'Google consent was cancelled.'],
  expired_state: [
    'error',
    'Google sign-in took longer than 10 minutes and expired. Click "Connect Google" again.',
  ],
  invalid_state: [
    'error',
    'Google sign-in could not be verified (unknown or already used request). Start again with "Connect Google".',
  ],
  missing_scopes: ['error', 'Please allow both Gmail (read) and Sheets (read) access.'],
  no_refresh_token: [
    'error',
    'Google did not return a refresh token. Remove the app access in your Google account and try again.',
  ],
  exchange_failed: [
    'error',
    'Could not finish Google authorization. Check the client ID/secret and redirect URI.',
  ],
};

export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const { refresh } = useHealth();

  useEffect(() => {
    const result = GOOGLE_RESULTS[params.get('google')];
    if (!result) return;
    toast[result[0]](result[1]);
    if (result[0] === 'success') refresh();
    setParams({}, { replace: true });
  }, [params, setParams, toast, refresh]);

  return (
    <div className="space-y-6">
      <IntegrationHealth />
      <SettingsForm />
      <SettingsInfo />
    </div>
  );
}
