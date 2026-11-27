const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function searchAIURL(query,{careers=false,context=''}={}){
 const value=String(query||'').trim();if(!value)return '';
 const prompt=careers?'Find official company career pages and application links for this search: '+value+'. Respect the company, role, skills and location in the query. Link to employer sources; distinguish current verified openings from general career pages. Do not invent vacancies or eligibility.':value+(context?'\nContext: '+context:'');
 return 'https://www.google.com/aimode?q='+encodeURIComponent(prompt);
}
export function searchFallbackLink(query,options={}){
 const url=searchAIURL(query,options);return url?'<a class="button button-white search-ai-fallback" href="'+escape(url)+'" data-google-ai target="_blank" rel="noopener noreferrer">Search Google AI Mode <span aria-hidden="true">↗</span></a>':'';
}
/** Called synchronously from an explicit search submission, never from typing or navigation. */
export function createSearchFallback(openPopup){
 return (query,hasMatches,options={})=>{const url=searchAIURL(query,options);if(hasMatches||!url)return false;return openPopup(url);};
}
