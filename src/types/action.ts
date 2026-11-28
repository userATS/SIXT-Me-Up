export type RequiredRentalField =
  | "pickupLocation"
  | "returnLocation"
  | "pickupDateTime"
  | "returnDateTime";

export interface RentalQuestion {
  id: string;
  field: RequiredRentalField;
  message: string;
  suggestions: string[];
}

export type RentalAction =
  | {
      type: "ask_question";
      question: RentalQuestion;
    }
  | {
      type: "search_offers";
      contextId: string;
      revision: number;
    }
  | {
      type: "refresh_offers";
      contextId: string;
      revision: number;
    }
  | {
      type: "present_offer";
      contextId: string;
      revision: number;
    }
  | {
      type: "no_offers";
      contextId: string;
      revision: number;
    };

export interface OfferSnapshot {
  contextId: string;
  revision: number;
  count: number;
}