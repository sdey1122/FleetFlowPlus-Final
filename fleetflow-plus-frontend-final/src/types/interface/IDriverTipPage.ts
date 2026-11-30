import type { ITipRecord } from "./ITipRecord";
export interface IDriverTipPage {
  items: (ITipRecord & { customerName: string; orderNumber: string })[];
  total: number;
  page: number;
  limit: number;
}
