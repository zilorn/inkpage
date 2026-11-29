import { Title } from "@solidjs/meta";
import { WorkspaceHome } from "../components/workspace/WorkspaceHome";

export default function Home() {
  return (
    <>
      <Title>Inkpage · 个人工作区</Title>
      <WorkspaceHome />
    </>
  );
}
