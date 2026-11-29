import type { Component } from "solid-js";
import type { DocumentActions } from "../../hooks/useDocumentActions";
import { ConfirmDialog, PromptDialog } from "../ui/Dialogs";

/**
 * Rendered by the page rather than by `AppRail`: `Modal` is not portalled and
 * the rail is a clipped flex column (a fixed drawer under 1080px).
 */
export const DocumentActionDialogs: Component<{ actions: DocumentActions }> = props => (
  <>
    <PromptDialog
      open={Boolean(props.actions.renameTarget())}
      title="重命名文档"
      description="给这份文档一个更容易被找到的名字。"
      label="文档标题"
      initialValue={props.actions.renameTarget()?.title || ""}
      onClose={props.actions.cancelRename}
      onSave={value => void props.actions.confirmRename(value)}
    />
    <ConfirmDialog
      open={Boolean(props.actions.deleteTarget())}
      title="删除这份文档？"
      description={`“${props.actions.deleteTarget()?.title || ""}”将从工作区永久移除，此操作无法撤销。`}
      confirmLabel="删除文档"
      danger
      loading={props.actions.deleting()}
      onClose={props.actions.cancelDelete}
      onConfirm={() => void props.actions.confirmDelete()}
    />
  </>
);
