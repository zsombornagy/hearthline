/** What walk mode offers the keyboard and the hint line: sitting down and getting up. */
import { create } from 'zustand';

/** A line about what can be done here, such as sitting on the sofa in front of you. */
export const useWalkHint = create<{ hint: string }>(() => ({ hint: '' }));

/** Set by the walking camera while it is in use. */
export const walkControls = { toggleSeat: () => {} };
