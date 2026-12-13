import type { DeckRecord } from "@inkpage/core";

/**
 * Print the deck at its true page size. The `@page` rule has to be injected
 * per deck because 16:9 and 4:3 decks need different paper dimensions.
 */
export function printDeck(deck: DeckRecord) {
  const width = Number((deck.size.width / 72).toFixed(3));
  const height = Number((deck.size.height / 72).toFixed(3));
  const style = document.createElement("style");
  style.dataset.deckPrint = "true";
  style.textContent = `@page { size: ${width}in ${height}in; margin: 0; }`;
  document.head.appendChild(style);

  const cleanup = () => {
    window.setTimeout(() => style.remove(), 400);
  };
  window.addEventListener("afterprint", cleanup, { once: true });
  window.setTimeout(() => style.remove(), 10_000);
  window.print();
}
