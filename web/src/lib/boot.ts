export const PREFS_SLOT = "bulan.prefs.v1";

/** Runs before the page is drawn. App pages only: the landing page is always light. Until someone picks a look, the app follows their device. */
export const BOOT = `(function(){try{if(!/^\\/app(\\/|$)/.test(location.pathname))return;var p=JSON.parse(localStorage.getItem("${PREFS_SLOT}")||"{}")||{},d=document.documentElement.dataset;d.theme=p.theme==="dark"||(p.theme!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light";d.menu=p.menu==="small"?"small":"open";if(p.calm===true)d.calm="1";if(p.hide===true)d.hide="1"}catch(e){}})()`;
