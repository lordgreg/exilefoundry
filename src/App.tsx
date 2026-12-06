import ErrorBoundary from './ui/ErrorBoundary.tsx';
import FilterBuilderPage from './ui/filter/FilterBuilderPage.tsx';
import SiteFooter from './ui/SiteFooter.tsx';

export default function App() {
  return (
    <ErrorBoundary>
      <>
        <FilterBuilderPage game="poe1" />
        <SiteFooter />
      </>
    </ErrorBoundary>
  );
}
