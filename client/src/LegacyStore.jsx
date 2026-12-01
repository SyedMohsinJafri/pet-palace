import { useEffect, useRef } from "react";
import markup from "./legacy/store-markup.html?raw";
import legacyCode from "./legacy/store.js?raw";

/*
 * The original supplied storefront is static trusted source code. It is mounted
 * into a React-owned root to preserve its exact existing HTML/CSS geometry.
 * Database/user text is never injected through this markup.
 */
export default function LegacyStore() {
  const host = useRef(null);
  useEffect(() => {
    if (!host.current) return;
    host.current.innerHTML = markup.replace(
      '</button>\n                </div>\n            </div>\n\n            <!-- Collapsible Instant Search Bar -->',
      '</button>\n                    <a href="/login" aria-label="Customer account" title="Customer account" class="p-2.5 rounded-full bg-white hover:bg-sunny-300 text-navy-800 border-2 border-navy-800 shadow-cartoon-sm transition-colors text-sm font-extrabold">👤</a>\n                </div>\n            </div>\n\n            <!-- Collapsible Instant Search Bar -->'
    );
    let code = legacyCode;
    // A first-time visitor starts with an empty bag and wishlist.
    code = code.replace('wishlist: [1, 6],', 'wishlist: [],');
    code = code.replace(`cart: [\n                { id: 1, qty: 1 },\n                { id: 2, qty: 1 }\n            ]`, "cart: []");
    code = code.replace("window.addEventListener('DOMContentLoaded', loadDatabaseStore);", "loadDatabaseStore();");
    const script = document.createElement("script");
    script.text = `(() => {\n${code}\n})();`;
    script.dataset.petsPalace = "legacy";
    host.current.appendChild(script);
    return () => { script.remove(); if (host.current) host.current.innerHTML = ""; };
  }, []);
  return <div ref={host} />;
}