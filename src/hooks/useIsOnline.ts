import { useSyncExternalStore } from 'react';
import { onlineManager } from '@tanstack/react-query';

/** Se o aparelho diz que tem internet. Com sinal ruim ele diz que sim. */
export const useIsOnline = () => useSyncExternalStore(onlineManager.subscribe, () => onlineManager.isOnline());
