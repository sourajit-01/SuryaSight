import { renderAuthPage, type AuthPageProps } from '../auth/auth-page';
export default function Page(props: AuthPageProps) {
  return renderAuthPage('signup', props);
}
