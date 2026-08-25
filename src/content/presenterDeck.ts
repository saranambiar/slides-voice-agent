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

export function narrationDurationMs(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(18_000, Math.max(10_000, words * 750 + 3_000));
}
