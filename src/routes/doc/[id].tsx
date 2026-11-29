import { Show } from "solid-js";
import { Title } from "@solidjs/meta";
import { useParams } from "@solidjs/router";
import { EditorWorkspace } from "../../components/editor/EditorWorkspace";

export default function DocumentPage() {
  const params = useParams<{ id: string }>();

  return (
    <>
      <Title>文档 · Inkpage</Title>
      <Show when={params.id} fallback={<div>没有文档 ID</div>} keyed>
        {id => <EditorWorkspace docId={id} />}
      </Show>
    </>
  );
}
