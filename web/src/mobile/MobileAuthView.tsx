import { AuthPage } from '../pages/AuthPage';
import { useMobileViewport } from './useMobileViewport';
import './mobile.css';

export function MobileAuthView() {
  useMobileViewport('auth');
  return <AuthPage mobile />;
}
