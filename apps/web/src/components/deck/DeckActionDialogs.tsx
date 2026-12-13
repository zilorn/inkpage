import type { Component } from "solid-js";
import type { DeckActions } from "../../hooks/useDeckActions";
import { ConfirmDialog, PromptDialog } from "@inkpage/ui";

export const DeckActionDialogs: Component<{ actions: DeckActions }> = props => (
  <>
    <PromptDialog
      open={Boolean(props.actions.renameTarget())}
      title="重命名演示文稿"
      description="给这份演示一个更容易被找到的名字。"
      label="演示标题"
      initialValue={props.actions.renameTarget()?.title || ""}
      onClose={props.actions.cancelRename}
      onSave={value => void props.actions.confirmRename(value)}
    />
    <ConfirmDialog
      open={Boolean(props.actions.deleteTarget())}
      title="删除这份演示文稿？"
      description={`“${props.actions.deleteTarget()?.title || ""}”将从工作区永久移除，此操作无法撤销。`}
      confirmLabel="删除演示"
      danger
      loading={props.actions.deleting()}
      onClose={props.actions.cancelDelete}
      onConfirm={() => void props.actions.confirmDelete()}
    />
  </>
);
