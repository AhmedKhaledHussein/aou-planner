export const LANG = "aou-language";
export const THEME = "aou-theme";

/** Same rules as `apply` in prefs.ts, inlined in <head> so the first paint is already right. */
export const BOOT_SCRIPT = `try{var r=document.documentElement,l=localStorage.getItem("${LANG}"),t=localStorage.getItem("${THEME}");if(l==="en"){r.lang="en";r.dir="ltr"}if(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))r.classList.add("dark")}catch(e){}`;
