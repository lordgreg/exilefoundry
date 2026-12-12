import ErrorBoundary from '../ErrorBoundary.tsx';
import FilterBuilderPage from './FilterBuilderPage.tsx';
import { pageGame } from '../site-header-navigation.ts';
import SiteFooter from '../SiteFooter.tsx';
import SkipLink from '../SkipLink.tsx';

export default function FilterApp() {
  return (
    <ErrorBoundary>
      <>
        <SkipLink />
        <FilterBuilderPage game={pageGame(window.location.search)} />
        <SiteFooter />
      </>
    </ErrorBoundary>
  );
}
