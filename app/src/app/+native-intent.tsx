import { routeForLink } from '../engine/links';

/**
 * tinyintent://parse|eval|bench links are commands, not screens: EngineProvider runs them, and this
 * only decides which screen to show (parse -> assistant, eval/bench -> developer).
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    return routeForLink(path);
  } catch {
    return '/';
  }
}
