import type { Metadata } from "next";
import { isAuthed } from "@/lib/auth";
import { newCount } from "@/lib/comments/store";
import { llmAvailable } from "@/lib/llm";
import { unseenAlerts } from "@/lib/pulse/store";
import { appearanceBoot } from "./components/appearance";
import { Icon } from "./components/icons";
import SideAdvisor from "./components/side-advisor";
import ThemeSwitcher from "./components/theme-switcher";
import { ToastProvider } from "./components/toast";
import { MobileNav, SideNav } from "./nav";
import "./globals.css";
import "./appearance.css";

export const metadata: Metadata = { title: "Li X Analyzer", description: "Schedule and measure LinkedIn and X posts" };

/* Runs before paint: applies the saved theme, then neutralizes browser
   extensions (JSX Tool etc.) that crash on Turbopack's binary HMR messages. */
const BOOT_SCRIPT = `(function(){try{${appearanceBoot}}catch(e){}
try{var op=JSON.parse;JSON.parse=function(v){if(v==="[object Blob]"||(typeof v==="string"&&v.indexOf("[object Blob]")!==-1))return{};return op.apply(JSON,arguments);};}catch(e){}
try{var ws=WebSocket;if(ws&&ws.prototype){var d=Object.getOwnPropertyDescriptor(ws.prototype,"onmessage");if(d&&d.set){var s=function(f){return function(e){try{f.call(this,e);}catch(err){if(err instanceof SyntaxError)return;throw err;}};};Object.defineProperty(ws.prototype,"onmessage",{set:function(f){d.set.call(this,s(f));},get:d.get,configurable:true});}}}catch(e){}
try{var ce=console.error;console.error=function(){var a=Array.prototype.slice.call(arguments).join(" ");if(a.indexOf("[object Blob]")!==-1||a.indexOf("chrome-extension")!==-1)return;return ce.apply(console,arguments);};}catch(e){}
try{window.addEventListener("error",function(ev){var m=(ev&&ev.message)||"";if(m.indexOf("[object Blob]")!==-1||m.indexOf("chrome-extension")!==-1){ev.preventDefault();ev.stopPropagation();}},true);window.addEventListener("unhandledrejection",function(ev){var m=String((ev&&ev.reason&&ev.reason.message)||ev.reason||"");if(m.indexOf("[object Blob]")!==-1){ev.preventDefault();}});}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const authed = await isAuthed();
  // The number on the Comments tab. A database hiccup must never stop the page from rendering.
  const open = authed ? await newCount().catch(() => 0) : 0;
  const alerts = authed ? await unseenAlerts().catch(() => 0) : 0;
  const llm = authed ? await llmAvailable().catch(() => false) : false;
  return (
    <html lang="en" data-theme="studio" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning>
        <ToastProvider>
          {authed ? (
            <div className="app">
              <aside className="side">
                <div className="brand"><span className="logo"><Icon name="chart" size={18} /></span>Li X Analyzer</div>
                <SideNav open={open} alerts={alerts} />
                <div className="side-foot">
                  <form action="/api/logout" method="post"><button className="btn ghost sm" style={{ width: "100%" }}><Icon name="logout" size={15} />Log out</button></form>
                </div>
              </aside>
              <div style={{ minWidth: 0 }}>
                <header className="workspace-bar">
                  <span className="workspace-label">Creator workspace</span>
                  <ThemeSwitcher />
                </header>
                <MobileNav open={open} alerts={alerts} />
                <main className="main">{children}</main>
              </div>
              <SideAdvisor llm={llm} />
            </div>
          ) : (
            <>
              <div className="login-appearance"><ThemeSwitcher /></div>
              {children}
            </>
          )}
        </ToastProvider>
      </body>
    </html>
  );
}
