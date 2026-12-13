import { Show } from "solid-js";
import { Title } from "@solidjs/meta";
import { useParams } from "@solidjs/router";
import { DeckWorkspace } from "../../components/deck/DeckWorkspace";

export default function DeckPage() {
  const params = useParams<{ id: string }>();

  return (
    <>
      <Title>演示 · Inkpage</Title>
      <Show when={params.id} fallback={<div>没有演示 ID</div>} keyed>
        {id => <DeckWorkspace deckId={id} />}
      </Show>
    </>
  );
}
