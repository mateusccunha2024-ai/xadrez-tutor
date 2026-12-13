import type { ColecaoHist } from './tipos';
import { cp } from './cp';
import { er } from './er';

export type * from './tipos';
export const COLECOES: readonly ColecaoHist[] = [cp, er];
