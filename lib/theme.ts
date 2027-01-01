/** Runs before the first paint, so dark mode never flashes white. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("nc_theme");document.documentElement.dataset.theme=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light"}catch(e){}})()`;
