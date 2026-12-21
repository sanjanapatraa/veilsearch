/**
 * Sets the theme class before first paint (no flash). Reads localStorage "vs-theme"
 * ("dark" | "light" | "system"); defaults to dark.
 */
const script = `(()=>{try{var t=localStorage.getItem("vs-theme")||"dark";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){document.documentElement.classList.add("dark")}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
