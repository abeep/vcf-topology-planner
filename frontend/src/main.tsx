import { createRoot } from "react-dom/client";

import App from "./App";
import "@reactflow/node-resizer/dist/style.css";
import "./index.css";

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error('Missing <div id="root"></div> in index.html.');
}

createRoot(rootEl).render(<App />);
