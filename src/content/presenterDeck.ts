import deck from "../../shared/deck.json";
import type { SlideId } from "../state/types";

type PresenterSlide = {
  id: SlideId;
  title: string;
  briefing: string;
  narration: string;
};

export const PRESENTER_DECK = deck.slides as PresenterSlide[];

export function narrationForSlide(slideId: SlideId) {
  return PRESENTER_DECK.find((slide) => slide.id === slideId)?.narration ?? "";
}

export function briefingForSlide(slideId: SlideId) {
  return PRESENTER_DECK.find((slide) => slide.id === slideId)?.briefing ?? "";
}
