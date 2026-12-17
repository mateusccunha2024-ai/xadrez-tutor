// Compra do Premium (Google Play Billing via @capgo/native-purchases). No navegador não há compra.
import { Capacitor } from '@capacitor/core';
import { PREMIUM_BASE_PLAN_ID, PREMIUM_PRODUCT_ID } from './config';
import { getCoachClient, serverEnabled } from './coach';
import { getSettings } from './settings';

export type Availability =
  | { kind: 'soon' } // servidor ainda não configurado
  | { kind: 'web' } // navegador: só no app Android
  | { kind: 'unsupported'; reason: string } // Android sem Play Billing / produto não encontrado
  | { kind: 'ready'; priceString: string };

export interface BillingResult {
  ok: boolean;
  /** Assinatura ativa e confirmada pelo servidor. */
  premium?: boolean;
  message: string;
}

export function isNativeAndroid(): boolean {
  try { return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'; } catch { return false; }
}

/** Decide o estado sem tocar na loja (lógica pura, testável). */
export function baseAvailability(serverOn: boolean, native: boolean): Availability | null {
  if (!serverOn) return { kind: 'soon' };
  if (!native) return { kind: 'web' };
  return null;
}

async function plugin() {
  const m = await import('@capgo/native-purchases');
  return m;
}

/** Estado da oferta e preço vindo da loja. */
export async function getAvailability(): Promise<Availability> {
  const base = baseAvailability(serverEnabled(), isNativeAndroid());
  if (base) return base;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await plugin();
    const { isBillingSupported } = await NativePurchases.isBillingSupported();
    if (!isBillingSupported) return { kind: 'unsupported', reason: 'A Google Play não está disponível neste aparelho.' };
    const { products } = await NativePurchases.getProducts({ productIdentifiers: [PREMIUM_PRODUCT_ID], productType: PURCHASE_TYPE.SUBS });
    const p = products.find((x) => !x.planIdentifier || x.planIdentifier === PREMIUM_BASE_PLAN_ID) ?? products[0];
    if (!p) return { kind: 'unsupported', reason: 'Assinatura não encontrada na loja.' };
    return { kind: 'ready', priceString: p.priceString };
  } catch {
    return { kind: 'unsupported', reason: 'Não foi possível consultar a loja agora.' };
  }
}

/** Confirma no servidor e só então faz o acknowledge (senão a Google reembolsa em 3 dias). */
async function confirmar(purchaseToken: string, productId: string, acknowledge: boolean): Promise<BillingResult> {
  getSettings().update({ compra: { purchaseToken, productId } });
  const client = getCoachClient();
  const s = client ? await client.sessao() : null;
  if (!s) return { ok: true, premium: false, message: 'Compra feita, mas não consegui falar com o servidor agora. Abra o Perfil de novo e toque em Restaurar.' };
  if (s.plan !== 'premium') return { ok: true, premium: false, message: 'O servidor ainda não confirmou a assinatura. Tente Restaurar em instantes.' };
  if (acknowledge) {
    try {
      const { NativePurchases } = await plugin();
      await NativePurchases.acknowledgePurchase({ purchaseToken });
    } catch { /* o servidor já viu a compra; tentamos de novo na próxima abertura */ }
  }
  return { ok: true, premium: true, message: 'Premium ativado. Obrigado!' };
}

/** Inicia a compra da assinatura. */
export async function buy(): Promise<BillingResult> {
  const av = await getAvailability();
  if (av.kind !== 'ready') return { ok: false, message: describeUnavailable(av) };
  try {
    const { NativePurchases, PURCHASE_TYPE } = await plugin();
    const tx = await NativePurchases.purchaseProduct({
      productIdentifier: PREMIUM_PRODUCT_ID,
      planIdentifier: PREMIUM_BASE_PLAN_ID,
      productType: PURCHASE_TYPE.SUBS,
      autoAcknowledgePurchases: false,
    });
    if (!tx.purchaseToken) return { ok: false, message: 'A loja não devolveu o comprovante. Nada foi cobrado.' };
    if (tx.purchaseState && tx.purchaseState !== 'PURCHASED' && tx.purchaseState !== '1') {
      return { ok: false, message: 'Pagamento pendente. Assim que a Google confirmar, toque em Restaurar.' };
    }
    return await confirmar(tx.purchaseToken, tx.productIdentifier || PREMIUM_PRODUCT_ID, tx.isAcknowledged !== true);
  } catch (e) {
    const msg = String((e as { message?: string })?.message ?? e).toLowerCase();
    if (msg.includes('cancel')) return { ok: false, message: 'Compra cancelada.' };
    return { ok: false, message: 'Não foi possível concluir a compra. Tente de novo.' };
  }
}

