import { createContext, type ReactNode } from 'react';

/** Something every screen shows at its top. Empty outside the app's own screens, such as on the error screen. */
export const TopSlot = createContext<ReactNode>(null);
