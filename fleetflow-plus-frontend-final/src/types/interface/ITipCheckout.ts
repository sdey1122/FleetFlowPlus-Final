import type { ITip } from './ITip';
export interface ITipCheckout {
    tip: ITip;
    key: string;
    gatewayOrderId?: string;
}
