export interface ToastMessage {
  id: number;
  tone: "success" | "error" | "info" | "warning";
  title: string;
  detail?: string;
}
