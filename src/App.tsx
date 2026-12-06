import ErrorBoundary from './ui/ErrorBoundary.tsx';
import FilterBuilderPage from './ui/filter/FilterBuilderPage.tsx';
import { pageGame } from './ui/siteHeaderNavigation.ts';
import SiteFooter from './ui/SiteFooter.tsx';

export default function App() {
  return (
    <ErrorBoundary>
      <>
        <FilterBuilderPage game={pageGame(window.location.search)} />
        <SiteFooter />
      </>
    </ErrorBoundary>
  );
}
