import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Code2, Layers, Plus, Search, ShoppingBag, Command } from "lucide-react";
import type { Service } from "@/lib/content/types";

/** Product-interface illustrations for each service (decorative; not client work). */
function Interface({ visual }: { visual: Service["visual"] }) {
  if (visual === "infrastructure")
    return (
      <div className="sv-api">
        <div className="sv-api-endpoint">
          <b>POST</b> /v1/orders <span>201 Created · 84 ms</span>
        </div>
        <pre className="sv-code">{`{
  "status": "created",
  "order": {
    "id": "ord_0x24",
    "items": 3,
    "synced": true
  }
}`}</pre>
        <div className="sv-flow">
          <span>
            <Code2 /> Client
          </span>
          <i />
          <span>
            <Layers /> API
          </span>
          <i />
          <span>
            <Check /> Database
          </span>
        </div>
      </div>
    );
  if (visual === "commerce")
    return (
      <div className="sv-store">
        <div className="sv-row">
          <strong>Objects</strong>
          <ShoppingBag />
        </div>
        <div className="sv-store-items">
          {["Form", "Arc", "Fold"].map((name, n) => (
            <div key={name}>
              <div className={`sv-object sv-object-${n}`}>
                <span />
              </div>
              <p>
                {name}
                <Plus />
              </p>
            </div>
          ))}
        </div>
        <div className="sv-checkout">
          <span>Checkout</span>
          <span className="sv-steps">
            <i data-on />
            <i data-on />
            <i />
          </span>
        </div>
      </div>
    );
  const analytics = visual === "analytics";
  return (
    <div className="sv-app">
      <aside>
        <Command />
        <span data-on>
          <Layers />
        </span>
        <span>
          <Code2 />
        </span>
        <span>
          <ShoppingBag />
        </span>
      </aside>
      <div className="sv-app-main">
        <div className="sv-row">
          <strong>{analytics ? "Analytics" : "Workspace"}</strong>
          <Search />
        </div>
        {analytics ? (
          <>
            <div className="sv-metrics">
              <div>
                <span>Orders</span>
                <strong>1,284</strong>
              </div>
              <div>
                <span>Active users</span>
                <strong>312</strong>
              </div>
            </div>
            <svg viewBox="0 0 300 100" className="sv-chart" fill="none">
              <path d="M0 20H300M0 55H300M0 90H300" className="sv-rule" />
              <motion.path
                d="M0 92L25 82L50 86L75 60L100 66L125 44L150 52L175 30L200 38L225 16L250 24L275 10L300 6"
                className="sv-line"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.1 }}
              />
            </svg>
          </>
        ) : (
          <>
            <div className="sv-release">
              <span>Sprint 04</span>
              <strong>Make room for what’s next.</strong>
              <i />
            </div>
            <ul className="sv-tasks">
              {["Design system", "Application build", "Launch checklist"].map((task, n) => (
                <li key={task}>
                  <span data-done={n === 0 || undefined}>{n === 0 && <Check />}</span>
                  {task}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

const labels: Record<Service["visual"], string> = {
  application: "application",
  analytics: "analytics",
  commerce: "commerce",
  infrastructure: "infrastructure",
};

export function ServiceVisual({
  service,
  index,
  total,
}: {
  service: Service;
  index: number;
  total: number;
}) {
  const reduced = useReducedMotion();
  return (
    <div className="service-visual" aria-hidden="true">
      <div className="sv-window">
        <div className="sv-bar">
          <span>
            <i />
            <i />
            <i />
          </span>
          <span className="mono">buildcraft / {labels[service.visual]}</span>
        </div>
        <div className="sv-body">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={service.slug}
              className="sv-screen"
              initial={reduced ? false : { opacity: 0, y: 16, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -12, filter: "blur(4px)" }}
              transition={{ duration: reduced ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <Interface visual={service.visual} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <div className="sv-caption mono">
        <span>{service.kicker}</span>
        <span>
          {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </span>
      </div>
    </div>
  );
}
