import { useEffect, useState } from 'react';
import {
  classifyHashRouteInternal,
  type ClassifiedHashRoute,
  type HashGame,
  type HashRoute,
  type Poe2CandidateRouteOptions,
} from './game-route-core.ts';

export {
  classifyHashRoute,
  gameFromHash,
  isPoe1SelectionHash,
} from './game-route-core.ts';
export type {
  ClassifiedHashRoute,
  HashGame,
  HashRoute,
  Poe2CandidateRoute,
  Poe2CandidateRouteOptions,
} from './game-route-core.ts';

export function useHashRoute(): HashRoute;
export function useHashRoute(options: Poe2CandidateRouteOptions | undefined): ClassifiedHashRoute;
export function useHashRoute(options?: Poe2CandidateRouteOptions): ClassifiedHashRoute {
  const catalogue = options?.catalogue;
  const fallbackGame = options?.fallbackGame;
  const [route, setRoute] = useState<ClassifiedHashRoute>(() => ({
    status: 'pending',
    hash: window.location.hash,
  }));
  useEffect(() => {
    let request = 0;
    const classifyCurrent = () => {
      const hash = window.location.hash;
      const currentRequest = ++request;
      setRoute({ status: 'pending', hash });
      void classifyHashRouteInternal(hash, { catalogue, ...(fallbackGame ? { fallbackGame } : {}) }).then((next) => {
        if (request === currentRequest && window.location.hash === hash) {
          setRoute(next);
        }
      });
    };
    classifyCurrent();
    window.addEventListener('hashchange', classifyCurrent);
    return () => {
      request += 1;
      window.removeEventListener('hashchange', classifyCurrent);
    };
  }, [catalogue, fallbackGame]);
  return route;
}

export function GameUnavailable({ game }: { game: HashGame }) {
  const message =
    game === 'poe2'
      ? 'This Path of Exile 2 link is invalid or conflicts with another selection.'
      : 'This link has an invalid or conflicting game selection.';
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center gap-4 px-6">
      <h1 className="text-2xl font-semibold text-white">Game unavailable</h1>
      <p className="text-sm text-zinc-400">{message}</p>
    </main>
  );
}
