const escape=value=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function publicPage(html,name,lang,messages){
 const t=(key,fallback)=>typeof messages[key]==='string'?escape(messages[key]):fallback;
 return html.replace(/<!--i18n:([\w.]+)-->([\s\S]*?)<!--\/i18n-->/g,(_,k,v)=>t(k,v))
  .replace('<html lang="fr">','<html lang="'+lang+'">')
  .replace(/<title>(.*?)<\/title>/,(_,v)=>'<title>'+t(name+'.title',v)+'</title>')
  .replace(/name="description" content="([^"]*)"/,(_,v)=>'name="description" content="'+t(name+'.description',v)+'"')
  .replace('aria-label="Navigation"','aria-label="'+t(name+'.navigation','Navigation')+'"')
  .replace(/href="(presentation|confidentialite)\.html"/g,(_,p)=>'href="'+p+'.'+lang+'.html"');
}
