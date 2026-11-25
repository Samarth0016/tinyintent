import { useLayoutEffect, useRef } from 'react';

/** A ref that always holds the latest render's value, for reading inside callbacks and effects. */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