/** Reaproveita uma assinatura já comprada (outro aparelho, reinstalação, confirmação pendente). */
export async function restore(): Promise<BillingResult> {
  const base = baseAvailability(serverEnabled(), isNativeAndroid());
  if (base) return { ok: false, message: describeUnavailable(base) };
  try {
    const { NativePurchases, PURCHASE_TYPE } = await plugin();
    const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.SUBS });
    const mine = purchases.find((p) => p.productIdentifier === PREMIUM_PRODUCT_ID && p.purchaseToken);
    if (!mine?.purchaseToken) return { ok: false, message: 'Nenhuma assinatura encontrada nesta conta Google.' };
    return await confirmar(mine.purchaseToken, PREMIUM_PRODUCT_ID, mine.isAcknowledged !== true);
  } catch {
    return { ok: false, message: 'Não foi possível consultar a loja agora.' };
  }
}

/** Plano atual segundo o servidor (premium/free). null = sem servidor ou sem rede. */
export async function currentPlan(): Promise<'free' | 'premium' | null> {
  const s = await getCoachClient()?.sessao();
  return s?.plan ?? null;
}

export function describeUnavailable(a: Availability): string {
  switch (a.kind) {
    case 'soon': return 'Premium em breve. Estamos preparando o professor com IA.';
    case 'web': return 'Disponível no app Android.';
    case 'unsupported': return a.reason;
    default: return '';
  }
}

export async function manage(): Promise<void> {
  try { const { NativePurchases } = await plugin(); await NativePurchases.manageSubscriptions(); } catch { /* ignora */ }
}

// ---------------------------------------------------------------- pacotes de moedas (produtos consumíveis, Fase M4)
// Fluxo: compra na Play (sem acknowledge/consume aqui) -> o app manda o purchaseToken ao servidor -> o servidor confere,
// credita e faz o consume na Play. O app NUNCA consome por conta própria (senão perderia a prova da compra antes do crédito).

export interface CompraMoedas { productId: string; purchaseToken: string }
export type ResultadoCompraPlay =
  | { ok: true; compra: CompraMoedas }
  | { ok: false; cancelada?: boolean; pendente?: boolean; message: string };

/** Preço em R$ de cada pacote, exatamente como a Play informa (productId -> "R$ 9,90"). Vazio se a Play não responder. */
export async function precosMoedas(productIds: string[]): Promise<Record<string, string>> {
  if (!isNativeAndroid() || productIds.length === 0) return {};
  try {
    const { NativePurchases, PURCHASE_TYPE } = await plugin();
    const { isBillingSupported } = await NativePurchases.isBillingSupported();
    if (!isBillingSupported) return {};
    const { products } = await NativePurchases.getProducts({ productIdentifiers: productIds, productType: PURCHASE_TYPE.INAPP });
    const out: Record<string, string> = {};
    for (const p of products) if (p.priceString) out[p.identifier] = p.priceString;
    return out;
  } catch { return {}; }
}

/** Abre a compra do pacote na Play. Não acknowledge e não consome: quem faz isso é o servidor, depois de creditar. */
export async function comprarPacoteMoedas(productId: string): Promise<ResultadoCompraPlay> {
  if (!isNativeAndroid()) return { ok: false, message: 'Compra de Fragmentos só no app Android.' };
  try {
    const { NativePurchases, PURCHASE_TYPE } = await plugin();
    const tx = await NativePurchases.purchaseProduct({ productIdentifier: productId, productType: PURCHASE_TYPE.INAPP, isConsumable: false, autoAcknowledgePurchases: false });
    if (!tx.purchaseToken) return { ok: false, message: 'A loja não devolveu o comprovante. Nada foi cobrado.' };
    if (tx.purchaseState && tx.purchaseState !== 'PURCHASED' && tx.purchaseState !== '1') return { ok: false, pendente: true, message: 'Pagamento pendente. Assim que a Google confirmar, os Fragmentos chegam.' };
    return { ok: true, compra: { productId: tx.productIdentifier || productId, purchaseToken: tx.purchaseToken } };
  } catch (e) {
    const msg = String((e as { message?: string })?.message ?? e).toLowerCase();
    if (msg.includes('cancel')) return { ok: false, cancelada: true, message: 'Compra cancelada.' };
    return { ok: false, message: 'Não foi possível concluir a compra. Tente de novo.' };
  }
}

/** Compras de moedas que a Play ainda mostra (pagas e ainda não consumidas pelo servidor). */
export async function comprasMoedasNaPlay(productIds: string[]): Promise<CompraMoedas[]> {
  if (!isNativeAndroid() || productIds.length === 0) return [];
  try {
    const { NativePurchases, PURCHASE_TYPE } = await plugin();
    const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP });
    return purchases
      .filter((p) => !!p.purchaseToken && productIds.includes(p.productIdentifier) && (!p.purchaseState || p.purchaseState === 'PURCHASED' || p.purchaseState === '1'))
      .map((p) => ({ productId: p.productIdentifier, purchaseToken: p.purchaseToken as string }));
  } catch { return []; }
}
