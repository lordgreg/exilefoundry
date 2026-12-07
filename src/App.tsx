import ErrorBoundary from './ui/ErrorBoundary.tsx';
import FilterBuilderPage from './ui/filter/FilterBuilderPage.tsx';
import { pageGame } from './ui/siteHeaderNavigation.ts';
import SiteFooter from './ui/SiteFooter.tsx';
import SkipLink from './ui/SkipLink.tsx';

export default function App() {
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
