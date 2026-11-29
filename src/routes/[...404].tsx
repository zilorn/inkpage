import { A } from "@solidjs/router";
import { Title } from "@solidjs/meta";
import { FileQuestion } from "lucide-solid";

export default function NotFound() {
  return (
    <main class="not-found">
      <Title>页面不存在 · Inkpage</Title>
      <span class="not-found__icon">
        <FileQuestion size={26} />
      </span>
      <p class="not-found__eyebrow">404 / NOT FOUND</p>
      <h1>这一页还没有被写下。</h1>
      <p>你访问的页面不存在，或者已被移动。回到工作区继续写作。</p>
      <A href="/" class="not-found__link">
        返回工作区
      </A>
    </main>
  );
}
