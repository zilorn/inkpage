import { Link, MetaProvider, Title } from "@solidjs/meta";
import { Router } from "@solidjs/router";
import { FileRoutes } from "@solidjs/start/router";
import { Suspense } from "solid-js";
import { ToastHost } from "./components/ui/Toast";
import "@fontsource-variable/manrope";
import "./app.css";

export default function App() {
  return (
    <Router
      root={props => (
        <MetaProvider>
          <Title>Inkpage · 在线 Word 工作区</Title>
          <Link rel="icon" type="image/svg+xml" href="/favicon.svg" />
          <meta name="theme-color" content="#22644e" />
          <Suspense>{props.children}</Suspense>
          <ToastHost />
        </MetaProvider>
      )}
    >
      <FileRoutes />
    </Router>
  );
}
