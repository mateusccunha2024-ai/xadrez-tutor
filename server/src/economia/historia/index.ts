import type { ColecaoHist } from './tipos';
import { cp } from './cp';

export type * from './tipos';
export const COLECOES: readonly ColecaoHist[] = [cp];
